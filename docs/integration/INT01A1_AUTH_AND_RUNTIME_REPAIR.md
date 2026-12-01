# INT-01A.1 — Backend Auth & Runtime Repair Report

**Date:** 2026-11-26  
**Worktree:** `D:\Development\LifeQuest_Integration`  
**Branch:** `integration/full-stack-sync` (uncommitted per Mandatory Local-Only Policy — NO commit, NO push, NO PR)  
**Original Repo Protected:** `D:\Development\LifeQuest_Repo` (`fix/FE` at `c350227`) — 100% untouched.  
**Acceptance Status:** **PASSED (6/6 criteria met)**

---

## 1. Root Causes

1. **Authentication `500 INTERNAL_SERVER_ERROR` (`backend/src/modules/auth/authRepository.js`):**
   - `tx.userProfile.create` wrote non-existent `avatarUrl: null` (`UserProfile` has `displayName`, `bio`, `title`).
   - `tx.userSettings.create` wrote non-existent `theme: 'light'` and `emailNotifications: true` (`UserSettings` has `timezone`, `language`, `privacyMode`, `notificationEnabled`).
   - `tx.userGamification.create` wrote non-existent `currentXp: 0` (`UserGamification` has `totalXp`, `level`, `coinBalance`).
   - `prisma.session.create` (and `authService.login`) wrote non-existent `deviceId` (`Session` has `id`, `userId`, `refreshTokenHash`, `ipAddress`, `userAgent`, `expiresAt`, `revokedAt`, `createdAt`).
   - Verified `usersRepository.js`, `authenticate.js`, and `authorizeAdmin.js`: all already matched `schema.prisma` (`authorizeAdmin.js` queries `User.role` directly from PostgreSQL when not present in JWT).
2. **Production Runtime `ERR_MODULE_NOT_FOUND` (`node ./build/src/server.js`):**
   - `backend/src/config/database.js` is the sole importer of Prisma 7's generated TypeScript client (`../generated/prisma/client.ts`).
   - `babel ./src -d ./build/src` only compiled `.js` files and omitted `src/generated/prisma/*.ts` from `build/`.
   - Node.js `>=22.18.0` (verified on `v24.21.0`) natively supports TypeScript type-stripping on Prisma 7's erasable `.ts` client. Adding `--copy-files` to `build-babel` and chaining `prisma:generate` into `npm run build` allows pure `node ./build/src/server.js` startup with **zero `tsx` dependency in production**.
3. **Missing Healthcheck & CORS:**
   - Added lightweight `GET /api/v1/health` (verifies Express + `SELECT 1` DB connectivity, exposes no secrets).
   - Added explicit allowlist CORS middleware (`backend/src/common/middleware/cors.js`) rejecting wildcards (`*`) and disallowed origins (`403` on preflight) while preserving Vite proxy compatibility.

---

## 2. Files Changed in `INT-01A.1` (Local Only — Uncommitted)

| File | Change Summary |
| --- | --- |
| `backend/src/modules/auth/authRepository.js` | Mapped `createUserWithRelations` and `createSession` strictly to verified `schema.prisma` columns (removed `avatarUrl`, `theme`, `emailNotifications`, `currentXp`, `deviceId`). |
| `backend/src/modules/auth/authService.js` | Removed `deviceId` from `createSession` payload in `login`. |
| `backend/package.json` | Added `engines.node >= 22.18.0`, `prisma:generate`, `prisma:migrate:deploy`, `start`, updated `build-babel` with `--copy-files`, chained `prisma:generate` in `build`, updated `dev` to `nodemon ./src/server.js`. |
| `backend/src/common/middleware/cors.js` | New explicit origin-allowlist CORS middleware (no `*`, no unrestricted credentialed CORS, Vite proxy safe). |
| `backend/src/app.js` | Registered `corsMiddleware` before `express.json()`. |
| `backend/src/routes/index.js` | Added `GET /api/v1/health` with lightweight DB ping (`SELECT 1`). |
| `backend/.env.example` | Added `CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"`. |
| `docs/integration/INT01A1_AUTH_AND_RUNTIME_REPAIR.md` | This report. |

*(Plus the previously preserved INT-01A merge from `origin/develop`, 2 ESLint fixes in `adminService.js`/`executionsService.js`, and the reconciled delta migration `20261126093728_init_all_remaining_modules/migration.sql`.)*

