# INT-02C.1 — Habit Live Integration Report

**Checkpoint:** `INT-02C`  
**Status:** Implemented & Verified (`100%` automated gates green)

---

## 1. Scope & Files Modified

### Backend
- `backend/src/modules/schedules/{schedulesRepository,schedulesService,schedulesController,schedulesValidation,schedulesRoute}.js`
  - Added `GET /api/v1/schedules` with Joi validation (`scheduleType`, `isActive`, `includeArchived`) and explicit boolean coercion (`filters.isActive === true || filters.isActive === 'true'`).
- `backend/src/modules/executions/executionsService.js`
  - Added PostgreSQL transaction-scoped advisory lock `SELECT pg_advisory_xact_lock(hashtext('quest_exec:' || questId))` in both `createExecution` and `completeExecution` to eliminate concurrent duplicate execution & double-reward races.
  - Added `validateScheduleOccurrenceEligibility(schedule, targetDate)`:
    - Inactive schedule -> `400 SCHEDULE_INACTIVE`
    - Date before `startAt`, after `endAt`, or unscheduled weekday (`WEEKLY` with `daysOfWeek`) -> `400 INVALID_OCCURRENCE_DATE`
  - Atomic completion updates `QuestExecution`, `UserGamification`, `XpTransaction`, `CoinTransaction`, and `Streak` in one database transaction.

### Frontend
- `front-end/src/services/api/schedulesApi.ts` — added `schedulesApi.listAll` & `UserQuestSchedule`.
- `front-end/src/hooks/useWorkData.ts` — added account-scoped `useUserSchedulesQuery`, updated schedule & execution mutations to invalidate schedules and streaks.
- `front-end/src/features/work/HabitsPage.tsx` — connected live Habit hub when authenticated (zero mock fallback):
  - List Habits (recurring schedules + linked quests)
  - Create Habit (`POST /quests` with `priority: 3` + `POST /quests/:id/schedules` with `RECURRING`)
  - Edit Habit title/time/recurrence (`PATCH /quests/:id` + `PATCH /schedules/:id`)
  - Activate / Deactivate Habit (`PATCH /schedules/:id { isActive }`)
  - Archive / Delete Habit, Pin/Unpin to PinnedTaskRail
  - Daily Check-in (`POST /executions` + `POST /executions/:id/complete`) with immediate `+10 XP / +5 Coin` & Streak UI sync without F5
  - 7-day execution completion dots & weekly rhythm dock (`DỮ LIỆU THẬT`)
  - Unauthenticated preview mode preserved for existing mocked regression tests.

---

## 2. Functional Requirements Verification

| Requirement | Verification Evidence | Result |
|---|---|---|
| Habit list, create, edit, activate/deactivate, archive/delete | `habit-calendar-streak.live.spec.ts` (Scenario A & B) + `habitCalendarStreak.test.mjs` | PASS |
| Fixed Habit reward (`10 XP / 5 Coin`) via unchanged Reward Policy V1 (`priority: 3`) | Live UI toast + `PlayerStatsRail` (`5` Coin) + `ProfileBoundaryPage` (`10` XP / `5` Coin) + PostgreSQL ledger | PASS |
| Concurrent `POST /executions` race protection | `habitCalendarStreak.test.mjs` (3x parallel requests -> `1x 201`, `2x 409`) | PASS |
| Disabled schedule cannot create execution or grant reward | `habitCalendarStreak.test.mjs` (`400 SCHEDULE_INACTIVE`) + Scenario B UI toggle | PASS |
| Unscheduled weekday / out-of-window date rejected | `habitCalendarStreak.test.mjs` (`400 INVALID_OCCURRENCE_DATE`) | PASS |
| Data survives reload & account isolation | Scenario A reload + Scenario D/E (`User A -> Logout -> User B`, zero leakage) | PASS |

---

## 3. Visual Evidence

- [01-habit-create.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/01-habit-create.png)
- [02-habit-list.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/02-habit-list.png)
- [03-habit-completed-and-stats.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/03-habit-completed-and-stats.png)
- [04-habit-detail.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/04-habit-detail.png)
