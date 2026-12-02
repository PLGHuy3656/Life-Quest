#!/usr/bin/env python3
"""
INT-01E Real Apache NiFi 2.13.0 + Backend + PostgreSQL End-to-End Runtime Verification:
1. Real Friend Request -> OutboxEvent -> Outbox Publisher -> NiFi ListenHTTP -> EvaluateJsonPath
   -> RouteOnAttribute -> InvokeHTTP -> Backend Notification V2 -> PostgreSQL Notification (V2).
2. Malformed JSON & Unsupported schemaVersion=99 -> routed by NiFi directly to /opt/nifi/dlq.
3. Operator controlled replay via /opt/nifi/replay -> retains original eventId -> idempotent (0 duplicates!).
4. NiFi outage -> business op succeeds (OutboxEvent PENDING) -> NiFi restart -> eventual V2 delivery!
5. Verifies exported flow.json contains ZERO secrets & captures actual docker stats RAM/CPU.
"""
import json
import os
import subprocess
import time
import urllib.error
import urllib.request
import uuid

API = os.environ["LQ_TEST_API"].rstrip("/")
NIFI_INGRESS = os.environ.get("NIFI_INGRESS_URL", "http://127.0.0.1:45890/events/v1")
NIFI_CONTAINER = os.environ.get("NIFI_CONTAINER", "lifequest-int01e-qa-nifi-1")
SERVICE_TOKEN = os.environ["NOTIFICATION_V2_SERVICE_TOKEN"]


def http_json(url, method="GET", headers=None, body=None):
    hdrs = dict(headers or {})
    data = None
    if body is not None:
        if isinstance(body, (bytes, str)):
            data = body.encode("utf-8") if isinstance(body, str) else body
        else:
            data = json.dumps(body).encode("utf-8")
            hdrs.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            raw = r.read().decode("utf-8")
            return r.status, (json.loads(raw) if raw.strip().startswith(("{", "[")) else raw)
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        return e.code, raw


def register_login(prefix):
    s = f"{int(time.time()*1000)}_{uuid.uuid4().hex[:6]}"
    u = {"username": f"{prefix}_{s}", "email": f"{prefix}_{s}@qa.example.com", "password": "Password123!"}
    st, _ = http_json(f"{API}/auth/register", "POST", body=u)
    assert st == 201, f"register failed: {st}"
    st, login = http_json(f"{API}/auth/login", "POST", body={"email": u["email"], "password": u["password"]})
    assert st == 200, f"login failed: {st}"
    return login["data"]["user"]["id"], login["data"]["accessToken"], u["username"]


def extract_notifs(resp):
    if not isinstance(resp, dict):
        return []
    data = resp.get("data")
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        return data.get("notifications") or data.get("items") or []
    return []


