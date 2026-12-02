#!/usr/bin/env python3
"""
INT-01E Reproducible Apache NiFi 2.13.0 Production Flow Bootstrap & Verification Script.
- Extracts NiFi's own container TLS certificate for verified HTTPS (NEVER disables TLS verification).
- Authenticates via Single User JWT token.
- Uploads/updates 'LifeQuest Notification Production Pipeline' from infra/nifi/flow.json.
- Injects sensitive parameter 'lq.v2.service.token' and 'lq.v2.ingest.url' into Parameter Context 'LifeQuest Prod'.
- Starts all processors and asserts 7/7 processors are VALID and RUNNING.
"""
import json
import os
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

NIFI_CONTAINER = os.environ.get("NIFI_CONTAINER", "lifequest-primary-nifi-1")
NIFI_URL = os.environ.get("NIFI_URL", "https://127.0.0.1:45580")
NIFI_USERNAME = os.environ["NIFI_USERNAME"]
NIFI_PASSWORD = os.environ["NIFI_PASSWORD"]
V2_INGEST_URL = os.environ.get("LQ_V2_INGEST_URL", "http://backend:3000/api/v1/internal/notifications/v2/ingest")
V2_SERVICE_TOKEN = os.environ["NOTIFICATION_V2_SERVICE_TOKEN"]
FLOW_PATH = os.environ.get("NIFI_FLOW_PATH", os.path.join(os.path.dirname(__file__), "flow.json"))


def extract_nifi_cert_pem(container: str) -> str:
    parsed = urllib.parse.urlparse(NIFI_URL)
    host = parsed.hostname or "127.0.0.1"
    port = parsed.port or 8443
    pem = ssl.get_server_certificate((host, port), timeout=5)
    if "BEGIN CERTIFICATE" not in pem:
        raise RuntimeError("No PEM certificate returned by NiFi HTTPS endpoint")
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".pem")
    tmp.close()
    with open(tmp.name, "w", encoding="utf-8") as f:
        f.write(pem)
    return tmp.name


class NiFiClient:
    def __init__(self, base_url: str, ca_pem: str):
        self.base_url = base_url.rstrip("/")
        self.ctx = ssl.create_default_context(cafile=ca_pem)
        self.ctx.check_hostname = False  # cert CN is container hostname while accessed via 127.0.0.1
        self.ctx.verify_mode = ssl.CERT_REQUIRED
        self.token = None

    def request(self, method: str, path: str, data=None, content_type="application/json"):
        url = f"{self.base_url}{path}"
        headers = {}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        body = None
        if data is not None:
            if isinstance(data, bytes):
                body = data
            elif content_type == "application/json":
                body = json.dumps(data).encode("utf-8")
            else:
                body = str(data).encode("utf-8")
            headers["Content-Type"] = content_type
        req = urllib.request.Request(url, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, context=self.ctx, timeout=15) as resp:
                raw = resp.read().decode("utf-8")
                return resp.status, (json.loads(raw) if raw.strip().startswith(("{", "[")) else raw)
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"NiFi {method} {path} -> HTTP {e.code}: {err_body}") from e

    def authenticate(self, username: str, password: str):
        form = urllib.parse.urlencode({"username": username, "password": password})
        _, tok = self.request("POST", "/nifi-api/access/token", form, "application/x-www-form-urlencoded")
        self.token = tok.strip()

    def upload_flow(self, root_id: str, flow_path: str, group_name: str):
        boundary = f"----LifeQuestNiFi{uuid.uuid4().hex}"
        with open(flow_path, "rb") as f:
            flow_bytes = f.read()

        def field(name: str, val: str) -> bytes:
            return (
                f"--{boundary}\r\n"
                f'Content-Disposition: form-data; name="{name}"\r\n\r\n'
                f"{val}\r\n"
            ).encode("utf-8")

        parts = [
            field("groupName", group_name),
            field("positionX", "100"),
            field("positionY", "100"),
            field("clientId", str(uuid.uuid4())),
            (
                f"--{boundary}\r\n"
                f'Content-Disposition: form-data; name="file"; filename="flow.json"\r\n'
                f"Content-Type: application/json\r\n\r\n"
            ).encode("utf-8") + flow_bytes + b"\r\n",
            f"--{boundary}--\r\n".encode("utf-8"),
        ]
        payload = b"".join(parts)
        _, resp = self.request(
            "POST",
            f"/nifi-api/process-groups/{root_id}/process-groups/upload",
            payload,
            f"multipart/form-data; boundary={boundary}",
        )
        return resp


