# INT-01A.1b — Quest Integrity Repair & Pre-Docker Readiness Audit

**Date:** 2026-11-26  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`)  
**Protected Repo:** `D:\Development\LifeQuest_Repo` (`fix/FE — c350227`)  
**Overall Verdict:** **PASS WITH CONDITIONS**  
**Docker Readiness Verdict:** **READY WITH CONDITIONS** *(Docker container build/run has NOT been tested yet; Docker Desktop daemon is currently stopped; minor hygiene items documented below).*

---

## 1. Executive Summary

- Repaired the `POST /api/v1/quests` (and `PATCH /api/v1/quests/:questId`) HTTP 500 bug caused by `questsService.js` invoking non-existent `milestonesRepository.findMilestoneById` instead of the existing `milestonesRepository.findMilestonesById`, and added soft-deleted milestone rejection (`milestone.deletedAt !== null`).
- Added a reproducible zero-dependency integration regression suite (`backend/tests/integration/questMilestoneAndAuth.test.mjs`) using Node's built-in `node:test`, verifying **all positive & negative Quest–Milestone cases, Auth regression, isolated Admin authorization, CORS, and Healthcheck (`200` DB-up / `503` DB-down)** against the real production build (`node ./build/src/server.js`) and disposable PostgreSQL `18.6`.
- Completed the read-only **Goal / Milestone / Quest vs Frontend (Quest / Epic / Task)** domain mapping audit and **Pre-Docker Readiness Audit** (including the 12 legacy tracked `backend/build/` artifacts, `dotenv` transitive dependency, and Node 24 Alpine vs Debian Slim trade-offs).
- Re-ran all Backend and Frontend quality gates: **100% PASS** (`0` changes to `front-end/` or `mascot/`, `32/32` Fox V2 Gate I SHA-256 verified).

---

## 2. Initial & Final Git / Worktree State

| Metric | Initial State (Start of INT-01A.1b) | Final State (End of INT-01A.1b) |
| --- | --- | --- |
| Integration Worktree | `D:\Development\LifeQuest_Integration` | `D:\Development\LifeQuest_Integration` |
| Current Branch & HEAD | `integration/full-stack-sync` @ `c350227` | `integration/full-stack-sync` @ `c350227` |
| `MERGE_HEAD` | `c85d8a4b417faab7f7f59270e771a23a214e76d1` (uncommitted merge preserved) | `c85d8a4b417faab7f7f59270e771a23a214e76d1` (preserved) |
| Staged Files | 84 (merged `origin/develop` backend) | 84 (unchanged) |
| Unstaged Modified Files | 9 | 11 (+`questsService.js`, +`milestonesRepository.js`) |
| Untracked Files | 5 (`cors.js`, 4 docs) | 7 (+`questMilestoneAndAuth.test.mjs`, +this report) |
| `front-end/` & `mascot/` diff | **0 files** | **0 files** |
| Original Repo (`D:\Development\LifeQuest_Repo`) | `fix/FE @ c350227` (untouched) | `fix/FE @ c350227` (untouched) |

---

## 3. Root Cause & Exact Repair

- **Root cause:** `backend/src/modules/milestones/milestonesRepository.js` defined and exported `findMilestonesById(milestoneId)` (plural), while `backend/src/modules/quests/questsService.js` called `milestonesRepository.findMilestoneById(...)` at lines 44 (`createQuest`) and 150 (`updateQuest`), throwing `TypeError: milestonesRepository.findMilestoneById is not a function` -> HTTP `500`.
- **Secondary gap:** `questsService.js` checked `if (!milestone)` without checking `milestone.deletedAt !== null`, unlike `milestonesService.js:70`.
- **Exact repair (no schema or migration changes):**
  1. Updated `questsService.js` (`createQuest` and `updateQuest`) to call `milestonesRepository.findMilestonesById(...)` and reject soft-deleted milestones (`if (!milestone || milestone.deletedAt !== null)` -> `404 MILESTONE_NOT_FOUND`).
  2. Added a backwards-compatible alias `findMilestoneById: findMilestonesById` in `milestonesRepository.js` exports (reusing the exact same function, zero duplicate queries).

---

## 4. Modified & Added Files in INT-01A.1b

| File | Action | Reason |
| --- | --- | --- |
| `backend/src/modules/quests/questsService.js` | Modified | Use `milestonesRepository.findMilestonesById` and reject soft-deleted milestones in `createQuest` & `updateQuest`. |
| `backend/src/modules/milestones/milestonesRepository.js` | Modified | Export `findMilestoneById: findMilestonesById` alias for repository contract consistency. |
| `backend/tests/integration/questMilestoneAndAuth.test.mjs` | Added | Reproducible `node:test` integration suite covering Health/CORS, Auth, Quest–Milestone positive & negative/ownership flows. |
| `docs/integration/INT01A1B_QUEST_INTEGRITY_AND_DOCKER_READINESS.md` | Added | This checkpoint deliverable. |

---

## 5. API Test Results (Expected vs Actual HTTP Status)

Executed against `BUILD_MODE=production node ./build/src/server.js` (port `3005`) + disposable PostgreSQL `18.6` (`lifequest_fresh`).

### 5.1 Healthcheck & CORS
| Scenario | Endpoint | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| Healthcheck (PG Up) | `GET /api/v1/health` | `200` | `200` (`database: "connected"`, no secrets) | **PASS** |
| Healthcheck (PG Down) | `GET /api/v1/health` | `503` | `503 SERVICE_UNAVAILABLE` (no secrets) | **PASS** |
| CORS Allowed Origin | `OPTIONS /api/v1/health` (`http://localhost:5173`) | `204` | `204` + exact ACAO | **PASS** |
| CORS Disallowed Origin | `OPTIONS /api/v1/health` (`https://evil.example`) | `403` | `403` + no ACAO | **PASS** |

