# INT-01D — Daily Evaluation Architecture

## 1. Authoritative Pipeline (`backend/src/modules/gamification/heartService.js`)
- `evaluateBusinessDayForUser(userId, businessDate, { now })` evaluates one closed `Asia/Ho_Chi_Minh` business day atomically inside `prisma.$transaction`.
- Clients cannot pass Heart balances or trigger arbitrary historical finalization.
- Reads authoritative `Quest`, `QuestSchedule`, and `QuestExecution (status = 'COMPLETED')` — guaranteeing rejected duplicate proofs (INT-01C.1) never satisfy daily completion.

## 2. Scheduler & Startup Reconciliation (`backend/src/jobs/heartJobs.js` & `jobs/index.js`)
- Daily cron: `15 0 * * *` (`00:15` `Asia/Ho_Chi_Minh`), guarded by `runWithGuard('heartDailyEvaluation', ...)`.
- Startup reconciliation: 5 seconds after non-test server boot, `runWithGuard('heartStartupReconcile', ...)` runs `reconcileUserHearts` across all `HeartAccount`s to catch up any missed closed days if Docker/PC was powered off overnight.
- Bounded catch-up window: `MAX_RECONCILE_DAYS = 14`, strictly chronological (`startDate -> yesterday`), strictly `>= activationDate`, and idempotent via `UNIQUE(userId, businessDate)`.
