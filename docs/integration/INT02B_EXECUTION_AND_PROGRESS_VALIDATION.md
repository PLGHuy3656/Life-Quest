# INT-02B — Execution Lifecycle, Progress & Reward Validation

**Date:** 2026-11-27  
**Workspace:** `D:\Development\LifeQuest_Integration`  
**Scope:** Real `QuestExecution` lifecycle, atomic reward consistency, proof validation, and direct read-only PostgreSQL verification.

---

## 1. Execution Lifecycle Wiring (Phase 4)

- **API Client (`front-end/src/services/api/executionsApi.ts`):**
  - `GET /api/v1/executions` (list by `questId` / `status`)
  - `POST /api/v1/executions` (create `PLANNED` or `IN_PROGRESS`)
  - `POST /api/v1/executions/:id/start` (`PLANNED -> IN_PROGRESS`)
  - `PATCH /api/v1/executions/:id/progress` (update `progressValue` / `durationSeconds`)
  - `POST /api/v1/executions/:id/complete` (`IN_PROGRESS -> COMPLETED`)
  - `POST /api/v1/executions/:id/skip` (`PLANNED -> SKIPPED`)
  - `POST /api/v1/executions/:id/abandon` (`IN_PROGRESS -> ABANDONED`)
- **UI Surfaces Updated (preserving Warm Companion design):**
  - `TaskDetailPage.tsx`: Replaced stale `"Chờ Backend Execution API"` placeholder with real Start, Complete, Progress Update (when `targetValue` is set), Skip, and Abandon controls.
  - `WorkPage.tsx`: Wired task card completion button to real `executionsApi` for active simple tasks (tasks with `proofRequirement === 'REQUIRED'` or `targetValue` open `TaskDetailPage` so validation requirements are respected), with in-flight guard preventing duplicate clicks.
  - `TodayFeed.tsx`: Wired `Hoàn thành` button to real `executionsApi` in LIVE mode (retaining honest preview boundary in MOCK mode).
- **Proof Validation Boundary:**
  - Tasks with `proofRequirement === 'REQUIRED'` are NOT bypassed. Attempting to complete without a valid `QuestProof` returns HTTP `400 PROOF_REQUIRED` from Backend and leaves the execution in `IN_PROGRESS` (verified in Live E2E Scenario D and PostgreSQL audit).

---

## 2. Atomic Concurrency Fix & Reward Consistency (Phase 5)

- **Critical Concurrency Defect Found in Phase 0 Audit:**
  - `backend/src/modules/executions/executionsService.js` previously checked `execution.status === 'COMPLETED'` outside `prisma.$transaction` and updated by `id` alone inside the transaction. Two simultaneous `POST /executions/:id/complete` requests could both pass the pre-check and award duplicate XP/Coins.
- **Narrow Surgical Fix Applied (Zero Schema Changes):**
  - Added `completeExecutionAtomically(executionId, completedAt, tx)` in `backend/src/modules/executions/executionsRepository.js` using `tx.questExecution.updateMany({ where: { id: executionId, status: 'IN_PROGRESS' }, data: { status: 'COMPLETED', completedAt } })`.
  - Updated `completeExecution` in `executionsService.js` to verify `claimed.count > 0` inside `prisma.$transaction` before awarding rewards (throwing `409 EXECUTION_ALREADY_COMPLETED` otherwise).
  - Updated `awardRewards` in `executionsRepository.js` to use atomic `upsert` + `{ increment: BigInt(...) }` on `UserGamification`.
- **Live Verification:**
  - `Promise.all([POST /executions/:id/complete, POST /executions/:id/complete])` against Docker Backend + PostgreSQL returned exact status pair `[200, 409]`.
  - Frontend never fabricates client-side XP, Coins, or levels; all displayed values come from `GET /api/v1/today` (`gamification`) and `POST /api/v1/executions/:id/complete`.

---

## 3. Direct Read-Only PostgreSQL Audit

Executed read-only SQL against container `lifequest-int01a2-postgres-1` (`lifequest` database) after Live E2E completion:

| Table | Persisted Row Count | Integrity Check |
| --- | ---: | --- |
| `User` | 52 | PASS |
| `Goal` | 9 | PASS |
| `Milestone` | 8 | `orphan_milestones = 0` |
| `Quest` | 21 | `orphan_quest_milestones = 0` |
| `QuestSchedule` | 5 | PASS |
| `QuestExecution` | 8 (`7 COMPLETED`, `1 IN_PROGRESS`) | `cross_user_executions = 0` |
| `UserGamification` | 51 | PASS (atomic updates, zero duplicate rewards) |
| `XpTransaction` | 2 | Existing ledger rows preserved (no schema change) |
| `CoinTransaction` | 2 | Existing ledger rows preserved (no schema change) |

Note: The single `IN_PROGRESS` execution belongs to the `proofRequirement === 'REQUIRED'` E2E task, confirming Backend rejected completion without valid proof.
