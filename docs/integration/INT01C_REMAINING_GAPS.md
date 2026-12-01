# INT-01C — Remaining Gaps (Task / Habit / Quest)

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

| ID | Priority | Gap | Type | Evidence | Owner |
|---|---|---|---|---|---|
| G-01 | P0 | No media/proof upload API → tasks with `proofRequirement: REQUIRED` can never be completed | Backend missing | test 2 (400 `PROOF_REQUIRED`); `QuestProof` needs `mediaId` | TV1 (Media slice — **stopped before Media Upload per brief**) |
| G-02 | P1 | Back-dated habit check-ins earn XP/Coin for any past day in the schedule window | Backend business rule | test 4 (XP 30 → 40) | TV1 — reject `scheduledAt` before today in the schedule timezone (or award 0) |
| G-03 | P1 | Habit vs recurring Task not distinguishable (no discriminator); recurring tasks appear in Habits | Contract / schema | `HabitsPage` lists all RECURRING schedules | TV1 + TV4 (needs a schema decision — no migration in INT-01C) |
| G-04 | P2 | No reopen for completed tasks | Backend missing | test 2 | TV1 / PO decision |
| G-05 | P2 | No pagination on `GET /quests`, `GET /goals`, `GET /executions` | Backend missing | validation schemas | TV1 |
| G-06 | P2 | Habit creation is two calls (quest, then schedule); a failure leaves an orphan task | FE/BE atomicity | `HabitsPage.handleCreateHabit` | TV4 (FE compensating delete) or TV1 (single endpoint) |
| G-07 | P3 | Habit timezone uses the browser zone, not `UserSettings.timezone` | FE | `handleCreateHabit` | TV4 |
| G-08 | P2 | `DELETE /goals/:id` is handled by the milestone router (404 `MILESTONE_NOT_FOUND`); milestones/schedules/focus routers are double-mounted | Backend routing | test 5 probe | TV1 |
| G-09 | P3 | No server-side quest progress aggregate | Backend missing | — | TV1 |
| G-10 | P1 | Shared Quest Project has no API (`SHARED_PROJECT`); UI stays in preview | Backend missing | `SharedQuestProjectPanel` | TV1 + TV3 |
| G-11 | P1 | `GET /schedules` (habit/calendar batch) exists only in this uncommitted workspace, not on `origin/develop` | Integration | route diff | TV1 / TV4 (port with integration branch) |
| G-12 | P3 | Profile "Thành tích Streak & Quest" shows static sample rows when signed in | FE (live data binding) | `ProfileBoundaryPage` | TV4 |
| G-13 | P3 | Milestone create returns 200 (others 201) | Contract consistency | test 5 | TV1 |
| G-14 | P2 | Live spec `notifications.live.spec.ts` still targets pre-baseline selectors | Test debt (Notifications slice) | live run | TV4 |
| G-15 | P3 | Mocked `dashboard.spec.ts` "header level badge" expects the badge when signed out | Test debt (pre-existing) | mocked run | TV4 |
| G-16 | Env | Prisma migrate status/diff and Docker/PG18 runs not executed in this checkpoint | Verification debt | sandbox limits | TV4 on the Docker stack |

**Stop condition respected:** no Media Upload, no Messenger work, no schema migration, no Docker changes, no commit/push/merge/reset/clean.
