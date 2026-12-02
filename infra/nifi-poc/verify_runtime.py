"""Automated INT-00R.3 runtime QA harness for Apache NiFi 2.13.0 + synthetic sink.

Verifies all 13 required runtime scenarios with exact event ID accounting,
TLS certificate verification, parameter-context secret handling, retry/DLQ/replay,
container restart persistence, container recreation persistence, and resource metrics.
"""
import argparse
import json
import os
import re
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path

PROJECT = "lifequest-anti-nifi"
NIFI_CONTAINER = f"{PROJECT}-nifi-1"
SINK_CONTAINER = f"{PROJECT}-sink-1"
NIFI_API = "https://localhost:45780/nifi-api"


def load_env(poc_dir: Path) -> dict:
    env = {}
    for line in (poc_dir / ".env").read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip()
    return env


def make_event(event_id: str | None = None, idem_key: str | None = None) -> dict:
    eid = event_id or str(uuid.uuid4())
    return {
        "eventId": eid,
        "eventType": "TEST.NOTIFICATION",
        "schemaVersion": 1,
        "occurredAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "actorId": None,
        "audience": {"recipientUserIds": [str(uuid.uuid4())], "excludeActor": True},
        "resource": {"type": "TEST", "id": str(uuid.uuid4())},
        "idempotencyKey": idem_key or f"test:{eid}",
        "privacy": {"visibility": "PRIVATE", "redactContentInPush": True},
        "payload": {},
    }


def docker(*args: str, check: bool = True) -> str:
    res = subprocess.run(["docker", *args], capture_output=True, text=True, check=check)
    return res.stdout.strip()


def sample_memory() -> dict:
    out = docker(
        "stats", "--no-stream", "--format", "{{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}",
        NIFI_CONTAINER, SINK_CONTAINER, check=False
    )
    stats = {}
    for line in out.splitlines():
        parts = line.split("\t")
        if len(parts) >= 3:
            stats[parts[0]] = {"memUsage": parts[1], "memPerc": parts[2]}
    return stats


def parse_mib(mem_usage: str) -> float:
    first = mem_usage.split("/")[0].strip()
    m = re.match(r"([0-9.]+)\s*(GiB|MiB|KiB|B)", first)
    if not m:
        return 0.0
    val, unit = float(m.group(1)), m.group(2)
    return {"GiB": val * 1024, "MiB": val, "KiB": val / 1024, "B": val / (1024 * 1024)}[unit]