### 5.2 Quest–Milestone Positive Cases
| Scenario | Endpoint | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| User A creates Goal | `POST /api/v1/goals` | `201` | `201` | **PASS** |
| User A creates Milestone under Goal | `POST /api/v1/goals/:id/milestones` | `200` | `200` | **PASS** |
| User A creates Quest linked to Milestone | `POST /api/v1/quests` | `201` | `201` (`goalId` & `milestoneId` persisted) | **PASS** |
| Read linked Quest by ID | `GET /api/v1/quests/:id` | `200` | `200` | **PASS** |
| Filter Quests by `milestoneId` | `GET /api/v1/quests?milestoneId=...` | `200` | `200` (1 matching Quest) | **PASS** |
| Standalone Quest creation | `POST /api/v1/quests` | `201` | `201` (`goalId: null`, `milestoneId: null`) | **PASS** |
| Schedule linked Quest for today | `POST /api/v1/quests/:id/schedules` | `201` | `201` | **PASS** |
| Linked Quest appears in Today | `GET /api/v1/today` | `200` | `200` (`totalTasks >= 1`) | **PASS** |
| Execution create -> start -> complete | `POST /executions`, `/start`, `/complete` | `201`/`200`/`200` | `201`/`200`/`200` (`COMPLETED`) | **PASS** |

### 5.3 Quest–Milestone Negative & Ownership Cases
| Scenario | Endpoint | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| Invalid Milestone ID format | `POST /api/v1/quests` (`milestoneId: "not-a-uuid"`) | `400` | `400 VALIDATION_ERROR` | **PASS** |
| Nonexistent Milestone UUID | `POST /api/v1/quests` | `404` | `404 MILESTONE_NOT_FOUND` | **PASS** |
| User A -> User B's Goal + Milestone | `POST /api/v1/quests` | `403` | `403 GOAL_ACCESS_DENIED` | **PASS** |
| User A -> User A's Goal + User B's Milestone | `POST /api/v1/quests` | `400` | `400 MILESTONE_GOAL_MISMATCH` | **PASS** |
| Milestone without Goal | `POST /api/v1/quests` | `400` | `400 MILESTONE_REQUIRES_GOAL` | **PASS** |
| Unauthenticated Quest creation | `POST /api/v1/quests` | `401` | `401 AUTHENTICATION_REQUIRED` | **PASS** |
| User B modifies User A's Quest | `PATCH /api/v1/quests/:id` | `403` | `403 QUEST_ACCESS_DENIED` | **PASS** |
| Invalid payload (short title + unknown field) | `POST /api/v1/quests` | `400` | `400 VALIDATION_ERROR` | **PASS** |
| Soft-deleted Milestone rejected | `POST /api/v1/quests` | `404` | `404 MILESTONE_NOT_FOUND` | **PASS** |

### 5.4 Auth & Authorization Regression (including Isolated Admin Fixture)
- Register A & B (`201`), duplicate email (`409 EMAIL_ALREADY_EXISTS`), invalid credentials (`401 INVALID_CREDENTIALS`), login (`200`), missing/invalid/expired tokens (`401`), valid `/users/me` (`200`), refresh (`200`), logout (`200`), refresh after logout (`401 SESSION_INVALID`), standard USER denied `/admin/users` (`403 FORBIDDEN`), **isolated Admin fixture** (User B promoted to `ADMIN` directly in disposable DB only) granted `/admin/users` (`200`, `USER_COUNT: 2`): **ALL PASS**.

