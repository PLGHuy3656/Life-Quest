# INT-01E — Notification V2 Materialization & Realtime Report

## Internal Service Endpoint
- Mounted at `/api/v1/internal/notifications/v2`:
  - `POST /ingest` — Idempotent V2 notification materialization invoked by Apache NiFi `InvokeHTTP`.
  - `GET /diagnostics` — Outbox queue depth, DLQ count, V1/V2 notification counts, and publisher worker heartbeat.
  - `GET /dlq` — Lists dead-lettered events.
  - `POST /dlq/:eventId/replay` — Re-queues a dead-lettered event safely into `OutboxEvent` (`PENDING`).

## Materialization Guarantees (`notificationV2Service.js`)
1. **Strict Schema & Version Check:** Rejects unknown `schemaVersion` or malformed payloads with HTTP `400/422` (routed to NiFi DLQ, not retried infinitely).
2. **Live ACL & Preference Revalidation:** Before materializing a notification, re-checks active user blocks (`UserBlock`), private Album/Moment visibility, and user `notificationEnabled` preference. Blocked or unauthorized recipients are suppressed cleanly.
3. **Database-Enforced Idempotency:** Uses `UNIQUE (eventId, userId)` + `createMany({ skipDuplicates: true })` / upsert semantics. Replaying the same `eventId` 10 times produces `0` duplicate `Notification` rows (verified in both unit/integration tests and real NiFi replay E2E: `replayDuplicateCount: 0`).
4. **Historical V1 Preservation:** All 37 existing Primary V1 notifications (`10` read with `readAt` timestamps) remain untouched (`deliveryVersion = 'V1'`).
5. **Post-Commit Realtime Hint:** After DB commit, emits `server:notification_new` via Socket.IO to each recipient's authenticated room (`user:${recipientId}`). Frontend invalidates `['notifications']` without altering existing notification UI layout.
