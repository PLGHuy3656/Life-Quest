# INT-01B.0 — Notifications & Jobs Branch Audit and Safe Integration Plan

**Date:** 2026-11-26  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`)  
**Protected Repo:** `D:\Development\LifeQuest_Repo` (`fix/FE @ c350227`)  
**Verdict:** **READY WITH CONDITIONS** *(Selective porting only — DO NOT blind-merge `origin/feature/notifications-and-jobs` due to direct `Notification` migration collision, duplicate `notifications` module missing `/devices`, duplicate Auth fix, and UTC vs `Asia/Ho_Chi_Minh` day-boundary bug in cron jobs).*

---

## 1. Executive Summary

- `origin/feature/notifications-and-jobs` (`aeb1dae`) adds **5 commits** (29 changed files) implementing an in-memory `EventEmitter` EventBus, 14 domain event types, notification listeners, and 4 `node-cron` scheduled jobs (`streakJobs`, `duoJobs`, `challengeJobs`).
- Because it branched from `21d3264` (2 commits behind `origin/develop`), it **collides directly** with `origin/develop`'s already-integrated `Notification` & `Device` schema, `notifications` module, and our accepted INT-01A.1 Auth/CORS/Healthcheck/Runtime repairs.
- **Docker Post-Validation Audit** identified that `backend` (`3000`) and `postgres` (`5432`) are currently bound to `0.0.0.0` instead of `127.0.0.1` — recommended minimal local hardening in INT-01B.1.
- **Recommended path:** Selective, reviewed file-level integration (porting EventBus, 14 listeners, 5 service publishers, 4 cron jobs with timezone fix & graceful shutdown, `notifyUser` + dedupe merged into `develop`'s `notifications` module using `readAt`, and `node-cron` dependency) — **skipping** `20261126090000_add_notifications/migration.sql` and duplicate Auth/config overwrites.

---

## 2. Current Git / Worktree State (Preserved Uncommitted)

| Item | Verified State |
| --- | --- |
| Integration Worktree | `D:\Development\LifeQuest_Integration` |
| Branch & HEAD | `integration/full-stack-sync` @ `c350227` |
| `MERGE_HEAD` | `c85d8a4b417faab7f7f59270e771a23a214e76d1` (uncommitted merge preserved) |
| Staged / Unstaged / Untracked | `84` staged / `12` unstaged / `13` untracked (includes INT-01A..1A.2 repairs & docs) |
| Frontend & Mascot Diff | **0 files modified** (`32/32` Gate I verified in INT-01A.2) |
| Original Repo (`D:\Development\LifeQuest_Repo`) | `fix/FE @ c350227` — 100% untouched |
| Docker Compose (`lifequest-int01a2`) | 2 containers (`backend-1`, `postgres-1`) `Up (healthy)`, named volume `lifequest_int01a2_lifequest_int01a2_pgdata` intact |

---

## 3. Latest Remote SHAs (After `git fetch --all --prune`)

| Remote Ref | Verified SHA | Latest Commit Date | Subject |
| --- | --- | --- | --- |
| `origin/main` | `eebb913` | `2026-11-25 12:55:38 +0700` | `Merge pull request #22 from PLGHuy3656/fix/FE` |
| `origin/develop` | `c85d8a4` | `2026-11-26 16:41:36 +0700` | `Merge pull request #28 from PLGHuy3656/created_final_module` |
| `origin/fix/FE` | `c350227` | `2026-11-25 18:46:29 +0700` | `style(frontend): harmonize landing page with Warm Companion UI design system` |
| `origin/feature/notifications-and-jobs` | `aeb1dae` | `2026-11-26 16:33:28 +0700` | `docs(notifications): add api docs and verification script for events and cron jobs` |
| `origin/feature/mobile-ui` | `d4e2f13` | `2026-11-26 09:45:29 +0700` | `feat(mobile): implement gamified mobile UI for LifeQuest` |

