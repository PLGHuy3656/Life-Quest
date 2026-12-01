# INT-02B — Task, Quest, Epic & Schedule Live Integration Report

**Date:** 2026-11-27  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`, `HEAD = c350227`, `MERGE_HEAD = c85d8a4`)  
**Runtime:** Frontend Vite (`http://localhost:5173`) + Docker Backend (`127.0.0.1:3000`, `lifequest-int01a2-backend-1`) + Docker PostgreSQL 18 (`lifequest-int01a2-postgres-1`)

---

## 1. Standalone Task Live Integration (Phase 1)

- **Backend Contract:** `/api/v1/quests` (`GET`, `POST`, `GET /:id`, `PATCH /:id`, `DELETE /:id`, `POST /:id/pin`, `DELETE /:id/pin`, `POST /:id/archive`, `POST /:id/restore`).
- **Frontend Wiring:** `questsApi.ts`, `useWorkData.ts`, `useDashboardData.ts`, `WorkPage.tsx`, `TaskDetailPage.tsx`, `DashboardSheets.tsx`.
- **Verified Behaviors:**
  - Create, read list, read detail, inline & sheet edit, pin/unpin (Fox-Paw button), archive/restore, soft delete all persist to PostgreSQL.
  - No silent fallback to mock fixtures on live API error; explicit error banner is displayed.
  - All query keys scoped by `userKey` (`user.id`) to prevent cross-account cache bleed.

---

## 2. Quest (`Goal`) -> Epic (`Milestone`) -> Task (`Quest`) Hierarchy (Phase 2)

- **Backend Contracts:**
  - Quests (`Goal`): `GET/POST /api/v1/goals`, `GET/PATCH /api/v1/goals/:id`, `POST /api/v1/goals/:id/{pause,resume,complete,archive}`
  - Epics (`Milestone`): `GET/POST /api/v1/goals/:goalId/milestones`, `PATCH/DELETE /api/v1/milestones/:id`, `POST /api/v1/milestones/:id/complete`, `PATCH /api/v1/goals/:goalId/milestones/reorder`
  - Linked Tasks: `POST/PATCH /api/v1/quests` with `goalId` + optional `milestoneId` (Backend enforces relational ownership and `milestone.goalId === goalId`).
- **Frontend Wiring:** `goalsApi.ts`, `milestonesApi.ts`, `QuestsPage.tsx`, `QuestDetailPage.tsx`, `QuestCheckpointMap.tsx`.
- **Verified Behaviors:**
  - Creating an Epic (`Milestone`) via `QuestDetailPage` UI sheet persists to PostgreSQL and appears immediately on the checkpoint map and Epic filter strip.
  - Creating a Linked Task via `QuestDetailPage` UI sheet persists with `goalId` and optional `milestoneId`.
  - Reloading the browser restores the full Goal -> Milestone -> Quest hierarchy from PostgreSQL.
  - Derived Quest & Epic progress bars merge verified `COMPLETED` `QuestExecution` records (`mergeCompletedFromExecutions`) so progress updates accurately (e.g., `0% -> 100%`) after completing linked tasks.

---

## 3. Task Scheduling & Today's Tasks (Phase 3)

- **Backend Contracts:** `GET/POST /api/v1/quests/:questId/schedules`, `PATCH/DELETE /api/v1/schedules/:scheduleId`, `GET /api/v1/today`.
- **Frontend Wiring:**
  - Added `useTaskSchedulesQuery(questId)` and `useScheduleMutations(questId)` in `front-end/src/hooks/useWorkData.ts`.
  - Added compact **Lịch thực hiện (Schedule)** section in `TaskDetailPage.tsx` supporting `ONE_TIME` and `RECURRING` (`DAILY`, `WEEKLY`) schedules with browser IANA timezone preserved and deactivation (`DELETE /api/v1/schedules/:id`).
  - **Bug Found & Fixed during Live E2E:** Passing `?isActive=true` as a query string caused Prisma to receive string `'true'` instead of boolean in `schedulesRepository`. Resolved cleanly on Frontend by calling `schedulesApi.listByQuest(questId)` and filtering active schedules (`s.isActive`).
  - Deadline (`Quest.dueAt`) remains strictly separated from execution schedule (`QuestSchedule.startAt` / `recurrenceRule`).

---

## 4. Multi-Account Isolation & State Hygiene (Phase 6)

- All TanStack Query keys in `useWorkData.ts` and `useDashboardData.ts` are now scoped by `userKey` (`useAuthStore(s => s.user?.id ?? ...)`).
- Combined with `httpClient.ts`'s `sessionGeneration` stale-response guard (INT-02A.1), switching accounts (`User A -> Logout -> User B -> Re-login User A`) guarantees zero cross-user data leakage in UI or cache.
- Backend enforces `403` on cross-user read, patch, delete, schedule, and execution attempts.