def main():
    # 0. Verify flow.json has ZERO secret values
    flow_txt = open(os.path.join(os.path.dirname(__file__), "flow.json"), "r", encoding="utf-8").read()
    assert SERVICE_TOKEN not in flow_txt, "Secret leaked in flow.json!"

    # 1. Real users Alice & Bob -> Alice sends Friend Request -> Backend Outbox -> Publisher -> NiFi -> V2 Notification!
    alice_id, alice_tok, alice_name = register_login("nifi_a")
    bob_id, bob_tok, _ = register_login("nifi_b")

    st, fr = http_json(f"{API}/friend-requests", "POST", {"Authorization": f"Bearer {alice_tok}"}, {"receiverId": bob_id})
    assert st == 201, f"friend-request failed: {st} {fr}"

    # Wait up to 15s for Outbox Publisher -> NiFi -> Notification V2 -> PostgreSQL
    delivered_notif = None
    for _ in range(30):
        st, notifs = http_json(f"{API}/notifications", "GET", {"Authorization": f"Bearer {bob_tok}"})
        items = extract_notifs(notifs)
        v2_matches = [n for n in items if n.get("type") == "friend.request" and n.get("deliveryVersion") == "V2"]
        if v2_matches:
            delivered_notif = v2_matches[0]
            break
        time.sleep(0.5)
    assert delivered_notif is not None, "Real Friend Request did NOT reach Notification V2 via Apache NiFi!"
    correlated_event_id = delivered_notif["eventId"]

    # 2. Malformed JSON & Unsupported schemaVersion=99 -> NiFi routes to /opt/nifi/dlq
    st_bad, _ = http_json(NIFI_INGRESS, "POST", {"Content-Type": "application/json"}, "{not-valid-json")
    assert st_bad in (200, 202), f"ListenHTTP unexpected status: {st_bad}"
    st_ver, _ = http_json(NIFI_INGRESS, "POST", body={
        "eventId": str(uuid.uuid4()),
        "eventType": "friend.request",
        "schemaVersion": 99,
        "audienceUserIds": [bob_id]
    })
    assert st_ver in (200, 202)
    time.sleep(3)
    dlq_ls = subprocess.run(["docker", "exec", NIFI_CONTAINER, "sh", "-c", "ls -1 /opt/nifi/dlq | wc -l"], capture_output=True, text=True, check=True)
    dlq_count = int(dlq_ls.stdout.strip())
    assert dlq_count >= 2, f"Expected >=2 files in NiFi /opt/nifi/dlq, got {dlq_count}"

    # 3. Controlled replay via /opt/nifi/replay with SAME eventId -> idempotent (still exactly 1 notification!)
    replay_payload = json.dumps({
        "eventId": correlated_event_id,
        "eventType": "friend.request",
        "schemaVersion": 1,
        "occurredAt": "2026-12-02T12:00:00.000Z",
        "actorId": alice_id,
        "audienceUserIds": [bob_id],
        "resourceType": "FRIENDSHIP",
        "resourceId": fr["data"]["id"],
        "privacyClass": "INTERNAL_MINIMAL",
        "payload": {"requesterId": alice_id, "requesterName": alice_name}
    })
    subprocess.run(
        ["docker", "exec", "-i", NIFI_CONTAINER, "sh", "-c", "cat > /opt/nifi/replay/replay_test.json"],
        input=replay_payload,
        text=True,
        check=True,
    )
    time.sleep(4)
    _, notifs_after_replay = http_json(f"{API}/notifications", "GET", {"Authorization": f"Bearer {bob_tok}"})
    v2_after_replay = [
        n for n in extract_notifs(notifs_after_replay)
        if n.get("eventId") == correlated_event_id
    ]
    assert len(v2_after_replay) == 1, f"Duplicate notification created on replay! count={len(v2_after_replay)}"

    # 4. NiFi Outage & Recovery: Stop NiFi -> Bob accepts friend request -> succeeds while NiFi down -> Restart NiFi -> Alice gets V2 notification!
    subprocess.run(["docker", "stop", NIFI_CONTAINER], check=True, stdout=subprocess.DEVNULL)
    st_acc, acc = http_json(
        f"{API}/friend-requests/{fr['data']['id']}/accept",
        "POST",
        {"Authorization": f"Bearer {bob_tok}"}
    )
    assert st_acc == 200, f"Accept friend request failed during NiFi outage: {st_acc} {acc}"

    # Confirm OutboxEvent is PENDING/CLAIMED while NiFi is down
    _, diag_down = http_json(f"{API}/internal/notifications/v2/diagnostics", "GET", {"x-lifequest-service-token": SERVICE_TOKEN})
    assert diag_down["data"]["outbox"]["counts"]["PENDING"] >= 1 or diag_down["data"]["outbox"]["counts"]["CLAIMED"] >= 1

    # Restart NiFi and wait for eventual V2 delivery to Alice!
    subprocess.run(["docker", "start", NIFI_CONTAINER], check=True, stdout=subprocess.DEVNULL)
    alice_notif = None
    for _ in range(90):
        st_n, a_notifs = http_json(f"{API}/notifications", "GET", {"Authorization": f"Bearer {alice_tok}"})
        items = extract_notifs(a_notifs)
        acc_matches = [n for n in items if n.get("type") == "friend.accepted" and n.get("deliveryVersion") == "V2"]
        if acc_matches:
            alice_notif = acc_matches[0]
            break
        time.sleep(1.5)
    assert alice_notif is not None, "Pending OutboxEvent did NOT deliver to Alice after NiFi restart!"

    # 5. Record actual NiFi runtime stats
    stats_out = subprocess.run(
        ["docker", "stats", "--no-stream", "--format", "{{.Name}} | CPU={{.CPUPerc}} | MEM={{.MemUsage}}", NIFI_CONTAINER],
        capture_output=True, text=True, check=True
    ).stdout.strip()

    print(json.dumps({
        "status": "NIFI_RUNTIME_E2E_PASS",
        "correlatedFriendRequestEventId": correlated_event_id,
        "correlatedFriendAcceptedEventId": alice_notif["eventId"],
        "dlqFilesVerified": dlq_count,
        "replayDuplicateCount": len(v2_after_replay) - 1,
        "outageRecoveryVerified": True,
        "dockerStats": stats_out
    }, indent=2))


if __name__ == "__main__":
    main()