- `origin/feature/notifications-and-jobs` vs `origin/develop`: **5 commits ahead, 2 commits behind** (merge-base: `21d32648d077165096e4b197610051a364e46619`).
- `origin/feature/notifications-and-jobs` vs `origin/main`: **15 commits ahead, 23 commits behind** (merge-base: `1d1e559a190cebad185b3dd8ad89419ea0f520fe`).

---

## 4. Docker Post-Validation Audit Findings

| Audit Item | Observed State | Risk / Recommendation |
| --- | --- | --- |
| Backend host port binding | `0.0.0.0:3000->3000/tcp` & `[::]:3000->3000/tcp` | **Medium (LAN exposure):** Narrow to `127.0.0.1:${BACKEND_PORT:-3000}:3000`. |
| PostgreSQL host port binding | `0.0.0.0:5432->5432/tcp` & `[::]:5432->5432/tcp` | **High (Unsafe DB exposure on LAN):** `backend` connects internally via `postgres:5432` and does **not** require a public host port. Remove host port OR bind strictly to `127.0.0.1:${POSTGRES_PORT:-5432}:5432` for local debugging only. |
| Named volume | `lifequest_int01a2_lifequest_int01a2_pgdata` (mounted at `/var/lib/postgresql`) | OK — preserved untouched. |
| `.env` gitignore & image layers | `.gitignore` ignores `.env.docker`, `.env.docker.local`; `backend/.gitignore` ignores `.env`; `backend/.dockerignore` excludes `.env`, `.env.*` (except `.env.example`). | OK — no real secrets baked into image layers. Note: `docker-compose.yml` has fallback dev defaults (`lifequest_dev_password`, `lifequest_local_docker_*`) clearly scoped to local dev only. |
| Base image tags & digests | `postgres:18` (`sha256:c6993038...`, 676MB), `lifequest-int01a2-backend:latest` (`sha256:ad4dd901...`, 1.38GB, built from `node:24-slim`) | Consider pinning minor/digest tags before any staging/prod use. |
| Runtime user | `backend`: `node` (`uid=1000`); `postgres`: official entrypoint drops to `postgres`. | OK. |
| Startup migrations & failure behavior | `CMD ["sh", "-c", "npx prisma migrate deploy ... && node ./build/src/server.js"]` — if `migrate deploy` fails, `&&` aborts startup and container exits non-zero (fails fast safely, triggers `restart: unless-stopped`). | OK for single-replica local dev. |
| Prisma OpenSSL warning | `node:24-slim` lacks `openssl` binary -> harmless warning (`Defaulting to "openssl-1.1.x"`). | Optional polish: install `openssl` in `Dockerfile` runtime stage. |

---

## 5. Notifications Branch Commit Inventory (`origin/develop..origin/feature/notifications-and-jobs`)

| SHA | Date | Author | Subject | Disposition |
| --- | --- | --- | --- | --- |
| `af8fa27` | 2026-11-26 | VKhamNguyen | `feat(db): add notification model, migration, and node-cron dependency` | **PARTIAL** — take `node-cron` only; **SKIP** `20261126090000_add_notifications` migration (collides with `20261126093728`). |
| `a8ffb9d` | 2026-11-26 | VKhamNguyen | `feat(notifications): implement notifications module, settings api, and event listeners` | **SELECTIVE** — port `eventBus.js`, `eventTypes.js`, `registerNotificationListeners.js`, 5 publisher emits, and merge `notifyUser`+dedupe into `develop`'s `notificationsService`/`Repository` (keeping `/devices` & `readAt`). |
| `82d5012` | 2026-11-26 | VKhamNguyen | `feat(jobs): add scheduled cron jobs for streaks, duos, and idempotent challenges` | **PORT WITH FIX** — port `src/jobs/*` + wire `startScheduledJobs`/`stopScheduledJobs` in `server.js`, fixing UTC vs `Asia/Ho_Chi_Minh` day boundary bug. |
| `63ef728` | 2026-11-26 | VKhamNguyen | `fix(auth): align user registration and session creation with prisma schema` | **SKIP (REDUNDANT)** — already solved and verified in INT-01A.1. |
| `aeb1dae` | 2026-11-26 | VKhamNguyen | `docs(notifications): add api docs and verification script for events and cron jobs` | **OPTIONAL / ADAPT** — reference doc & script (adapt script to `readAt` contract if ported). |

