import json
import subprocess
import sys
from pathlib import Path

root = Path(__file__).parent
flow = json.loads((root / "flow.json").read_text(encoding="utf-8"))
group = flow["flowContents"]
processors = group["processors"]
connections = group["connections"]
ids = {processor["identifier"] for processor in processors}
assert len(ids) == len(processors) == 4
assert len(connections) == 6
assert all(connection["source"]["id"] in ids and connection["destination"]["id"] in ids for connection in connections)
assert {p["type"].rsplit(".", 1)[-1] for p in processors} == {"GetFile", "InvokeHTTP", "RetryFlowFile", "PutFile"}
assert all(p["bundle"]["version"] == "2.13.0" for p in processors)
assert "#{poc.authorization}" in json.dumps(flow)
assert "parameterContexts" in flow
subprocess.run([sys.executable, "-m", "unittest", "-v", "test_sink"], cwd=root, check=True)
print("STATIC_FLOW_SHAPE_AND_SINK_TESTS=PASS")
