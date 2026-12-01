# INT-02B — Productivity Domain & API Contract Mapping

**Date:** 2026-11-27  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`, `HEAD = c350227`, `MERGE_HEAD = c85d8a4`)  
**Scope:** Verified 1:1 contract audit between Frontend (`front-end/src`) and live Backend (`backend/src/modules/*` + `backend/prisma/schema.prisma`).

---

## 1. Conceptual & Terminology Mapping

| Frontend UI Concept | Backend Prisma Model | Frontend API Client | Verified Live Backend Endpoints |
| --- | --- | --- | --- |
| **Quest / Hành trình** (`QuestsPage`, `QuestDetailPage`) | `Goal` (`id`, `userId`, `title`, `description`, `startDate`, `dueDate`, `status`) | `goalsApi.ts` | `GET /api/v1/goals`, `POST /api/v1/goals`, `GET /api/v1/goals/:goalId`, `PATCH /api/v1/goals/:goalId`, `POST /api/v1/goals/:goalId/{pause,resume,complete,archive}` |
| **Epic / Chặng / Milestone** (`QuestCheckpointMap`, `QuestDetailPage`) | `Milestone` (`id`, `goalId`, `title`, `description`, `position`, `status`, `completedAt`, `deletedAt`) | `milestonesApi.ts` | `GET /api/v1/goals/:goalId/milestones`, `POST /api/v1/goals/:goalId/milestones`, `PATCH /api/v1/goals/:goalId/milestones/reorder`, `GET /api/v1/milestones/:milestoneId`, `PATCH /api/v1/milestones/:milestoneId`, `DELETE /api/v1/milestones/:milestoneId`, `POST /api/v1/milestones/:milestoneId/complete` |
| **Task / Nhiệm vụ** (`WorkPage`, `TaskDetailPage`, `PinnedBoard`, `TodayFeed`) | `Quest` (`id`, `userId`, `goalId?`, `milestoneId?`, `title`, `description`, `type`, `priority`, `proofRequirement`, `targetValue`, `targetUnit`, `estimatedDurationSeconds`, `xpReward`, `coinReward`, `startAt`, `dueAt`, `completedAt`, `archivedAt`, `status`, `deletedAt`, `isPinned`) | `questsApi.ts` | `GET /api/v1/quests`, `POST /api/v1/quests`, `GET /api/v1/quests/:questId`, `PATCH /api/v1/quests/:questId`, `DELETE /api/v1/quests/:questId`, `POST /api/v1/quests/:questId/pin`, `DELETE /api/v1/quests/:questId/pin`, `POST /api/v1/quests/:questId/archive`, `POST /api/v1/quests/:questId/restore` |
| **Task Schedule / Lịch thực hiện** (`TaskDetailPage`, `CalendarPage`) | `QuestSchedule` (`id`, `questId`, `scheduleType`, `timezone`, `startAt`, `endAt`, `recurrenceRule`, `isActive`) | `schedulesApi.ts` | `GET /api/v1/quests/:questId/schedules`, `POST /api/v1/quests/:questId/schedules`, `PATCH /api/v1/schedules/:scheduleId`, `DELETE /api/v1/schedules/:scheduleId` |
| **Today's Tasks & Summary** (`Dashboard`, `TodayFeed`, `HeroSection`) | Aggregated from `UserSettings.timezone`, `QuestSchedule`, `QuestExecution`, `UserGamification` | `todayApi.ts` | `GET /api/v1/today?date=YYYY-MM-DD` |
| **Task Execution Lifecycle** (`TaskDetailPage`, `WorkPage`, `TodayFeed`) | `QuestExecution` (`id`, `questId`, `userId`, `scheduleId?`, `status`, `scheduledAt`, `startedAt`, `completedAt`, `abandonedAt`, `progressValue`, `durationSeconds`) | `executionsApi.ts` | `GET /api/v1/executions`, `POST /api/v1/executions`, `GET /api/v1/executions/:executionId`, `POST /api/v1/executions/:executionId/start`, `PATCH /api/v1/executions/:executionId/progress`, `POST /api/v1/executions/:executionId/complete`, `POST /api/v1/executions/:executionId/skip`, `POST /api/v1/executions/:executionId/abandon` |

All endpoints return the standard Backend response envelope:
- Success: `{ success: true, message?: string, data: T }` (unwrapped by `httpClient.ts`).
- Error: `{ success: false, code: string, message: string, details?: unknown }` (mapped to `ApiClientError`).

---

## 2. Exact Validation Rules, State Transitions & Error Codes

### 2.1 Goals (UI: Quest / Hành trình)
- **Create (`POST /api/v1/goals`):** `title` (3–100 chars), `description` (optional), `startDate` (ISO), `dueDate` (ISO, strictly `startDate < dueDate`, else `400 INVALID_GOAL_DATE_RANGE`). Returns `201`.
- **Ownership:** `goal.userId !== userId` -> `403 GOAL_ACCESS_DENIED`; missing -> `404 GOAL_NOT_FOUND`.
- **State Machine:**
  - `ACTIVE -> PAUSED` (`POST /:id/pause`; else `400 GOAL_CANNOT_BE_PAUSED`)
  - `PAUSED -> ACTIVE` (`POST /:id/resume`; else `400 GOAL_CANNOT_BE_RESUMED`)
  - `ACTIVE -> COMPLETED` (`POST /:id/complete`; else `400 GOAL_CANNOT_BE_COMPLETED`)
  - `ACTIVE|PAUSED -> ARCHIVED` (`POST /:id/archive`; `ARCHIVED` -> `400 GOAL_ALREADY_ARCHIVED`; `COMPLETED` -> `400 GOAL_CANNOT_BE_ARCHIVED`)
  - Updating `COMPLETED` or `ARCHIVED` goal -> `400 GOAL_CANNOT_BE_UPDATED`.
- **Deletion:** Goals use archive (`status = 'ARCHIVED'`), not hard delete.

### 2.2 Milestones (UI: Epic / Chặng)
- **Create (`POST /api/v1/goals/:goalId/milestones`):** Locks parent `Goal` (`FOR UPDATE`), requires `goal.status === 'ACTIVE'` (else `400 GOAL_NOT_ACTIVE`), assigns `position = max + 1`.
- **Ownership:** Inherited from parent `Goal` (`403 GOAL_ACCESS_DENIED`, `404 MILESTONE_NOT_FOUND`).
- **Update / Delete / Complete / Reorder:**
  - Blocked on `ARCHIVED` goal (`403 GOAL_ARCHIVED`).
  - `DELETE /api/v1/milestones/:id` performs **soft delete** (`deletedAt = now()`).
  - `POST /api/v1/milestones/:id/complete` sets `status = 'COMPLETED'`, `completedAt = now()`; duplicate -> `400 MILESTONE_ALREADY_COMPLETED`.
  - `PATCH /api/v1/goals/:goalId/milestones/reorder` requires exact set of all non-deleted milestone IDs (`400 DUPLICATE_MILESTONE_IDS` / `400 INVALID_MILESTONE_IDS`).

### 2.3 Quests (UI: Task / Nhiệm vụ)
- **List (`GET /api/v1/quests`):** Filters: `status` (`ACTIVE` | `ARCHIVED`), `goalId` (UUID), `milestoneId` (UUID), `search` (1–100 chars). Always scoped to `req.user.id`, excludes `deletedAt !== null`.
- **Create (`POST /api/v1/quests`):**
  - `title` (3–100 chars, required), `description` (max 500, optional), `type` (`SIMPLE | QUANTITY | DURATION | PROGRESS | FOCUS`), `priority` (`0..32767`), `proofRequirement` (`NONE | OPTIONAL | REQUIRED`), `targetValue` (positive, max 2 decimals), `targetUnit` (max 50), `estimatedDurationSeconds` (positive int), `startAt` (ISO), `dueAt` (ISO), `goalId` (optional UUID), `milestoneId` (optional UUID).
  - Relational integrity enforced by Backend: `milestoneId` without `goalId` -> `400 MILESTONE_REQUIRES_GOAL`; `milestone.goalId !== goalId` -> `400 MILESTONE_GOAL_MISMATCH`; non-ACTIVE goal -> `400 GOAL_CANNOT_CREATE_QUEST`; foreign goal -> `403 GOAL_ACCESS_DENIED`.
- **Update (`PATCH /api/v1/quests/:id`):** Blocked if `ARCHIVED` (`409 QUEST_CANNOT_UPDATE`). Same Goal/Milestone integrity checks.
- **Pin / Unpin:** `POST /quests/:id/pin` (`409 QUEST_ALREADY_PINNED`, `409 QUEST_CANNOT_PIN` if archived); `DELETE /quests/:id/pin` (`409 QUEST_NOT_PINNED`).
- **Archive / Restore / Delete:** `POST /quests/:id/archive` (`status = 'ARCHIVED'`, `archivedAt = now()`); `POST /quests/:id/restore` (`status = 'ACTIVE'`); `DELETE /quests/:id` performs **soft delete** (`deletedAt = now()`).

### 2.4 QuestSchedules (UI: Lịch thực hiện)
- **Create (`POST /api/v1/quests/:questId/schedules`):**
  - `scheduleType`: `ONE_TIME` | `RECURRING`
  - `timezone`: IANA string (e.g. `Asia/Ho_Chi_Minh`)
  - `startAt`: ISO timestamp (required); `endAt`: ISO timestamp > `startAt` (optional)
  - `recurrenceRule`: required when `RECURRING` (`frequency: DAILY|WEEKLY|MONTHLY`, `interval >= 1`, `daysOfWeek?: 0..6[]`, `timeOfDay?: HH:mm`), forbidden when `ONE_TIME`.
- **Deactivate (`DELETE /api/v1/schedules/:scheduleId`):** Soft-deactivates (`isActive = false`).
- **Deadline vs Execution Schedule:** `Quest.dueAt` is the task deadline; `QuestSchedule.startAt` / `recurrenceRule` is the planned execution schedule evaluated by `GET /api/v1/today`.

### 2.5 Today Aggregation (`GET /api/v1/today`)
- Uses `UserSettings.timezone` (fallback `UTC`) to determine `targetDateStr` (`YYYY-MM-DD`) unless `query.date` is passed.
- Returns `{ date, timezone, summary: { totalTasks, completedTasks, completionRatePercentage, totalFocusDurationSeconds }, executions, schedules, streak, gamification: { totalXp, level, coinBalance } }`.

### 2.6 QuestExecutions (UI: Thực hiện nhiệm vụ)
- **Lifecycle State Machine:**
  - `POST /api/v1/executions` -> creates `PLANNED` (default) or `IN_PROGRESS` (`startImmediately: true`). Blocked if quest is not `ACTIVE` (`400 QUEST_CANNOT_EXECUTE`).
  - `POST /api/v1/executions/:id/start` -> `PLANNED -> IN_PROGRESS` (idempotent if already `IN_PROGRESS`; else `400 INVALID_STATE_TRANSITION`).
  - `PATCH /api/v1/executions/:id/progress` -> updates `progressValue` and optional `durationSeconds` while `IN_PROGRESS` (else `400 EXECUTION_NOT_IN_PROGRESS`).
  - `POST /api/v1/executions/:id/complete` -> `IN_PROGRESS -> COMPLETED`. Validates:
    1. Status checks: `COMPLETED` -> `409 EXECUTION_ALREADY_COMPLETED`; `PLANNED` -> `400 EXECUTION_NOT_STARTED`; other -> `400 INVALID_STATE_TRANSITION`.
    2. Target condition (`checkTargetMet`): `QUANTITY`/`PROGRESS` require `progressValue >= targetValue`; `DURATION`/`FOCUS` require duration >= target; unmet -> `400 TARGET_NOT_MET`.
    3. Proof requirement: if `quest.proofRequirement === 'REQUIRED'` and `!proofsRepository.hasValidProof(executionId)` -> `400 PROOF_REQUIRED`.
    4. Atomic completion + reward award inside `prisma.$transaction`: transitions `IN_PROGRESS -> COMPLETED` and awards `quest.xpReward` & `quest.coinReward` into `UserGamification` (`level = Math.floor(Number(totalXp) / 100) + 1`).
  - `POST /api/v1/executions/:id/skip` -> `PLANNED -> SKIPPED` (else `400 CANNOT_SKIP_EXECUTION`).
  - `POST /api/v1/executions/:id/abandon` -> `IN_PROGRESS -> ABANDONED` (else `400 CANNOT_ABANDON_EXECUTION`).

---

## 3. Audit Findings & Integration Gaps Identified

1. **Backend Concurrency Guard Needed (`executionsService.js` / `executionsRepository.js`):**
   - `completeExecution` checked `execution.status === 'COMPLETED'` *outside* `prisma.$transaction` and updated by `id` alone inside the transaction. Two simultaneous `POST /executions/:id/complete` calls could both pass the pre-check and grant duplicate XP/Coin.
   - **Resolution:** Perform atomic conditional update `updateMany({ where: { id: executionId, status: 'IN_PROGRESS' }, data: { status: 'COMPLETED', completedAt } })` inside `prisma.$transaction`; throw `409 EXECUTION_ALREADY_COMPLETED` if `count === 0` before calling `awardRewards`. No Prisma schema change required.
2. **Quest & Epic Progress Derivation (`QuestsPage.tsx`, `QuestDetailPage.tsx`, `WorkPage.tsx`):**
   - Backend `completeExecution` sets `QuestExecution.completedAt`, leaving `Quest.completedAt` null. Frontend previously computed Quest/Epic progress strictly from `Quest.completedAt`.
   - **Resolution:** Merge verified `COMPLETED` `QuestExecution` records into Frontend task completion state so Quest/Epic progress bars and Work Hub "Hoàn thành" filters update accurately from real PostgreSQL executions.
3. **Stale Pending Execution Placeholders (`TaskDetailPage.tsx`, `WorkPage.tsx`, `TodayFeed.tsx`):**
   - `TaskDetailPage.tsx` still had a disabled `"Chờ Backend Execution API"` section below Description; `WorkPage.tsx` task card check buttons were disabled; `TodayFeed.tsx` still called `dashboardRepository.completeQuestExecution()` (501).
   - **Resolution:** Wire all three surfaces to real `executionsApi` while preserving Warm Companion UI layout and respecting `proofRequirement === 'REQUIRED'`.
4. **Task Scheduling UI (`TaskDetailPage.tsx` & `useWorkData.ts`):**
   - `schedulesApi.ts` existed but had no hooks or UI controls.
   - **Resolution:** Add `useTaskSchedulesQuery` / `useScheduleMutations` and a compact schedule section on `TaskDetailPage.tsx` so users can create/view/deactivate real `QuestSchedule` records persisted to PostgreSQL.
5. **Query Cache Account Isolation (`useWorkData.ts`, `useDashboardData.ts`):**
   - Query keys used `authed: boolean` instead of `userId`.
   - **Resolution:** Scope all productivity and dashboard query keys by `userId` so switching accounts (User A -> Logout -> User B) can never expose cached data from User A.
6. **Out-of-Scope / Honestly Bounded Features:**
   - **Habits (`/work/habits`):** No Backend `Habit` table; remains mock prototype.
   - **Collaborative Quests Preview (`COLLAB_PREVIEW_QUESTS`):** Backend `Goal` is single-owner; remains clearly labeled preview.
   - **Proof Binary Upload (`TaskEvidenceSection`):** Remains local preview; Backend `400 PROOF_REQUIRED` is strictly respected and surfaced as an error without bypassing validation.
   - **XP/Coin Ledger Tables (`XpTransaction`, `CoinTransaction`):** Current Backend `executionsRepository.awardRewards` updates `UserGamification` directly without writing `XpTransaction`/`CoinTransaction` rows; Frontend reads real `UserGamification` via `GET /api/v1/today` without fabricating rewards.