---

## 6. PostgreSQL Persistence Verification

Direct `psql` audit on `lifequest_fresh` immediately after running all positive and negative test cases:
- `"Quest"` table contained **exactly 2 rows** (both owned by `int01a1b_user_a`):
  1. `Linked Quest Under Milestone A` (`goalId === milestone.goalId`, valid FK to `Goal` and `Milestone`).
  2. `Standalone Quest A` (`goalId IS NULL`, `milestoneId IS NULL`).
- **0 orphan or unauthorized records** were created by any of the 9 rejected requests.
- Summary counts verified: `users=2`, `sessions=3`, `revoked=1`, `goals=2`, `active_ms=2`, `deleted_ms=1`, `quests=2`, `schedules=1`, `completed_execs=1`.

---

## 7. Ownership & Authorization Verification

- Current Backend convention uses **explicit `403` (`GOAL_ACCESS_DENIED` / `QUEST_ACCESS_DENIED`)** when a resource exists and belongs to another user, and `404` when nonexistent or soft-deleted.
- Cross-user Milestone linking is blocked on all paths:
  - Cross-user `goalId` + `milestoneId` -> `403 GOAL_ACCESS_DENIED`
  - Own `goalId` + cross-user `milestoneId` -> `400 MILESTONE_GOAL_MISMATCH`
  - Cross-user `milestoneId` without `goalId` -> `400 MILESTONE_REQUIRES_GOAL`
- Admin routes use `authenticate` + `authorizeAdmin` (verifying `User.role === 'ADMIN'` against PostgreSQL). No default admin credentials were added.

---

## 8. Backend ↔ Frontend Domain Mapping Audit (READ-ONLY)

| Layer | Backend (`schema.prisma` & `/api/v1`) | Frontend (`front-end/src`) | Alignment & Flagged Mismatches |
| --- | --- | --- | --- |
| **Top Level** | `Goal` (`userId`, `startDate`, `dueDate`, `status`) — `/goals` | Called **"Quest lớn / Epic / Hành trình"** (`QuestsPage.tsx` calls `goalsApi.ts`) | **Terminology inversion** (code works via `goalsApi.ts`, but docs/tickets can confuse BE `Quest` vs FE `Quest`). |
| **Mid Level** | `Milestone` (`goalId`, unique `[goalId, position]`, soft-delete `deletedAt`) — `/goals/:goalId/milestones`, `/milestones/:id` | Called **"Chặng / Milestone"** (`milestonesApi.ts`) | Aligned. |
| **Action Level** | `Quest` (`userId`, optional `goalId`, optional `milestoneId` requiring `goalId`, `type`, `isPinned`) — `/quests` | Called **"Task / Nhiệm vụ"** (`TasksPage.tsx` calls `questsApi.ts`) | **Terminology inversion** (BE `Quest` = FE `Task`). |
| **Scheduling & Execution** | `QuestSchedule` (`/quests/:id/schedules`), `QuestExecution` (`/executions`), `/today` | Calendar uses `schedulesApi.ts` + `todayApi.ts`; FE has **not** yet wired `/executions` or `/focus-sessions` | Partial FE wiring (`executions` ready on BE, pending FE hookup). |
| **Habits** | No `Habit` table (modeled via recurring `Quest` + `QuestSchedule` + `Streak`) | Dedicated `/work/habits` (`HabitsPage.tsx`, currently mock/prototype) | **Flag for approval:** Decide whether FE Habits maps to recurring `Quest` + `Streak` or needs a dedicated BE contract. |
| **Collaborative Quests** | `Goal` is strictly single-owner (`goal.userId === userId`); multi-user lives in `Duo` & `Challenge` | `QuestsPage` has collaborative preview fixtures (`findCollaborativePreviewById`) | **Flag for approval:** Collaborative FE UI should map to `Duo`/`Challenge` APIs rather than `Goal`. |
| **Minor Schema Typo** | `Goal.use User @relation(...)` (`schema.prisma:226`) | N/A | Cosmetic relation field name typo (`use` vs `user`); do not rename without BE team coordination. |

---

## 9. Legacy `backend/build/` Artifact Findings

- **12 legacy tracked files** exist in `backend/build/src/` (early `users`-only Babel output: `app.js`, `server.js`, `database.js`, `databaseTest.js`, `users*.js`, etc.).
- **Are they generated artifacts?** **Yes**, 100% stale Babel output.
- **Does current build depend on them?** **No** — zero `src/` files import from `build/`, and `npm run build` starts with `npm run clean` (`rimraf build`), wiping `build/` cleanly every time.
- **Action taken:** Left untouched per policy ("Do not delete or untrack generated files without approval"). Recommend adding `build/` to `backend/.gitignore` and untracking those 12 legacy files in INT-01A.2 upon approval.

