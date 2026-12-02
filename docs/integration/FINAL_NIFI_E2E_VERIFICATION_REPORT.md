# Final Apache NiFi 2.13.0 End-to-End Verification Report

## 1. Event Chain Verified
`Business Transaction -> OutboxEvent (PostgreSQL) -> Outbox Publisher -> Apache NiFi 2.13.0 -> Notification V2 (/api/v1/internal/notifications/v2) -> Persistent Notification -> Recipient Delivery`

## 2. Six Group Quest Durable Events Verified
Verified via real Apache NiFi 2.13.0 E2E (`verify_nifi_group_quest_6events.py`, `NIFI_6_GROUP_QUEST_EVENTS_E2E_PASS`, `OUTBOX_SUMMARY: DELIVERED|6`, backend event/outbox source unchanged on `635f7a9e`):
1. `group_quest.task_assigned` — DELIVERED
2. `group_quest.task_reassigned` — DELIVERED
3. `group_quest.task_unassigned` — DELIVERED
4. `group_quest.deadline_changed` — DELIVERED
5. `group_quest.role_changed` — DELIVERED
6. `group_quest.ownership_transferred` — DELIVERED

## 3. Reliability, Idempotency & Failure Recovery
- Verified in `tests/integration/int01eOutboxNotificationV2.test.mjs` (`1/1 PASS` on `635f7a9e`):
  - Concurrency claims (`FOR UPDATE SKIP LOCKED`), lease recovery, retry/backoff when ingress is unavailable, malformed event routing to `OutboxDeadLetter` (DLQ), DLQ replay, Notification V2 service-token auth (`401`/`200`), `eventId` idempotency (duplicate prevention), and recipient ACL revalidation.
- **Primary NiFi Live Runtime (`https://127.0.0.1:45580`):** `lifequest-primary-nifi-1` (`apache/nifi:2.13.0`) **Up (healthy)**, **`7/7` processors `RUNNING`**, `0` DLQ, `OUTBOX_PUBLISHER_ENABLED=true` (`publisher.running: true`).
- **Transport Semantics Disclosure:** Delivery semantics are **at-least-once transport with idempotent consumer persistence** (deduplicated by `eventId`); we do not claim exactly-once network transport.