---

## 6. Changed Files & Modules (29 Files)

- **New infrastructure (`src/common/events/`, `src/jobs/`):** `eventBus.js`, `eventTypes.js`, `registerNotificationListeners.js`, `jobs/index.js`, `jobs/streakJobs.js`, `jobs/duoJobs.js`, `jobs/challengeJobs.js`.
- **Modified publishers (5 modules):** `friendsService.js`, `socialService.js`, `duosService.js`, `challengesService.js`, `streaksService.js`.
- **Conflicting / overlapping modules & config:** `modules/notifications/*` (5 files), `prisma/migrations/20261126090000_add_notifications/migration.sql`, `prisma/schema.prisma`, `authRepository.js`, `authService.js`, `app.js`, `routes/index.js`, `server.js`, `package.json`, `package-lock.json`, `.babelrc`.
- **Docs & script:** `backend/docs/NOTIFICATIONS_AND_JOBS_API.md`, `backend/src/scripts/testNotificationsAndJobs.js`.

---

## 7. Functional Capability Matrix (LifeQuest Requirements)

| Capability | Status | Evidence |
| --- | --- | --- |
| Task reminders | **NOT IMPLEMENTED** | No scheduled job or event for Quest/Task start reminders. |
| Habit reminders | **NOT IMPLEMENTED** | No habit reminder job or event. |
| Deadline notifications | **NOT IMPLEMENTED** | No `dueAt`/`dueDate` deadline check job. |
| Friend requests | **IMPLEMENTED** | `FRIEND_REQUEST_SENT`, `FRIEND_REQUEST_ACCEPTED` emitted in `friendsService.js` + `POKE_SENT`. |
| Social reactions & comments | **IMPLEMENTED** | `POST_REACTED`, `POST_COMMENTED` emitted in `socialService.js` (self-actions skipped). |
| Challenge invitations | **IMPLEMENTED** | `CHALLENGE_INVITED` in `challengesService.js`; `CHALLENGE_COMPLETED` in `challengeJobs.js`. |
| Streak updates | **IMPLEMENTED** | `STREAK_MILESTONE` in `streaksService.js`; `STREAK_AT_RISK` & `STREAK_FROZEN` in `streakJobs.js`. |
| Streak loss | **IMPLEMENTED** | `STREAK_LOST` in `streakJobs.js`; `DUO_STREAK_LOST` in `duoJobs.js`. |
| Rewards & XP events | **PARTIAL** | Only `CHALLENGE_COMPLETED` notifies XP/Coin awards; Quest execution completion, Achievement unlock, and Reward purchase do not emit events yet. |
| Device registration | **IMPLEMENTED (on `develop`)** | `POST/DELETE /api/v1/devices` exists on `origin/develop` — **missing** on `notifications-and-jobs` (must preserve `develop`!). |
| Push notification support | **NOT IMPLEMENTED** | In-app DB `Notification` rows only; no FCM/APNs/WebPush delivery. |
| Mascot event triggers | **NOT IMPLEMENTED** | No server-to-client push/SSE/WebSocket mascot trigger; FE Fox V2 remains client-driven. |

---

## 8. Overlap with Accepted Integration Changes (INT-01A .. INT-01A.2)