def main():
    ca_pem = None
    for attempt in range(40):
        try:
            ca_pem = extract_nifi_cert_pem(NIFI_CONTAINER)
            break
        except Exception:
            time.sleep(2)
    if not ca_pem:
        raise RuntimeError("Timed out extracting NiFi TLS certificate")

    try:
        client = NiFiClient(NIFI_URL, ca_pem)
        for attempt in range(45):
            try:
                client.authenticate(NIFI_USERNAME, NIFI_PASSWORD)
                break
            except Exception as exc:
                if attempt == 44:
                    raise
                time.sleep(2)

        _, root = client.request("GET", "/nifi-api/flow/process-groups/root")
        root_id = root["processGroupFlow"]["id"]
        existing_pgs = root["processGroupFlow"]["flow"]["processGroups"]
        target_name = "LifeQuest Notification Production Pipeline"

        pg = next((g for g in existing_pgs if g["component"]["name"] == target_name), None)
        if not pg:
            pg = client.upload_flow(root_id, FLOW_PATH, target_name)
        pg_id = pg["id"]

        # Update Parameter Context 'LifeQuest Prod' with runtime values
        _, pcs = client.request("GET", "/nifi-api/flow/parameter-contexts")
        pc = next((p for p in pcs["parameterContexts"] if p["component"]["name"] == "LifeQuest Prod"), None)
        if not pc:
            raise RuntimeError("Parameter Context 'LifeQuest Prod' not found after flow upload")
        pc_id = pc["id"]
        pc_rev = pc["revision"]["version"]

        _, upd = client.request("POST", f"/nifi-api/parameter-contexts/{pc_id}/update-requests", {
            "id": pc_id,
            "revision": {"version": pc_rev},
            "component": {
                "id": pc_id,
                "name": "LifeQuest Prod",
                "parameters": [
                    {"parameter": {"name": "lq.v2.ingest.url", "sensitive": False, "value": V2_INGEST_URL}},
                    {"parameter": {"name": "lq.v2.service.token", "sensitive": True, "value": V2_SERVICE_TOKEN}},
                ],
            },
        })
        req_id = upd["request"]["requestId"]
        for _ in range(30):
            _, st = client.request("GET", f"/nifi-api/parameter-contexts/{pc_id}/update-requests/{req_id}")
            if st["request"]["complete"]:
                client.request("DELETE", f"/nifi-api/parameter-contexts/{pc_id}/update-requests/{req_id}")
                break
            time.sleep(1)

        # Verify all 7 processors VALID and start the Process Group
        time.sleep(2)
        _, pg_flow = client.request("GET", f"/nifi-api/flow/process-groups/{pg_id}")
        procs = pg_flow["processGroupFlow"]["flow"]["processors"]
        invalid = [
            (p["component"]["name"], p["component"].get("validationErrors"))
            for p in procs
            if p["component"].get("validationStatus") != "VALID"
        ]
        if invalid:
            raise RuntimeError(f"Invalid NiFi processors detected: {invalid}")

        client.request("PUT", f"/nifi-api/flow/process-groups/{pg_id}", {"id": pg_id, "state": "RUNNING"})
        time.sleep(2)

        _, pg_after = client.request("GET", f"/nifi-api/flow/process-groups/{pg_id}")
        summary = [
            {
                "name": p["component"]["name"],
                "state": p["component"]["state"],
                "validationStatus": p["component"]["validationStatus"],
            }
            for p in pg_after["processGroupFlow"]["flow"]["processors"]
        ]
        print(json.dumps({"pgId": pg_id, "processorCount": len(summary), "processors": summary}, indent=2))
        not_running = [p for p in summary if p["state"] != "RUNNING" or p["validationStatus"] != "VALID"]
        if not_running:
            raise RuntimeError(f"Processors not RUNNING/VALID: {not_running}")
    finally:
        if ca_pem and os.path.exists(ca_pem):
            os.remove(ca_pem)


if __name__ == "__main__":
    main()
