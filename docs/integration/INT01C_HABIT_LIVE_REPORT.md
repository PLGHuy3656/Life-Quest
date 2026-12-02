# INT-01C — Habit Live Report

**Checkpoint:** `INT-01C` — Task, Habit & Quest Live Backend Regression (after UI Baseline v1.0 sync)
**Workspace:** `D:\Development\LifeQuest_Integration` · branch `integration/full-stack-sync` · HEAD `73f947e` (tree = `origin/develop e1df29b`) + uncommitted integration work · stash `stash@{0}` (`int01a-pre-sync-wip-int02e`) left untouched
**Reference repo:** `D:\Development\LifeQuest_Repo` — read-only, not modified
**Date:** 2026-11-29

### Execution environment (read this first)
- The Windows Docker stack (`lifequest-int01a2`) is not reachable from Claude's tools. All live runs used an **isolated copy of the workspace** (snapshot 14:31Z) in Claude's Linux sandbox:
  - PostgreSQL **16.15** (Docker uses 18); disposable databases only.
  - All **13 migrations** applied in order with `psql` from the migration files: 13/13 OK, 38 tables. `prisma migrate deploy`/`status`/`diff` could **not** run: the Prisma schema-engine download is blocked by the sandbox network. **Migration bookkeeping and schema drift were not verified by Prisma.**
  - Backend `node src/server.js` (`BUILD_MODE=dev`, committed generated Prisma client) on ports 3000/3005.
  - Frontend: Vite dev server through the existing `playwright.live.config.ts` settings. A sandbox-only copy of the config adds `channel: 'chrome'`, because the Playwright browser download is blocked. **No API interception or mocking in live runs.**
  - Two backend suites shell out to `docker compose exec`. A sandbox-only `docker` shim mapped `exec postgres` → local `psql` and `exec backend` → local `node`.
- Source edits were made in the sandbox, verified, then written back to the workspace with CRLF preserved and an mtime guard. No other workspace file was touched.

## 1. Contract used
There is **no Habit model**. A Habit is a `Quest` (`type: SIMPLE`, `priority: 3` → 10 XP / 5 Coin) plus a `QuestSchedule` with `scheduleType: RECURRING` and `recurrenceRule {frequency DAILY|WEEKLY, interval, daysOfWeek?, timeOfDay?}`. A check-in is a `QuestExecution`. The streak comes from `GET /streaks`. `HabitsPage` lists schedules with `GET /schedules?scheduleType=RECURRING`. That endpoint exists only in the integration workspace; `origin/develop` does not have it.

**Personal streak vs Habit Duel:** in live mode `HabitsPage` shows only the personal streak from `/streaks`. `HabitDuelStreakSheet` (demo store) is rendered **only in signed-out preview mode**. The two are not mixed.

## 2. Verification matrix
| Area | Result | Evidence |
|---|---|---|
| Habit create / edit / deactivate / delete | PASS (create + edit + deactivate via UI; delete via API) | habit-calendar-streak.live A&B; regression test 3 |
| Daily schedule | PASS | test 3 |
| Check-in (+10 XP / +5 Coin, streak 1, no F5) | PASS | habit-calendar-streak.live A&B |
| Duplicate same-day prevention | PASS — 409 `EXECUTION_OCCURRENCE_ALREADY_COMPLETED`, keyed on the schedule timezone | test 3 |
| Timezone boundary (Asia/Ho_Chi_Minh) | PASS — 23:30 local yesterday is a distinct occurrence from today | test 3 |
| Historical records | PASS — `GET /executions?questId&startDate` | test 3 |
| Current streak | PASS (live rail and habit summary) | habit-calendar-streak.live; test 3 |
| Missed-day behaviour | Partly verified: the streak reset is done by the daily cron `streakJobs` (covered by `notificationsAndJobs` / `habitCalendarStreak` backend suites, which PASS). It was not observed end-to-end across a real midnight | backend suites |
| **Back-dated check-ins** | **BACKEND GAP (P1)** — a check-in with any past `scheduledAt` inside the schedule window can be created, started and completed for full XP (observed 30 → 40 XP). It does not count toward the streak, but it lets users farm XP | test 4 probe → G-02 |
| Inactive schedule | PASS — 400 `SCHEDULE_INACTIVE` | test 3 |
| Account isolation | PASS — other account cannot list, patch or check in; streak untouched | test 3; habit-calendar-streak.live D-F |

## 3. Defect found and repaired
**Stuck habit after a failed check-in (CONFIRMED, FIXED).** `HabitsPage.handleCompleteToday` creates an execution with `startImmediately: true` and then completes it. If completion fails (for example a recurring task with `proofRequirement: REQUIRED` shown as a habit, or any transient error), the execution stayed `IN_PROGRESS`. Every later check-in then returned **409 "An execution for this quest is already in progress"**.
- Fix (`front-end/src/features/work/HabitsPage.tsx`): on failure, abandon the execution created in that attempt (`POST /executions/:id/abandon`). No UI change.
- Proof: new `e2e-live/task-habit-quest.live.spec.ts` › "Habit check-in that fails server-side leaves no stuck IN_PROGRESS execution". It **FAILS on the pre-fix code** (received "An execution for this quest is already in progress") and **PASSES after the fix**: 0 `IN_PROGRESS` executions, 0 XP.

## 4. Remaining Habit gaps
G-02 back-dating, G-03 Habit vs recurring Task (recurring tasks appear in the Habits list), G-06 non-atomic habit creation (quest created, schedule creation may fail → orphan task), G-07 browser timezone is used instead of `UserSettings.timezone`, G-11 `GET /schedules` exists only in the local integration workspace.
