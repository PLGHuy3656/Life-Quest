"""Run only in an approved exclusive slot after stopping all processors in the PoC group."""
import argparse
import json
import os
import ssl
import subprocess
import time
import urllib.error
import urllib.request
from uuid import UUID

parser = argparse.ArgumentParser()
parser.add_argument("--group-id", required=True)
parser.add_argument("--ca-file", required=True)
parser.add_argument("--allow-restart", action="store_true")
args = parser.parse_args()
UUID(args.group_id)
if not args.allow_restart:
    parser.error("restart requires --allow-restart")
token = os.environ.get("NIFI_QA_API_TOKEN")
if not token:
    parser.error("provide NIFI_QA_API_TOKEN in the local environment")
context = ssl.create_default_context(cafile=args.ca_file)
url = f"https://localhost:45780/nifi-api/flow/process-groups/{args.group_id}/status"


def status():
    request = urllib.request.Request(url, headers={"Authorization": "Bearer " + token})
    with urllib.request.urlopen(request, context=context, timeout=5) as response:
        return json.load(response)["processGroupStatus"]["aggregateSnapshot"]


before = status()
if before.get("runningCount") != 0 or before.get("queuedCount", 0) < 1:
    raise SystemExit("Stop all processors and queue at least one synthetic event before running")
container = os.environ.get("NIFI_QA_CONTAINER", "lifequest-anti-nifi-nifi-1")
expected_project = os.environ.get("NIFI_QA_PROJECT", "lifequest-anti-nifi")
label = subprocess.check_output(["docker", "inspect", "-f",
                                 '{{ index .Config.Labels "com.docker.compose.project" }}',
                                 container], text=True).strip()
if label != expected_project:
    raise SystemExit(f"Unexpected container project: {label} != {expected_project}")
subprocess.run(["docker", "restart", container], check=True)
after = None
for _ in range(90):
    try:
        after = status()
        break
    except (OSError, urllib.error.URLError, KeyError):
        time.sleep(2)
if after is None:
    raise SystemExit("NiFi did not become ready")
if after.get("runningCount") != 0 or after.get("queuedCount") != before["queuedCount"]:
    raise SystemExit("Queue count or stopped state changed; investigate before resuming")
print("RESTART_QUEUE_COUNT_MATCH", before["queuedCount"])
print("Compare event IDs and receipt count after resuming; count alone is not proof of delivery.")