| File / Area | Conflict / Regression Risk | Resolution Rule |
| --- | --- | --- |
| `authRepository.js` & `authService.js` | Duplicate fix (`63ef728`). | **KEEP INT-01A.1** untouched. |
| `app.js` | Missing INT-01A.1 `corsMiddleware`. | Keep `corsMiddleware`, add `registerNotificationListeners()`. |
| `routes/index.js` | Missing `/health`, `/devices`, and 8 newer `develop` routes (`admin`, `analytics`, `ai-plans`, `recommendations`, etc.). | **KEEP INT-01A.1** `routes/index.js` (already mounts `/notifications` and `/devices`). |
| `server.js` | Adds `startScheduledJobs()`, does not wire graceful shutdown. | Keep `PORT`, add `startScheduledJobs()` + `SIGINT`/`SIGTERM` graceful shutdown. |
| `package.json` & `package-lock.json` | Missing INT-01A.1 build scripts (`--copy-files`, `prisma:generate`, `start`), `engines.node`, and `dotenv`. | **KEEP INT-01A.1** `package.json`, add only `"node-cron": "^4.6.0"` via `npm install`. |
| `.babelrc` | Overlaps with working `.babelrc`. | **KEEP INT-01A** `.babelrc`. |
| `modules/notifications/*` | Branch drops `/devices` and uses `isRead` column (not in `develop` schema). | **KEEP `develop`'s module + `/devices`**, add `notifyUser` (with `notificationEnabled` + `dedupeSince`) using `readAt`. |
| `questsService.js`, `milestonesRepository.js`, `cors.js`, Docker files | Not touched by Notifications branch. | Preserved 100%. |

---

## 9. Prisma Migration Compatibility

- **Collision:** `20261126090000_add_notifications/migration.sql` creates `"Notification"` with an earlier timestamp than `20261126093728_init_all_remaining_modules/migration.sql` (which also creates `"Notification"`). Including both would **break fresh DB deployments** and **diverge from our already-deployed Docker DB**.
- **Schema difference:** `develop`'s `Notification` uses `readAt DateTime?` (`readAt IS NULL` = unread) and `type VARCHAR(50)` (longest event type in `EVENT_TYPES` is `'challenge.completed'` = 19 chars, fits `VARCHAR(50)` easily!).
- **Safe Strategy:** **Do NOT add `20261126090000_add_notifications`**. Keep `develop`'s `Notification` & `Device` tables untouched -> **ZERO migration changes required**, 100% compatible with Fresh DB, existing `main` DB, existing `develop` DB, and current Docker DB (`lifequest_int01a2`).

---

## 10. EventBus & Scheduler Architecture

- **EventBus:** In-memory Node `EventEmitter` (`src/common/events/eventBus.js`). No Redis, RabbitMQ, or external broker — preserves Modular Monolith architecture.
- **Scheduler:** `node-cron` (`^4.6.0`) running in-process inside the Backend container:
  - `0 20 * * *` (`Asia/Ho_Chi_Minh`): `runStreakRiskJob`
  - `5 0 * * *` (`Asia/Ho_Chi_Minh`): `runStreakDailyResetJob`
  - `10 0 * * *` (`Asia/Ho_Chi_Minh`): `runDuoDailyJob`
  - `*/5 * * * *` (`Asia/Ho_Chi_Minh`): `runChallengeCompletionJob`

---

## 11. Reliability & Security Risks

| Risk | Severity | Assessment & Mitigation for INT-01B.1 |
| --- | --- | --- |
| **Timezone day-boundary mismatch (`UTC` vs `Asia/Ho_Chi_Minh`)** | **HIGH** | Cron triggers at `00:05`/`00:10 +07`, but `streakJobs.js` & `duoJobs.js` compute `getUtcDayStart(now)` in UTC (`17:05 UTC` previous day!). **Must fix** day-boundary helper to compute local day start in `CRON_TIMEZONE` (`Asia/Ho_Chi_Minh`). |
| **No graceful shutdown for cron jobs** | **MEDIUM** | `stopScheduledJobs()` is never called on `SIGTERM`/`SIGINT` in `server.js`. Wire `SIGTERM`/`SIGINT` shutdown hook for clean Docker restarts. |
| **In-memory EventBus volatility** | **MEDIUM** | Events in flight during a crash are lost; acceptable for modular monolith MVP, documented clearly. |
| **Silent error swallowing** | **LOW-MED** | `safeNotify` and `safeRun` catch errors with empty `catch {}` blocks. Add structured `console.error` (with eslint disable) or logger without exposing secrets. |
| **Job overlap (`*/5 * * * *`)** | **LOW** | `challengeJobs` already uses atomic DB state lock (`ACTIVE -> COMPLETED`) + idempotent `idempotencyKey` on XP/Coin transactions (prevents duplicate rewards!). Add simple in-flight boolean guard per job in `jobs/index.js`. |
| **Duplicate notifications** | **LOW** | `STREAK_AT_RISK` uses `dedupeSince`; extend dedupe check to `readAt`-compatible repository query. |
| **Notification ownership** | **OK** | Both `develop` and branch verify `notification.userId !== userId` -> `404 NOTIFICATION_NOT_FOUND`. |
| **Multiple scheduler instances** | **LOW (Single container)** | Guarded in-process (`scheduledTasks.length > 0`) and skipped in `NODE_ENV=test`. Future multi-replica scaling would need a separate worker or advisory lock. |

