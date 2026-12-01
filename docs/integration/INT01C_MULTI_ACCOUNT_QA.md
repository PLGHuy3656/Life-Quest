# INT-01C — Multi-Account QA & Test Results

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

## 1. Two-account scenarios
| Scenario | Result |
|---|---|
| A creates Task / Habit / Quest / Chặng; B lists → none of A's items | PASS (API + UI) |
| B opens A's task URL → error state, no title leak | PASS |
| B opens A's quest URL → "Không có quyền truy cập", no title leak | PASS |
| B mutates A's task / goal / milestone / schedule / execution → 403/404 | PASS (backend regression tests 1–5) |
| Rewards / streak of A never credited to B | PASS |
| A → logout → B → logout → A: no session leakage, A's data intact | PASS (task-habit-quest.live 2; productivity.live E) |
| Signed-out requests → 401 | PASS |

## 2. QA gates (sandbox, after INT-01C repairs)
| Gate | Result |
|---|---|
| Frontend `npm run typecheck` | **PASS** (exit 0) |
| Frontend `npm run lint` (max-warnings 0) | **PASS** (exit 0) |
| Frontend build (`tsc -b && vite build`) | **PASS** — 1975 modules; Fox V2 Gate I assets **32/32** sha256 verified against `assets.lock.json`. `npm run build`'s prebuild asset sync needs the git tag `mascot-v2-gate-i` with LFS objects, which is not in the sandbox; the existing synced assets were verified instead |
| Frontend Vitest (full) | **36 files · 166/166 PASS** |
| Playwright mocked (`e2e/`, full) | **46 passed · 1 failed** — `dashboard.spec.ts` › "header level badge". **Pre-existing**: it fails identically on the pre-INT-01C tree, because the badge renders only for signed-in sessions (same condition as `origin/develop`). Not caused by INT-01C |
| Playwright live (`e2e-live/`, full, real API + DB) | **16 passed · 3 failed** — the 3 failures are all in `notifications.live.spec.ts`. They use pre-baseline selectors (`notification-bell-btn`, `notification-unread-badge`); the baseline header uses `header-notifications-bell-btn`. Notifications Center wiring is a later slice (INT-01A Slice 4) and **outside INT-01C** |
| Live in INT-01C scope (auth, productivity, habit-calendar-streak, xp-coin-sync, task-habit-quest) | **13/13 PASS** (before repair: 9/11 — xp-coin-sync A+B and habit-calendar-streak A&B failed on removed baseline selectors) |
| Backend lint | **PASS** |
| Backend integration — 7 existing suites (fresh DB) | **17/17 PASS** (`rewardsAndExecutions` and `notificationsLiveAndReliability` use the docker shim) |
| Backend integration — new `taskHabitQuestRegression.test.mjs` | **5/5 PASS** |

Note: `questMilestoneAndAuth.test.mjs` uses fixed e-mail fixtures and the `JWT_ACCESS_SECRET` from the environment. Re-running it on the same database (409 duplicate register) or without the matching secret fails, even though the API is fine. Run it on a fresh database with the backend's secret.

## 3. New tests added
- `backend/tests/integration/taskHabitQuestRegression.test.mjs` — plain HTTP, two accounts, no Docker dependency: `TEST_API_BASE_URL=http://127.0.0.1:3000/api/v1 node --test tests/integration/taskHabitQuestRegression.test.mjs`
- `front-end/e2e-live/task-habit-quest.live.spec.ts` — habit check-in recovery and foreign deep links / session switching.

## 4. Not executed
Live runs against the Windows Docker stack (PostgreSQL 18) and `prisma migrate status/diff`. Re-run on the Docker stack before sign-off:
- `npm run test:e2e:live`
- `node --test tests/integration/*.test.mjs`
