# INT-01E — Failure Recovery, Outage Resilience & DLQ Report

All failure scenarios were verified against **real PostgreSQL 18 + real Apache NiFi 2.13.0** (`infra/nifi/verify_runtime_e2e.py` -> `NIFI_RUNTIME_E2E_PASS` and `backend/tests/integration/int01eOutboxNotificationV2.test.mjs` -> `PASS`):

1. **NiFi Outage Resilience (Real `docker stop` / `docker start`):**
   - Stopped NiFi container while backend remained online.
   - Executed real `friend.accepted` domain action -> API succeeded immediately; `OutboxEvent` persisted durably as `PENDING` (zero user-facing error).
   - Restarted NiFi -> Outbox Publisher drained `PENDING` row -> NiFi delivered to V2 ingest -> Alice received Notification V2 (`eventId: 4986fc90-7571-4aae-bfd9-8282ee6e89ba`).
2. **Transient HTTP 503 / 429 Retry:**
   - Outbox Publisher applies exponential backoff and respects HTTP 429 retry semantics while keeping the exact same `eventId`.
   - NiFi `RetryFlowFile` performs bounded retry (`max=3`) on transient backend failures before routing exhausted FlowFiles to DLQ.
3. **Poison / Malformed / Unsupported Schema DLQ:**
   - Sent malformed JSON and unsupported `schemaVersion=99` directly to NiFi `ListenHTTP`.
   - Both were routed deterministically to `PutFile` (`/opt/nifi/dlq`): `dlqFilesVerified: 2`.
4. **Controlled Idempotent Replay:**
   - Replayed a previously delivered event through NiFi `GetFile` (`/opt/nifi/replay`) and via Backend `/api/v1/internal/notifications/v2/dlq/:eventId/replay`.
   - Verified `replayDuplicateCount: 0` due to `UNIQUE (eventId, userId)`.
5. **Publisher Crash Lease Recovery:**
   - Simulated expired `CLAIMED` lease (`claimExpiresAt < NOW()`). `recoverExpiredClaims()` reclaimed and delivered the event cleanly.
