# INT-01D — Heart Ledger & Concurrency Integrity

## 1. Schema & DB Invariants (Migration #15)
- `HeartAccount`: `userId @id`, `balance`, `maxBalance`, `consecutiveFailedDays`, `lastEvaluatedDate`, `activatedAt`, `policyVersion`.
- `HeartDailyEvaluation`: `@@unique([userId, businessDate])` — prevents duplicate evaluation of the same day.
- `HeartLedger`: `evaluationId @unique` — prevents duplicate Heart deduction for the same daily evaluation.

## 2. Atomic Locking & Race Protection
- Acquires `pg_advisory_xact_lock(hashtext('heart_eval:' + userId))` inside `prisma.$transaction`.
- Evaluation record, `HeartAccount` update, and `HeartLedger` insertion commit atomically.
- Verified in `backend/tests/integration/habitStreakAndHeart.test.mjs`: concurrent `Promise.all([evaluateBusinessDayForUser(...), evaluateBusinessDayForUser(...)])` on Failed Day 2 produces strictly 1 evaluation, 1 Heart deduction (`3 -> 2`), 1 `HeartLedger` entry, and 1 Notification V1.
- Owner-scoped APIs: `GET /api/v1/gamification/me` (includes `heart`) and `GET /api/v1/gamification/me/heart-ledger` (paginated, `401` unauthenticated, strict `userId` scoping).