---

## 3. Auth, Health & CORS Integration Test Matrix (`18/18 PASS`)

Executed against live production build (`BUILD_MODE=production node ./build/src/server.js` on port `3005`) backed by disposable PostgreSQL `18.6` (`lifequest_fresh`).

| Test Case | Endpoint | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| Healthcheck (App + DB) | `GET /api/v1/health` | `200` | `200` (`database: "connected"`) | **PASS** |
| CORS Allowed Preflight | `OPTIONS /api/v1/health` (`Origin: http://localhost:5173`) | `204` + ACAO | `204` + exact ACAO | **PASS** |
| CORS Disallowed Preflight | `OPTIONS /api/v1/health` (`Origin: https://evil.example`) | `403` + no ACAO | `403` + no ACAO | **PASS** |
| Register User A | `POST /api/v1/auth/register` | `201` | `201` | **PASS** |
| Register User B | `POST /api/v1/auth/register` | `201` | `201` | **PASS** |
| Duplicate Email | `POST /api/v1/auth/register` | `409` | `409 EMAIL_ALREADY_EXISTS` | **PASS** |
| Invalid Credentials | `POST /api/v1/auth/login` | `401` | `401 INVALID_CREDENTIALS` | **PASS** |
| Login User A | `POST /api/v1/auth/login` | `200` | `200` (`accessToken` + `refreshToken`) | **PASS** |
| Login User B | `POST /api/v1/auth/login` | `200` | `200` (`accessToken` + `refreshToken`) | **PASS** |
| Protected Route (No Token) | `GET /api/v1/users/me` | `401` | `401 AUTHENTICATION_REQUIRED` | **PASS** |
| Protected Route (Invalid Token) | `GET /api/v1/users/me` | `401` | `401 INVALID_TOKEN` | **PASS** |
| Protected Route (Expired Token) | `GET /api/v1/users/me` | `401` | `401 TOKEN_EXPIRED` | **PASS** |
| Protected Route (Valid Token) | `GET /api/v1/users/me` | `200` | `200` (user + profile) | **PASS** |
| Refresh Access Token | `POST /api/v1/auth/refresh` | `200` | `200` (new `accessToken`) | **PASS** |
| Second Login (Logout Setup) | `POST /api/v1/auth/login` | `200` | `200` | **PASS** |
| Logout Revokes Session | `POST /api/v1/auth/logout` | `200` | `200` | **PASS** |
| Refresh After Logout | `POST /api/v1/auth/refresh` | `401` | `401 SESSION_INVALID` | **PASS** |
| Admin Guard (Standard `USER`) | `GET /api/v1/admin/users` | `403` | `403 FORBIDDEN` | **PASS** |

---

## 4. Backend Startup & Build Results

- `npm run lint`: **PASS** (0 errors, 0 warnings).
- `npm run build` (`clean && prisma:generate && babel ./src -d ./build/src --copy-files`): **PASS** (126 `.js` files compiled + `src/generated/prisma/*.ts` copied).
- `BUILD_MODE=production node ./build/src/server.js`: **PASS** (`LifeQuest API is running on port 3005`, zero `tsx` used).

---

## 5. 8-Domain Real API Smoke Test Matrix

