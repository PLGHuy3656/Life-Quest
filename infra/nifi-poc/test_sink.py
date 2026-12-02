import copy
import importlib.util
import os
import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

os.environ["POC_TOKEN"] = "test-only-token-" + "x" * 32
spec = importlib.util.spec_from_file_location("sink", Path(__file__).with_name("sink.py"))
sink = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sink)

EVENT = {
    "eventId": "11111111-1111-4111-8111-111111111111",
    "eventType": "TEST.NOTIFICATION",
    "schemaVersion": 1,
    "occurredAt": "2026-12-01T00:00:00Z",
    "actorId": None,
    "audience": {"recipientUserIds": ["22222222-2222-4222-8222-222222222222"], "excludeActor": True},
    "resource": {"type": "TEST", "id": "33333333-3333-4333-8333-333333333333"},
    "idempotencyKey": "test:example",
    "privacy": {"visibility": "PRIVATE", "redactContentInPush": True},
    "payload": {},
}


class ValidationTests(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(sink.validate(EVENT), (EVENT["eventId"], EVENT["idempotencyKey"]))

    def test_rejects_invalid_envelopes(self):
        for field, value in [("eventId", "invalid"), ("schemaVersion", True),
                             ("occurredAt", "2026-12-01"), ("payload", {"secret": "x"}),
                             ("eventType", "friend.request"), ("idempotencyKey", "other")]:
            candidate = copy.deepcopy(EVENT)
            candidate[field] = value
            with self.subTest(field=field), self.assertRaises((ValueError, TypeError, AttributeError)):
                sink.validate(candidate)

    def test_rejects_extra_fields(self):
        candidate = {**EVENT, "token": "not allowed"}
        with self.assertRaises(ValueError):
            sink.validate(candidate)

    def test_delivery_duplicate_and_authorization(self):
        with tempfile.TemporaryDirectory() as directory:
            sink.DB_PATH = str(Path(directory) / "receipts.sqlite")
            server = ThreadingHTTPServer(("127.0.0.1", 0), sink.Handler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            url = f"http://127.0.0.1:{server.server_port}/synthetic/deliver"
            def send(token, event):
                request = urllib.request.Request(url, data=json.dumps(event).encode(), method="POST",
                                                 headers={"Authorization": "Bearer " + token})
                try:
                    with urllib.request.urlopen(request, timeout=3) as response:
                        return response.status, json.load(response)
                except urllib.error.HTTPError as error:
                    with error:
                        return error.code, json.load(error)
            try:
                self.assertEqual(send("wrong", EVENT)[0], 401)
                self.assertEqual(send(sink.TOKEN, EVENT)[0], 201)
                self.assertEqual(send(sink.TOKEN, EVENT)[1]["status"], "duplicate")
                self.assertEqual(send(sink.TOKEN, {**EVENT, "eventId": "bad"})[0], 400)
                other = {**EVENT, "eventId": "44444444-4444-4444-8444-444444444444"}
                self.assertEqual(send(sink.TOKEN, other)[0], 409)
            finally:
                server.shutdown()
                thread.join(timeout=3)
                server.server_close()


if __name__ == "__main__":
    unittest.main()