---

## 10. Pre-Docker Readiness & Runtime Recommendations

- **Docker Readiness Status:** **READY WITH CONDITIONS** (not yet tested in a real container because Docker Desktop daemon is stopped and Docker files are deferred to INT-01A.2).
- **Base image recommendation (`node:24-slim` vs `node:24-alpine`):**
  - **Recommend `node:24-slim` (Debian glibc)** over `node:24-alpine` (musl):
    - `bcrypt@6.0.0` ships glibc-linked `linux-x64` / `linux-arm64` N-API prebuilds; Alpine musl risks falling back to C++ compilation (`python3`, `make`, `g++`).
    - Prisma 7 engines and OpenSSL 3 run natively on Debian slim without musl/libssl compatibility caveats.
    - Node 24 satisfies `engines.node >= 22.18.0` for pure `node ./build/src/server.js` execution of Prisma 7's `.ts` client **without `tsx`**.
- **Runtime dependency audit:**
  - `prisma` (`7.10.1`) is in `dependencies`, so `npm run prisma:migrate:deploy` works in production containers without `devDependencies`.
  - **Condition to fix in INT-01A.2:** `dotenv` is imported directly in `src/config/database.js` and `prisma7.config.ts` (`import 'dotenv/config'`) but is **not listed directly in `backend/package.json` `dependencies`** (currently relies on `prisma`'s transitive `dotenv`). Should be added explicitly to `dependencies` for deterministic container installs.
- **Environment variables verified:** `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (required in production — server throws if missing), `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `CORS_ORIGINS`, `BUILD_MODE` / `NODE_ENV`, `PORT`.
- **Healthcheck verified:** `GET /api/v1/health` returns `200` when PostgreSQL is reachable and `503` when unreachable, with zero secret leakage.

---

## 11. Full Regression Test Results

| Suite | Command | Result |
| --- | --- | --- |
| Backend Lint | `npm run lint` | **PASS** (`0` errors, `0` warnings) |
| Backend Build | `npm run build` | **PASS** (126 `.js` files + Prisma Client) |
| Prisma Validate / Deploy / Diff | `prisma validate`, `migrate deploy`, `migrate diff --exit-code` | **PASS** (11/11 migrations, exit `0`) |
| Backend Integration Suite | `node --test tests/integration/questMilestoneAndAuth.test.mjs` | **PASS** (`4/4` suites, `0` failures) |
| Frontend Typecheck | `npm run typecheck` | **PASS** |
| Frontend Lint | `npm run lint` | **PASS** (`0` errors, `0` warnings) |
| Frontend Build + Fox Gate I | `npm run build` | **PASS** (`32/32` Gate I SHA-256 checksums) |
| Frontend Unit / Integration | `npm run test` (Vitest) | **PASS** (`22` files, `106/106` tests) |
| Frontend E2E | `npm run test:e2e` (Playwright) | **PASS** (`33/33` tests in `13.8s`) |

---

## 12. Remaining Issues by Priority

| Priority | Issue | Status / Next Step |
| --- | --- | --- |
| **P2** | `dotenv` is imported directly (`database.js`, `prisma7.config.ts`) without being listed directly in `backend/package.json` `dependencies`. | Add `dotenv` to `dependencies` in INT-01A.2 before Dockerizing. |
| **P2** | 12 stale legacy files tracked under `backend/build/` (`build/` missing from `backend/.gitignore`). | Untrack & add `build/` to `.gitignore` once approved. |
| **P2** | Docker Desktop daemon is stopped on host; container build/run not yet verified. | Start Docker Desktop before INT-01A.2 container validation. |
| **P3** | Domain terminology mismatch (BE `Goal`/`Quest` vs FE `Quest`/`Task`, Habits & Collaborative mapping). | Requires Project Owner / BE-FE alignment decision. |
| **P3** | `POST /auth/forgot-password` & `/reset-password` remain `TODO` stubs. | Out of scope for INT-01A.1b. |

---

## 13. Local-Only Compliance Confirmation

- **No `git commit` executed.**
- **No `git push` or remote branch changes.**
- **No Pull Requests created or merged.**
- **No Docker files created yet.**
- **No changes to `D:\Development\LifeQuest_Repo`, `fix/FE`, `main`, `develop`, `front-end/`, or `mascot/`.**
- **No shared or production databases touched.**
