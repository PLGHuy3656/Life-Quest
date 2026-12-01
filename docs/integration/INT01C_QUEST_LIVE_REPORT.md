# INT-01C — Quest Live Report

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
UI "Quest / Hành trình" = Prisma `Goal` (`/goals*`). UI "Chặng" = `Milestone` (`/goals/:goalId/milestones`, `/milestones/:id*`). A linked Task is a `Quest` with `goalId` and `milestoneId`. Hooks: `useWorkGoalsQuery`, `useWorkGoalByIdQuery`, `useGoalMilestonesQuery`, `useGoalMutations`, `useMilestoneMutations`.

## 2. Verification matrix
| Area | Result | Evidence |
|---|---|---|
| Quest create / read / update | PASS; invalid date range → 400 | productivity.live B; regression test 5 |
| Chặng create / reorder / complete (double complete → 400) | PASS. Contract note: milestone create returns **200** while goals/quests return 201 | test 5 |
| Linked Tasks (filter by goal + milestone) | PASS | productivity.live B; test 5 |
| Status transitions | PASS — resume ACTIVE → 400; pause → resume → complete; completing PAUSED → 400; editing COMPLETED → 400; archiving COMPLETED → 400 | test 5 |
| Ownership | PASS — another account gets 403/404 on goal read/update/pause, milestone list/create/update/complete, and creating a task inside the foreign goal | test 5 |
| Quest Detail context, reload | PASS — Chặng visible after reload | task-habit-quest.live test 2 |
| Foreign Quest deep link (UI) | PASS — "Không có quyền truy cập hành trình này"; the foreign title never renders | task-habit-quest.live test 2 |
| Progress | Backend has **no aggregated progress field**; the FE derives it from milestones/tasks | → G-09 |
| Hard delete | Not supported (archive only). `DELETE /goals/:id` is routed to the **milestone** handler → 404 `MILESTONE_NOT_FOUND` (routing defect, harmless but wrong) | test 5 probe → G-08 |
| Shared Quest Project | **Preview boundary kept** — `SharedQuestProjectPanel` and `findCollaborativePreviewById` only resolve preview IDs; no Backend support was invented | code review → G-10 |

## 3. Repair affecting Quest progress display
`ProfileBoundaryPage.tsx` showed **"QUEST VỀ ĐÍCH = 0" for every signed-in user** (hard-coded `0`). It now counts the signed-in user's `COMPLETED` goals from `GET /goals` (`useWorkGoalsQuery`). The mock profile still uses mock stats. Non-visual `data-testid`s were also added (`profile-stat-xp`, `profile-stat-coins`, `profile-stat-level`) so live specs can check server values. **No layout change.**

## 4. Not repaired (outside a no-UI-change slice)
The profile Overview "Thành tích Streak & Quest" list still shows static sample rows ("Chạy 10km đầu tiên", "Đạt IELTS 6.5") even for signed-in users → G-12.
