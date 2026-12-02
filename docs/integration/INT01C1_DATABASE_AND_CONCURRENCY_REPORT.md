# INT-01C.1 — Database Schema, Concurrency & Transaction Integrity Report

## 1. Canonical Migration (`14th`)
- **Migration:** `backend/prisma/migrations/20261201150000_add_proof_integrity_and_consumption/migration.sql`
- **Historical migrations preserved:** All 13 prior migrations untouched (`0` checksum changes).
- **Schema changes:**
  - `Media`: added nullable `contentSha256 CHAR(64)`, `normalizedSha256 CHAR(64)`, `perceptualHash CHAR(16)`, `perceptualAlgo VARCHAR(32)` + non-unique indexes on `(ownerUserId, contentSha256)` and `(ownerUserId, normalizedSha256)`. **No unique constraint on `Media`**, preserving Avatar/Social/Album reuse.
  - `ProofConsumption`: dedicated consumption ledger linking `userId`, `executionId @unique`, `proofId @unique`, `mediaId`, `contentSha256`, `normalizedSha256`, `uniqueScopeKey`, `normalizedUniqueKey`, `perceptualHash`, `perceptualAlgo`, `isHistoricalDuplicate`, `consumedAt`.
  - **DB-level invariants:** `@@unique([userId, uniqueScopeKey])` and `@@unique([userId, normalizedUniqueKey])`. Active consumptions populate both keys; historical duplicates set `isHistoricalDuplicate = true` and `NULL` keys (PostgreSQL treats `NULL` values as distinct in `UNIQUE` indexes), yielding **zero Prisma schema drift** (`prisma migrate diff --exit-code` = `0`).

## 2. Concurrency & Atomic Transaction Strategy
- **Deterministic Advisory Lock Order:** Both `uploadExecutionPhoto` and `completeExecution` acquire `pg_advisory_xact_lock(hashtext('proof_user:' + userId))` **first**, then `pg_advisory_xact_lock(hashtext('quest_exec:' + questId))`, preventing lock-order deadlocks.
- **Completion Boundary Atomicity:** Inside a single `prisma.$transaction`:
  1. Re-verify `IN_PROGRESS` status, recurring occurrence window, and valid persisted photo.
  2. Re-evaluate exact duplicate & perceptual similarity against `ProofConsumption`.
  3. Claim execution (`completeExecutionAtomically`), insert `ProofConsumption`, update `Quest.completedAt` (if non-recurring), award XP/Coin ledgers (`awardRewards`), and record qualifying `Streak`.
  4. Translate any `P2002` unique constraint violation cleanly into HTTP `409 PROOF_DUPLICATE_EXACT` (never HTTP `500`).
- **Verified Race Test:** Two executions upload the same unused photo simultaneously (`200`, `200`), then race `POST /complete` -> strictly `[200, 409]` (`PROOF_DUPLICATE_EXACT`), with **exactly one** XP/Coin reward granted.