| Domain | Tested Endpoints | Result | Notes |
| --- | --- | --- | --- |
| **Users / Profile / Settings** | `PATCH /users/me`, `GET/PATCH /users/me/settings` | **PASS** (`200`) | Profile & timezone/privacy persisted in PostgreSQL. |
| **Goals / Milestones** | `POST/GET /goals`, `POST/GET /goals/:id/milestones` | **PASS** (`201`/`200`) | Persisted in PostgreSQL. |
| **Quests (Standalone + Pin)** | `POST /quests` (no `milestoneId`), `GET /quests`, `POST /quests/:id/pin` | **PASS** (`201`/`200`) | Standalone quest creation, listing, and pinning pass. |
| **Quests (with `milestoneId`)** | `POST /quests` (with `milestoneId`) | **FAIL** (`500`) | Existing backend bug: `milestonesRepository.findMilestoneById is not a function` in `questsService.js`. |
| **Today / Schedules** | `POST/GET /quests/:id/schedules`, `GET /today` | **PASS** (`201`/`200`) | `GET /today` reflected scheduled task (`totalTasks: 1`). |
| **Executions** | `POST/GET /executions`, `POST /executions/:id/start`, `POST /executions/:id/complete` | **PASS** (`201`/`200`) | Full lifecycle `PLANNED -> IN_PROGRESS -> COMPLETED` passed. |
| **Rewards / Inventory / Gamification** | `GET /rewards`, `/inventory`, `/gamification/me`, `/achievements`, `/streaks` | **PASS** (`200`) | All returned valid envelopes (`level: 1`, `nextLevelXp: 100`). |
| **Friends & Pokes** | `POST/GET /friend-requests`, `POST /friend-requests/:id/accept`, `GET /friends`, `POST /pokes` | **PASS** (`201`/`200`) | Full 2-user friendship & poke flow persisted. |
| **Feed / Posts** | `POST /posts`, `GET /feed`, `POST /posts/:id/reactions`, `POST /posts/:id/comments` | **PASS** (`201`/`200`) | User B saw User A's `FRIENDS` post, reacted `LIKE`, and commented. |
| **Notifications & Devices** | `GET /notifications`, `GET /notifications/settings`, `POST /devices` | **PASS** (`201`/`200`) | Web device registered and persisted. |

---

## 6. Database Validation Results

- **Fresh DB (`lifequest_fresh`):** `prisma migrate deploy` applied 11/11 migrations cleanly; `prisma migrate status` -> `Database schema is up to date!`; `prisma migrate diff --exit-code` -> `0` (zero drift).
- **Direct PostgreSQL Persistence Verification (`psql`):** Confirmed real rows written across `User (2)`, `UserProfile (2)`, `UserSettings (2)`, `UserGamification (2)`, `Session (3, revoked_sessions=1)`, `Goal (1)`, `Milestone (1)`, `Friendship (1)`, `SocialPost (1)`, `Device (1)` + standalone `Quest`, `QuestSchedule`, `QuestExecution`.
- **Existing `main` & `develop` DB compatibility:** Migration files were untouched since INT-01A; all 3 compatibility paths remain intact (see `INT01A_MIGRATION_COMPATIBILITY.md`).

---

## 7. Frontend QA Gates (from `D:\Development\LifeQuest_Integration\front-end`)

| Gate | Command | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` | **PASS** |
| Lint | `npm run lint` | **PASS** (0 errors, 0 warnings) |
| Build + Gate I Mascot Checksums | `npm run build` | **PASS** (`32/32` Gate I SHA-256 verified) |
| Unit / Integration Tests | `npm run test` (Vitest) | **PASS** (`22` test files, `106/106` tests) |
| End-to-End Tests | `npm run test:e2e` (Playwright) | **PASS** (`33/33` tests in `12.1s`) |
| Diff Check (`front-end/`, `mascot/`) | `git diff HEAD -- front-end/ mascot/` | **0 files changed** |

---

## 8. Remaining Blockers / Known Issues

1. **`POST /api/v1/quests` with `milestoneId` returns `500`:** `questsService.js` calls `milestonesRepository.findMilestoneById`, which is not exported under that name in `milestonesRepository.js` (pre-existing bug on `main`/`develop`, out of Auth/Runtime scope).
2. **`backend/build/` tracked legacy files:** 12 old files remain tracked in Git while `backend/.gitignore` does not ignore `build/`.
3. **Password Reset Stubs:** `POST /auth/forgot-password` and `/reset-password` remain `TODO` placeholders.
4. **Docker Desktop Daemon:** Currently stopped on host; must be started before running local Docker Compose validation.

---

## 9. Docker Readiness Assessment

**READY FOR LOCAL DOCKER PHASE (INT-01A.2 / Docker Setup):**
- Pure production startup verified: `npm run build && npm run start` (`node ./build/src/server.js`) runs cleanly on Node 24 (`node:24-alpine`).
- Lightweight healthcheck ready: `GET /api/v1/health` verifies both Express and PostgreSQL (`200` / `503`).
- Explicit CORS ready: `CORS_ORIGINS` configurable via environment variable; Vite proxy preserved.
- Safe non-destructive migration command ready: `npm run prisma:migrate:deploy`.
