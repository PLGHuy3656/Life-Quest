# INT-01C — Task Live Report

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

## 1. Contract used (actual Backend)
Task = Prisma `Quest` (`/api/v1/quests*`), completion = `QuestExecution` (`/api/v1/executions*`), schedule = `QuestSchedule`. Hooks: `useWorkQuestsQuery`, `useWorkQuestByIdQuery`, `useQuestMutations`, `useExecutionMutations` (`front-end/src/hooks/useWorkData.ts`). When `accessToken` is set, every Task query calls the API. The preview store (`previewWorkState`) is only used when signed out.

## 2. Verification matrix
| Area | Result | Evidence |
|---|---|---|
| Create (UI Quick Create + API) | PASS | productivity.live Scenario A; regression test 1 |
| Read / detail deep link | PASS | task-habit-quest.live test 2 (`data-quest-id`) |
| Update (title, description) | PASS | productivity.live A; test 1 |
| Delete / archive / restore | PASS — archive is used instead of hard delete; editing an archived task → 409 `QUEST_CANNOT_UPDATE` | test 1 |
| Pin / unpin (+409 on double pin) | PASS | productivity.live A; test 1 |
| Due dates (`dueAt` round-trip) | PASS | test 1 |
| Scheduling (ONE_TIME / RECURRING) | PASS | productivity.live C/D |
| Complete | PASS — server-authoritative reward (MEDIUM = +20 XP / +10 Coin), duplicate complete → 409 | xp-coin-sync.live A+B; test 2 |
| Reopen | **NOT SUPPORTED BY BACKEND** — a completed non-recurring task cannot be re-executed (409 `QUEST_ALREADY_COMPLETED`); there is no reopen endpoint | test 2 → REMAINING_GAPS G-04 |
| Evidence requirement | PASS (guard) — `proofRequirement: REQUIRED` blocks completion (400 `PROOF_REQUIRED`, 0 XP). **No proof upload API**, so such tasks cannot be completed | test 2; xp-coin-sync C+D → G-01 |
| Current-user ownership | PASS — another account gets 403/404 on GET/PATCH/DELETE/pin/archive/schedules; lists are scoped; signed-out requests → 401 | test 1 |
| Pagination | **NOT SUPPORTED BY BACKEND** — `GET /quests` accepts only status/goalId/milestoneId/search | → G-05 |
| Error handling | PASS — invalid input → 400, missing task → 404 shown in the UI (`ErrorBanner`), invalid UUID → 400 | productivity.live F; test 1 |
| Persistence across reload | PASS | productivity.live A/B |
| No mock fallback when signed in | PASS (Task hooks). Known exception outside Task scope: floating chat bubbles still show Messenger preview items (Messenger is out of scope) | snapshot in task-habit-quest.live error context |

## 3. Repairs in INT-01C affecting Task
- `e2e-live/xp-coin-sync.live.spec.ts`: assertions now follow the frozen baseline. The Level stat moved from the left rail to the header badge (`desktop-header-level-badge`) and the rail now exposes `data-level`. The profile level shield shows only the number. **No UI change.**
- `PlayerStatsRail.tsx`: added a `data-level` attribute (non-visual) so tests and accessibility tooling can read the live level.

## 4. Remaining Task gaps
G-01 proof upload, G-04 reopen, G-05 pagination, G-08 the `DELETE /goals/:id` routing defect (also affects Quest). See `INT01C_REMAINING_GAPS.md`.
