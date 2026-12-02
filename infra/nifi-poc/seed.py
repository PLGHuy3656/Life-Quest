"""Generate synthetic events only; outputs JSON to stdout."""
import json
import uuid
from datetime import datetime, timezone

event_id = str(uuid.uuid4())
print(json.dumps({
    "eventId": event_id,
    "eventType": "TEST.NOTIFICATION",
    "schemaVersion": 1,
    "occurredAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    "actorId": None,
    "audience": {"recipientUserIds": [str(uuid.uuid4())], "excludeActor": True},
    "resource": {"type": "TEST", "id": str(uuid.uuid4())},
    "idempotencyKey": "test:" + event_id,
    "privacy": {"visibility": "PRIVATE", "redactContentInPush": True},
    "payload": {},
}))
