"""Synthetic delivery receiver. Never mount into the LifeQuest application."""
import hmac
import json
import os
import sqlite3
from contextlib import closing
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from uuid import UUID

MAX_BYTES = 16 * 1024
TOKEN = os.environ.get("POC_TOKEN", "")
DB_PATH = os.environ.get("POC_DB_PATH", "/poc/data/receipts.sqlite")
if len(TOKEN) < 32:
    raise SystemExit("POC_TOKEN must contain at least 32 characters")


def validate(event):
    required = {"eventId", "eventType", "schemaVersion", "occurredAt", "actorId",
                "audience", "resource", "idempotencyKey", "privacy", "payload"}
    if not isinstance(event, dict) or set(event) != required:
        raise ValueError("invalid fields")
    UUID(event["eventId"])
    if event["actorId"] is not None:
        UUID(event["actorId"])
    if event["eventType"] != "TEST.NOTIFICATION" or type(event["schemaVersion"]) is not int or event["schemaVersion"] != 1:
        raise ValueError("invalid event type")
    if not isinstance(event["occurredAt"], str) or not event["occurredAt"].endswith("Z"):
        raise ValueError("invalid timestamp")
    datetime.fromisoformat(event["occurredAt"].replace("Z", "+00:00"))
    audience = event["audience"]
    if not isinstance(audience, dict) or set(audience) != {"recipientUserIds", "excludeActor"} or type(audience["excludeActor"]) is not bool:
        raise ValueError("invalid audience")
    recipients = audience["recipientUserIds"]
    if not isinstance(recipients, list) or len(recipients) != 1:
        raise ValueError("one synthetic recipient required")
    UUID(recipients[0])
    resource = event["resource"]
    if not isinstance(resource, dict) or set(resource) != {"type", "id"} or resource["type"] != "TEST":
        raise ValueError("invalid resource")
    UUID(resource["id"])
    privacy = event["privacy"]
    if privacy != {"visibility": "PRIVATE", "redactContentInPush": True} or event["payload"] != {}:
        raise ValueError("invalid privacy or payload")
    key = event["idempotencyKey"]
    if not isinstance(key, str) or not key.startswith("test:") or len(key) > 128:
        raise ValueError("invalid key")
    return event["eventId"], key


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def respond(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path != "/synthetic/receipts":
            return self.respond(404, {"error": "not found"})
        if not hmac.compare_digest(self.headers.get("Authorization", ""), "Bearer " + TOKEN):
            return self.respond(401, {"error": "unauthorized"})
        with closing(sqlite3.connect(DB_PATH, timeout=10)) as db:
            db.execute("CREATE TABLE IF NOT EXISTS receipts (event_id TEXT PRIMARY KEY, idem_key TEXT UNIQUE NOT NULL)")
            rows = db.execute("SELECT event_id, idem_key FROM receipts ORDER BY rowid ASC").fetchall()
        return self.respond(200, {"count": len(rows), "receipts": [{"eventId": r[0], "idempotencyKey": r[1]} for r in rows]})

    def do_POST(self):
        if self.path != "/synthetic/deliver":
            return self.respond(404, {"error": "not found"})
        if not hmac.compare_digest(self.headers.get("Authorization", ""), "Bearer " + TOKEN):
            return self.respond(401, {"error": "unauthorized"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 1 or length > MAX_BYTES:
                raise ValueError("invalid size")
            event = json.loads(self.rfile.read(length))
            event_id, key = validate(event)
        except (TypeError, ValueError, KeyError, AttributeError, UnicodeDecodeError):
            return self.respond(400, {"error": "invalid synthetic event"})
        with closing(sqlite3.connect(DB_PATH, timeout=10)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS receipts (event_id TEXT PRIMARY KEY, idem_key TEXT UNIQUE NOT NULL)")
            db.execute("BEGIN IMMEDIATE")
            previous = db.execute("SELECT event_id, idem_key FROM receipts WHERE event_id=? OR idem_key=?", (event_id, key)).fetchone()
            if previous:
                if previous != (event_id, key):
                    return self.respond(409, {"error": "identity conflict"})
                return self.respond(200, {"status": "duplicate", "eventId": event_id})
            db.execute("INSERT INTO receipts VALUES (?, ?)", (event_id, key))
        return self.respond(201, {"status": "delivered", "eventId": event_id})


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
