# INT-01E — Transactional Outbox Report

## Schema Addition (Migration #24)
File: `backend/prisma/migrations/20261202200000_int01e_transactional_outbox_notification_v2/migration.sql`
- Added `OutboxStatus` enum: `PENDING`, `CLAIMED`, `DELIVERED`, `FAILED`, `DEAD_LETTERED`.
- Added `OutboxEvent` table with `eventId` (UUID, unique), `schemaVersion`, `eventType`, `aggregateType`, `aggregateId`, `actorUserId`, `recipientUserIds` (`TEXT[]`), `payload` (`JSONB`), `status`, `attempts`, `maxAttempts`, `nextRetryAt`, `claimedBy`, `claimedAt`, `claimExpiresAt`, `deliveredAt`, `lastError`.
- Added `OutboxDeadLetter` table for terminal/poison events with replay tracking (`replayedAt`, `replayedBy`, `replayCount`).
- Extended `Notification` with additive columns `eventId` (nullable for legacy V1 rows) and `deliveryVersion` (default `'V1'`), plus `UNIQUE ("eventId", "userId")`.

## Concurrency & Worker Safety (`outboxRepository.js` & `outboxPublisher.js`)
- **Atomicity:** Domain state write and `OutboxEvent` insert execute inside the exact same `prisma.$transaction(...)`. Rolled-back domain transactions never leave orphaned outbox rows (verified in `int01eOutboxNotificationV2.test.mjs`).
- **Concurrent Claiming:** `claimPendingBatch()` uses PostgreSQL `FOR UPDATE SKIP LOCKED` with lease timestamps (`claimExpiresAt`) so multiple publisher instances never double-claim the same row.
- **No Lock Held During HTTP:** Claim transaction commits immediately; HTTP POST to NiFi (`NIFI_INGRESS_URL`) executes outside any DB transaction.
- **Crash / Lease Recovery:** `recoverExpiredClaims()` reclaims expired `CLAIMED` rows back to `PENDING` on every publisher tick.
- **Graceful Shutdown:** `server.js` invokes `stopOutboxPublisher()` on `SIGTERM`/`SIGINT`.