---

## 12. Recommended Safe Integration Strategy

Because `D:\Development\LifeQuest_Integration` holds an active uncommitted `MERGE_HEAD` (`c85d8a4`), running a second `git merge` is forbidden.

- **Recommended: Strategy A — Selective, Reviewed File-Level Integration (Uncommitted) in `D:\Development\LifeQuest_Integration`**, OR **Strategy D** if the project owner first approves a local checkpoint commit for INT-01A..1A.2 before continuing.
- **Required files to port/adapt:** `eventBus.js`, `eventTypes.js`, `registerNotificationListeners.js`, `jobs/{index,streakJobs,duoJobs,challengeJobs}.js` (with timezone + in-flight guard fixes), `eventBus.emit` calls in 5 services, `notifyUser`+dedupe merged into `develop`'s `notificationsService`/`Repository`, `server.js` graceful shutdown, `node-cron` in `package.json`, and Docker `127.0.0.1` port hardening.
- **Explicitly skipped (unsafe/redundant):** `20261126090000_add_notifications/migration.sql`, `63ef728` Auth changes, branch `routes/index.js`, branch `.babelrc`, branch `notificationsRoute.js` (which drops `/devices`).

---

## 13. Proposed INT-01B.1 Implementation Scope & Test Plan

1. **Implementation:** Port selective EventBus/listeners/publishers/jobs + merge `notifyUser` (using `readAt`), fix `Asia/Ho_Chi_Minh` day-boundary calculation, wire `SIGTERM`/`SIGINT` graceful shutdown, harden Docker `127.0.0.1` port bindings (and optional `openssl` in `Dockerfile`).
2. **Test Plan (disposable data + isolated Docker stack `lifequest-int01a2`):**
   - Existing Auth (`18/18`) & Quest–Milestone (`4/4` suites) regressions.
   - Notification creation via EventBus (Friend request, Poke, Reaction, Comment, Duo invite, Challenge invite, Streak milestone), ownership isolation (`User B` cannot read/mark `User A`'s notification -> `404`), `read`/`read-all` + `unreadCount`, `notificationEnabled: false` suppression.
   - Subscriber failure isolation (failing notification write does not break Friend/Post creation).
   - Direct unit/integration invocation of `runStreakRiskJob` (including dedupe), `runStreakDailyResetJob` (`Asia/Ho_Chi_Minh` boundary), `runDuoDailyJob`, and `runChallengeCompletionJob` (idempotent XP/Coin — running twice awards once).
   - Prisma `migrate status` + `migrate diff --exit-code` (`0`), Docker rebuild/restart persistence, `200 → 503 → 200` healthcheck, and all 5 Frontend QA gates (`106/106` Vitest, `33/33` Playwright, `32/32` Gate I SHA-256).

---

## 14. Acceptance Criteria & Stop Conditions for INT-01B.1

- **Acceptance:** Zero Auth/Quest/Device regressions; all 14 event listeners + 4 jobs verified with `Asia/Ho_Chi_Minh` timezone accuracy and idempotent rewards; zero Prisma schema drift; Docker `127.0.0.1` port hardening verified; all 5 FE quality gates pass.
- **Stop Conditions:** Any Prisma migration collision, Auth/Device/FE regression, duplicate XP/Coin reward on job re-run, or cross-user notification leak.

---

## 15. Local-Only Compliance Confirmation

- Read-only audit completed; **no commit, no push, no PR, no merge, no Docker changes, no DB migrations, no volume deletion, no FE/Mascot/original repo modifications.**