class NiFiClient:
    def __init__(self, ca_file: Path, username: str, password: str):
        self.ctx = ssl.create_default_context(cafile=str(ca_file))
        self.username = username
        self.password = password
        self.token = ""
        self.authenticate()

    def authenticate(self):
        data = urllib.parse.urlencode({"username": self.username, "password": self.password}).encode()
        req = urllib.request.Request(
            f"{NIFI_API}/access/token",
            data=data,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        with urllib.request.urlopen(req, context=self.ctx, timeout=15) as r:
            self.token = r.read().decode().strip()

    def wait_ready(self, timeout_s: int = 180):
        deadline = time.time() + timeout_s
        last_err = None
        while time.time() < deadline:
            try:
                self.authenticate()
                st, _ = self.api("GET", "/flow/about")
                if st == 200:
                    return
            except Exception as exc:
                last_err = exc
            time.sleep(3)
        raise RuntimeError(f"NiFi did not become ready within {timeout_s}s: {last_err}")

    def api(self, method: str, path: str, body=None, content_type: str = "application/json", raw: bool = False):
        headers = {"Authorization": f"Bearer {self.token}"}
        payload = None
        if body is not None:
            headers["Content-Type"] = content_type
            payload = body if isinstance(body, bytes) else json.dumps(body).encode("utf-8")
        req = urllib.request.Request(f"{NIFI_API}{path}", data=payload, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, context=self.ctx, timeout=30) as r:
                data = r.read()
                return r.status, (data if raw else json.loads(data.decode("utf-8")))
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode("utf-8", errors="replace")


def sink_receipts(poc_token: str) -> dict:
    py = (
        "import json, urllib.request; "
        f"req = urllib.request.Request('http://sink:8080/synthetic/receipts', headers={{'Authorization': 'Bearer {poc_token}'}}); "
        "print(urllib.request.urlopen(req, timeout=5).read().decode())"
    )
    out = docker("exec", SINK_CONTAINER, "python", "-c", py)
    return json.loads(out)


def sink_unauthorized_probe() -> dict:
    py = (
        "import json, urllib.request, urllib.error\n"
        "results = {}\n"
        "for name, method, path, hdr in [\n"
        "  ('post_missing_auth', 'POST', '/synthetic/deliver', {}),\n"
        "  ('post_wrong_token', 'POST', '/synthetic/deliver', {'Authorization': 'Bearer wrong-token'}),\n"
        "  ('get_wrong_token', 'GET', '/synthetic/receipts', {'Authorization': 'Bearer wrong-token'}),\n"
        "]:\n"
        "  req = urllib.request.Request('http://sink:8080' + path, data=(b'{}' if method=='POST' else None), headers=hdr, method=method)\n"
        "  try:\n"
        "    r = urllib.request.urlopen(req, timeout=5)\n"
        "    results[name] = r.status\n"
        "  except urllib.error.HTTPError as e:\n"
        "    results[name] = e.code\n"
        "print(json.dumps(results))\n"
    )
    out = docker("exec", SINK_CONTAINER, "python", "-c", py)
    return json.loads(out)


def drop_inbox_file(filename: str, content: str):
    # Write atomically inside /poc/inbox as nifi user (write to /tmp then mv into /poc/inbox)
    subprocess.run(
        ["docker", "exec", "-i", NIFI_CONTAINER, "sh", "-c",
         f"cat > /tmp/{filename} && mv /tmp/{filename} /poc/inbox/{filename}"],
        input=content, text=True, check=True
    )


def list_dlq_files() -> dict[str, str]:
    files_out = docker("exec", NIFI_CONTAINER, "sh", "-c", "ls -1 /poc/dlq 2>/dev/null || true")
    res = {}
    for name in files_out.splitlines():
        name = name.strip()
        if not name:
            continue
        res[name] = docker("exec", NIFI_CONTAINER, "cat", f"/poc/dlq/{name}")
    return res


def wait_for(predicate, timeout_s: int = 45, interval: float = 1.5, desc: str = "condition"):
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        val = predicate()
        if val:
            return val
        time.sleep(interval)
    raise TimeoutError(f"Timed out waiting for {desc} after {timeout_s}s")


def list_connection_queue_filenames(client: NiFiClient, conn_id: str) -> list[str]:
    st, lr = client.api("POST", f"/flowfile-queues/{conn_id}/listing-requests")
    if st not in (200, 201, 202):
        raise RuntimeError(f"listing-request failed: {st} {lr}")
    req_id = lr["listingRequest"]["id"]
    try:
        for _ in range(30):
            _, cur = client.api("GET", f"/flowfile-queues/{conn_id}/listing-requests/{req_id}")
            if cur["listingRequest"]["finished"]:
                summaries = cur["listingRequest"].get("flowFileSummaries") or []
                return [s.get("filename", "") for s in summaries]
            time.sleep(0.5)
        raise TimeoutError("listing-request did not finish")
    finally:
        client.api("DELETE", f"/flowfile-queues/{conn_id}/listing-requests/{req_id}")


def set_processor_state(client: NiFiClient, proc_id: str, state: str):
    _, p = client.api("GET", f"/processors/{proc_id}")
    rev = p["revision"]["version"]
    st, res = client.api("PUT", f"/processors/{proc_id}/run-status", {
        "revision": {"version": rev},
        "state": state,
        "disconnectedNodeAcknowledged": False,
    })
    if st != 200:
        raise RuntimeError(f"Failed setting processor {proc_id} to {state}: {st} {res}")


def set_group_state(client: NiFiClient, pg_id: str, state: str):
    st, res = client.api("PUT", f"/flow/process-groups/{pg_id}", {
        "id": pg_id,
        "state": state,
        "disconnectedNodeAcknowledged": False,
    })
    if st != 200:
        raise RuntimeError(f"Failed setting PG {pg_id} to {state}: {st} {res}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--poc-dir", default=str(Path(__file__).parent))
    args = parser.parse_args()
    poc = Path(args.poc_dir)
    env = load_env(poc)
    ca_file = poc / ".local-ca.pem"
    assert ca_file.exists(), f"Missing {ca_file}"

    peak_nifi_mib = 0.0
    mem_samples = {}

    def record_mem(label: str):
        nonlocal peak_nifi_mib
        s = sample_memory()
        mem_samples[label] = s
        if NIFI_CONTAINER in s:
            peak_nifi_mib = max(peak_nifi_mib, parse_mib(s[NIFI_CONTAINER]["memUsage"]))

    record_mem("idle_before_import")
    client = NiFiClient(ca_file, env["NIFI_QA_USERNAME"], env["NIFI_QA_PASSWORD"])
    st, about = client.api("GET", "/flow/about")
    assert st == 200 and about["about"]["version"] == "2.13.0", f"Unexpected NiFi version: {about}"

    # Clean root process group & existing 'LifeQuest QA' parameter contexts for clean reproducible import
    _, root = client.api("GET", "/flow/process-groups/root")
    root_id = root["processGroupFlow"]["id"]
    for pg in root["processGroupFlow"]["flow"]["processGroups"]:
        set_group_state(client, pg["id"], "STOPPED")
        time.sleep(1)
        _, pg_cur = client.api("GET", f"/process-groups/{pg['id']}")
        client.api("DELETE", f"/process-groups/{pg['id']}?version={pg_cur['revision']['version']}")

    _, pcs = client.api("GET", "/flow/parameter-contexts")
    for pc in pcs.get("parameterContexts", []):
        if pc["component"]["name"].startswith("LifeQuest QA"):
            client.api("DELETE", f"/parameter-contexts/{pc['id']}?version={pc['revision']['version']}")

    # Clear inbox/dlq/receipts from any prior run
    docker("exec", NIFI_CONTAINER, "sh", "-c", "rm -f /poc/inbox/* /poc/dlq/*")
    docker("exec", SINK_CONTAINER, "sh", "-c", "rm -f /poc/data/receipts.sqlite")

    # Import verified flow.json
    boundary = "----LQBoundary" + uuid.uuid4().hex
    flow_bytes = (poc / "flow.json").read_bytes()
    parts = []
    for name, val in [("groupName", "LifeQuest synthetic delivery PoC"), ("positionX", "100"), ("positionY", "100"), ("clientId", str(uuid.uuid4()))]:
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{val}\r\n'.encode())
    parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="flow.json"\r\nContent-Type: application/json\r\n\r\n'.encode() + flow_bytes + b'\r\n')
    parts.append(f'--{boundary}--\r\n'.encode())
    st, uploaded = client.api("POST", f"/process-groups/{root_id}/process-groups/upload", body=b"".join(parts), content_type=f"multipart/form-data; boundary={boundary}")
    assert st == 201, f"Flow upload failed: {st} {uploaded}"
    pg_id = uploaded["id"]

    # Bind sensitive poc.authorization in Parameter Context
    _, pcs = client.api("GET", "/flow/parameter-contexts")
    qa_pc = next(pc for pc in pcs["parameterContexts"] if pc["component"]["name"] == "LifeQuest QA")
    st, upd = client.api("POST", f"/parameter-contexts/{qa_pc['id']}/update-requests", {
        "id": qa_pc["id"],
        "revision": qa_pc["revision"],
        "component": {
            "id": qa_pc["id"],
            "name": "LifeQuest QA",
            "parameters": [{
                "parameter": {
                    "name": "poc.authorization",
                    "description": "Bearer token for synthetic sink, supplied locally",
                    "sensitive": True,
                    "value": f"Bearer {env['POC_TOKEN']}",
                }
            }],
        },
    })
    assert st in (200, 201, 202), f"Parameter context update failed: {st} {upd}"
    req_id = upd["request"]["requestId"]
    wait_for(lambda: client.api("GET", f"/parameter-contexts/{qa_pc['id']}/update-requests/{req_id}")[1]["request"]["complete"], timeout_s=30, desc="param context update")
    client.api("DELETE", f"/parameter-contexts/{qa_pc['id']}/update-requests/{req_id}")

    # Verify ALL 4 processors are VALID
    def all_valid():
        _, pr = client.api("GET", f"/process-groups/{pg_id}/processors")
        return pr["processors"] if all(p["component"]["validationStatus"] == "VALID" for p in pr["processors"]) else None

    procs = wait_for(all_valid, timeout_s=30, desc="all 4 processors VALID")
    by_type = {p["component"]["type"].rsplit(".", 1)[-1]: p["id"] for p in procs}
    assert set(by_type) == {"GetFile", "InvokeHTTP", "RetryFlowFile", "PutFile"}, by_type

    # Verify exported flow contains zero secret token leakage
    st_dl, exported_bytes = client.api("GET", f"/process-groups/{pg_id}/download", raw=True)
    assert st_dl == 200 and env["POC_TOKEN"].encode() not in exported_bytes, "Secret leaked in flow export!"

    # Locate GetFile -> InvokeHTTP connection for queue persistence tests
    _, conns = client.api("GET", f"/process-groups/{pg_id}/connections")
    inbox_to_http_conn = next(
        c["id"] for c in conns["connections"]
        if c["component"]["source"]["id"] == by_type["GetFile"] and c["component"]["destination"]["id"] == by_type["InvokeHTTP"]
    )

    # Start all processors
    set_group_state(client, pg_id, "RUNNING")

    accounting = {
        "submitted": [],
        "delivered": [],
        "duplicateRedelivered": [],
        "malformedRejectedToDlq": [],
        "outageRecovered": [],
        "permanentFailureToDlq": [],
        "replayedFromDlq": [],
        "restartPersisted": [],
        "recreatePersisted": [],
    }

    # --- Scenario 1: Valid event delivery ---
    ev1 = make_event()
    accounting["submitted"].append(ev1["eventId"])
    drop_inbox_file(f"{ev1['eventId']}-1.json", json.dumps(ev1))
    wait_for(lambda: any(r["eventId"] == ev1["eventId"] for r in sink_receipts(env["POC_TOKEN"])["receipts"]), timeout_s=30, desc="Scenario 1 valid delivery")
    accounting["delivered"].append(ev1["eventId"])
    record_mem("active_after_valid")

    # --- Scenario 2 & 3: Duplicate event redelivery & single authoritative side effect ---
    drop_inbox_file(f"{ev1['eventId']}-dup.json", json.dumps(ev1))
    wait_for(lambda: docker("exec", NIFI_CONTAINER, "sh", "-c", "ls -A /poc/inbox") == "", timeout_s=20, desc="Scenario 2 inbox consumed")
    time.sleep(3)
    recs = sink_receipts(env["POC_TOKEN"])["receipts"]
    assert sum(1 for r in recs if r["eventId"] == ev1["eventId"]) == 1, f"Duplicate created >1 receipt: {recs}"
    assert len(list_dlq_files()) == 0, "Duplicate should not route to DLQ"
    accounting["duplicateRedelivered"].append(ev1["eventId"])

    # --- Scenario 4: Malformed event rejection (400 -> No Retry -> DLQ) ---
    ev_bad = make_event()
    ev_bad["payload"] = {"forbidden": "extra"}
    accounting["submitted"].append(ev_bad["eventId"])
    bad_file = f"{ev_bad['eventId']}-malformed.json"
    drop_inbox_file(bad_file, json.dumps(ev_bad))
    wait_for(lambda: bad_file in list_dlq_files(), timeout_s=30, desc="Scenario 4 malformed -> DLQ")
    recs = sink_receipts(env["POC_TOKEN"])["receipts"]
    assert not any(r["eventId"] == ev_bad["eventId"] for r in recs), "Malformed event must not be in receipts"
    accounting["malformedRejectedToDlq"].append(ev_bad["eventId"])

    # --- Scenario 5: Unauthorized sink request rejection ---
    unauth = sink_unauthorized_probe()
    assert unauth == {"post_missing_auth": 401, "post_wrong_token": 401, "get_wrong_token": 401}, f"Unauth probe failed: {unauth}"

    # --- Scenario 6, 7 & 8: Temporary destination outage, bounded retry + backoff, recovery ---
    docker("stop", SINK_CONTAINER)
    ev_outage = make_event()
    accounting["submitted"].append(ev_outage["eventId"])
    outage_file = f"{ev_outage['eventId']}-outage.json"
    drop_inbox_file(outage_file, json.dumps(ev_outage))
    # Wait for inbox to be consumed and at least 1 retry attempt to occur while sink is down (~4s)
    wait_for(lambda: docker("exec", NIFI_CONTAINER, "sh", "-c", "ls -A /poc/inbox") == "", timeout_s=15, desc="Scenario 6 inbox consumed")
    time.sleep(4)
    assert outage_file not in list_dlq_files(), "Outage event exhausted retries too early"
    # Restore sink before 3 retries exhaust
    docker("start", SINK_CONTAINER)
    wait_for(lambda: any(r["eventId"] == ev_outage["eventId"] for r in sink_receipts(env["POC_TOKEN"])["receipts"]), timeout_s=40, desc="Scenario 8 outage recovery delivery")
    assert outage_file not in list_dlq_files(), "Recovered outage event should not be in DLQ"
    accounting["outageRecovered"].append(ev_outage["eventId"])
    accounting["delivered"].append(ev_outage["eventId"])
    record_mem("active_after_outage_recovery")

    # --- Scenario 9 & 10: Permanent failure routing & Dead-letter handling (retries exhausted) ---
    docker("stop", SINK_CONTAINER)
    ev_dlq = make_event()
    accounting["submitted"].append(ev_dlq["eventId"])
    dlq_file = f"{ev_dlq['eventId']}-exhaust.json"
    drop_inbox_file(dlq_file, json.dumps(ev_dlq))
    wait_for(lambda: dlq_file in list_dlq_files(), timeout_s=45, desc="Scenario 9/10 retries exhausted -> DLQ")
    docker("start", SINK_CONTAINER)
    time.sleep(2)
    recs = sink_receipts(env["POC_TOKEN"])["receipts"]
    assert not any(r["eventId"] == ev_dlq["eventId"] for r in recs), "DLQ event must not be in receipts yet"
    accounting["permanentFailureToDlq"].append(ev_dlq["eventId"])

    # --- Scenario 11: Controlled replay from DLQ ---
    dlq_payload = list_dlq_files()[dlq_file]
    assert json.loads(dlq_payload)["eventId"] == ev_dlq["eventId"]
    drop_inbox_file(f"{ev_dlq['eventId']}-replay1.json", dlq_payload)
    wait_for(lambda: any(r["eventId"] == ev_dlq["eventId"] for r in sink_receipts(env["POC_TOKEN"])["receipts"]), timeout_s=30, desc="Scenario 11 controlled replay")
    # Replay a second time to confirm idempotency
    drop_inbox_file(f"{ev_dlq['eventId']}-replay2.json", dlq_payload)
    wait_for(lambda: docker("exec", NIFI_CONTAINER, "sh", "-c", "ls -A /poc/inbox") == "", timeout_s=20, desc="Scenario 11 second replay consumed")
    time.sleep(3)
    recs = sink_receipts(env["POC_TOKEN"])["receipts"]
    assert sum(1 for r in recs if r["eventId"] == ev_dlq["eventId"]) == 1, "Replay created duplicate receipt"
    accounting["replayedFromDlq"].append(ev_dlq["eventId"])
    accounting["delivered"].append(ev_dlq["eventId"])

    # --- Scenario 12: Queue persistence after container restart ---
    set_processor_state(client, by_type["InvokeHTTP"], "STOPPED")
    time.sleep(2)
    ev_restart = make_event()
    accounting["submitted"].append(ev_restart["eventId"])
    restart_file = f"{ev_restart['eventId']}-restart.json"
    drop_inbox_file(restart_file, json.dumps(ev_restart))
    wait_for(lambda: restart_file in list_connection_queue_filenames(client, inbox_to_http_conn), timeout_s=20, desc="Scenario 12 queued before restart")
    set_group_state(client, pg_id, "STOPPED")
    time.sleep(2)
    queued_before_restart = list_connection_queue_filenames(client, inbox_to_http_conn)
    assert restart_file in queued_before_restart
    docker("restart", NIFI_CONTAINER)
    client.wait_ready(timeout_s=180)
    queued_after_restart = list_connection_queue_filenames(client, inbox_to_http_conn)
    assert restart_file in queued_after_restart, f"Lost queued event on restart: {queued_after_restart}"
    set_group_state(client, pg_id, "RUNNING")
    wait_for(lambda: any(r["eventId"] == ev_restart["eventId"] for r in sink_receipts(env["POC_TOKEN"])["receipts"]), timeout_s=30, desc="Scenario 12 delivery after restart")
    accounting["restartPersisted"].append(ev_restart["eventId"])
    accounting["delivered"].append(ev_restart["eventId"])
    record_mem("active_after_restart")

    # --- Scenario 13: Queue persistence after container recreation with preserved volumes ---
    set_processor_state(client, by_type["InvokeHTTP"], "STOPPED")
    time.sleep(2)
    ev_recreate = make_event()
    accounting["submitted"].append(ev_recreate["eventId"])
    recreate_file = f"{ev_recreate['eventId']}-recreate.json"
    drop_inbox_file(recreate_file, json.dumps(ev_recreate))
    wait_for(lambda: recreate_file in list_connection_queue_filenames(client, inbox_to_http_conn), timeout_s=20, desc="Scenario 13 queued before recreate")
    set_group_state(client, pg_id, "STOPPED")
    time.sleep(2)
    queued_before_recreate = list_connection_queue_filenames(client, inbox_to_http_conn)
    assert recreate_file in queued_before_recreate
    subprocess.run(
        ["docker", "compose", "--env-file", str(poc / ".env"), "-f", str(poc / "compose.yml"),
         "up", "-d", "--force-recreate", "--no-deps", "nifi"],
        check=True
    )
    client.wait_ready(timeout_s=180)
    queued_after_recreate = list_connection_queue_filenames(client, inbox_to_http_conn)
    assert recreate_file in queued_after_recreate, f"Lost queued event on recreate: {queued_after_recreate}"
    set_group_state(client, pg_id, "RUNNING")
    wait_for(lambda: any(r["eventId"] == ev_recreate["eventId"] for r in sink_receipts(env["POC_TOKEN"])["receipts"]), timeout_s=30, desc="Scenario 13 delivery after recreate")
    accounting["recreatePersisted"].append(ev_recreate["eventId"])
    accounting["delivered"].append(ev_recreate["eventId"])
    record_mem("active_after_recreate")

    # Final repo disk usage & receipt verification
    repo_du = docker(
        "exec", NIFI_CONTAINER, "sh", "-c",
        "du -sh /opt/nifi/nifi-current/conf /opt/nifi/nifi-current/flowfile_repository "
        "/opt/nifi/nifi-current/content_repository /opt/nifi/nifi-current/provenance_repository "
        "/opt/nifi/nifi-current/database_repository /opt/nifi/nifi-current/state /poc/inbox /poc/dlq"
    )
    final_receipts = sink_receipts(env["POC_TOKEN"])
    expected_delivered = sorted([ev1["eventId"], ev_outage["eventId"], ev_dlq["eventId"], ev_restart["eventId"], ev_recreate["eventId"]])
    actual_delivered = sorted([r["eventId"] for r in final_receipts["receipts"]])
    assert actual_delivered == expected_delivered, f"Receipt mismatch: {actual_delivered} != {expected_delivered}"

    summary = {
        "status": "PASS",
        "nifiVersion": about["about"]["version"],
        "processGroupId": pg_id,
        "processorsValid": 4,
        "secretFreeFlowExport": True,
        "unauthorizedProbe": unauth,
        "accounting": accounting,
        "finalReceiptCount": final_receipts["count"],
        "finalReceiptEventIds": actual_delivered,
        "dlqFiles": sorted(list(list_dlq_files().keys())),
        "peakNifiMiB": round(peak_nifi_mib, 1),
        "memorySamples": mem_samples,
        "repoDiskUsage": repo_du.splitlines(),
    }
    (poc / "qa-evidence.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
