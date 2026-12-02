# INT-01B.1 — Notifications & Jobs Selective Integration Report

**Date:** 2026-11-26  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`, uncommitted `MERGE_HEAD = c85d8a4`)  
**Protected Repo:** `D:\Development\LifeQuest_Repo` (`fix/FE @ c350227`)  
**Verdict:** **PASS (All 9 Acceptance Criteria Met)**

---

## 1. Files Ported / Created

| File | Source / Origin | Purpose |
| --- | --- | --- |
| `backend/src/common/events/eventBus.js` | Ported from `origin/feature/notifications-and-jobs` | In-memory Node `EventEmitter` EventBus. |
| `backend/src/common/events/eventTypes.js` | Ported | 14 canonical domain event types. |
| `backend/src/common/events/registerNotificationListeners.js` | Ported + hardened | 14 notification listeners with `isRegistered` guard and error-isolated `safeNotify` logging. |
| `backend/src/common/utils/businessDay.js` | New (INT-01B.1 fix) | Timezone-aware local midnight & UTC boundary helper (`Intl.DateTimeFormat`, default `Asia/Ho_Chi_Minh`). |
| `backend/src/jobs/streakJobs.js` | Ported + timezone-fixed | `runStreakRiskJob` & `runStreakDailyResetJob` using `getBusinessDayBoundaries`. |
| `backend/src/jobs/duoJobs.js` | Ported + timezone & idempotency fixed | `runDuoDailyJob` with local business-day window & same-day double-increment guard. |
| `backend/src/jobs/challengeJobs.js` | Ported | `runChallengeCompletionJob` with atomic `ACTIVE -> COMPLETED` lock & idempotent XP/Coin keys. |
| `backend/src/jobs/index.js` | Ported + overlap guard | `startScheduledJobs`, `stopScheduledJobs`, `runWithGuard` in-flight mutex, `getSchedulerState`. |
| `backend/tests/integration/notificationsAndJobs.test.mjs` | New | Reproducible `node:test` integration suite for timezone, overlap guard, EventBus, Notifications API, preferences, ownership, and Devices API. |

## 2. Files Modified (Local Only — Uncommitted)

| File | Change Summary |
| --- | --- |
| `docker-compose.yml` | Bound `backend` to `127.0.0.1:${BACKEND_PORT:-3000}:3000`; removed published host port from `postgres` (internal Docker network only); added `CRON_TIMEZONE`. |
| `.env.docker.example` & `backend/.env.example` | Documented `CRON_TIMEZONE=Asia/Ho_Chi_Minh`. |
| `backend/package.json` & `backend/package-lock.json` | Added `node-cron@^4.6.0` as direct production dependency (preserving `dotenv` and INT-01A.1 build scripts). |
| `backend/src/modules/notifications/notificationsRepository.js` | Added `findRecentNotificationByType` for dedupe while preserving `readAt` and all `/devices` methods. |
| `backend/src/modules/notifications/notificationsService.js` | Added `notifyUser` (with `notificationEnabled` check + `dedupeSince`) while preserving `develop`'s API & `/devices`. |
| `backend/src/app.js` | Registered `registerNotificationListeners()` while preserving `corsMiddleware`. |
| `backend/src/server.js` | Wired `startScheduledJobs()` and `SIGTERM`/`SIGINT` graceful shutdown (`stopScheduledJobs()` + `server.close()` + `prisma.$disconnect()`). |
| `backend/src/modules/{friends,social,duos,challenges,streaks}/*Service.js` | Ported `eventBus.emit(...)` publisher calls wrapped in `try/catch`. |

## 3. Files Deliberately Excluded (Protected Against Regression)

- `backend/prisma/migrations/20261126090000_add_notifications/migration.sql` (collides with `20261126093728_init_all_remaining_modules`).
- `backend/prisma/schema.prisma` changes from Notifications branch (`Notification.isRead` excluded; `develop`'s `Notification.readAt` + `Device` preserved).
- `backend/src/modules/notifications/{notificationsController,notificationsRoute,notificationsValidation}.js` from Notifications branch (would have deleted `/devices` routes).
- `backend/src/modules/auth/{authRepository,authService}.js` from commit `63ef728` (duplicate of accepted INT-01A.1 fix).
- `backend/src/routes/index.js` and `backend/.babelrc` from Notifications branch (would have dropped `/health`, `/devices`, and newer `develop` routes).

## 4. Event Publisher / Listener Coverage

| Event Type | Publisher | Listener Verified |
| --- | --- | --- |
| `friend.request` | `friendsService.sendFriendRequest` | **PASS** (HTTP E2E) |
| `friend.accepted` | `friendsService.acceptFriendRequest` | **PASS** (HTTP E2E) |
| `social.poke` | `friendsService.sendPoke` | **PASS** (HTTP E2E) |
| `social.reaction` | `socialService.toggleReaction` (skips self) | **PASS** (HTTP E2E) |
| `social.comment` | `socialService.addComment` (skips self) | **PASS** (HTTP E2E) |
| `challenge.invite` | `challengesService.inviteMember` | **PASS** (HTTP E2E) |
| `challenge.completed` | `challengeJobs.runChallengeCompletionJob` | **PASS** (In-container Job Test) |
| `duo.invite` / `duo.accepted` | `duosService` | Wired + preference-suppression tested |
| `duo.streak_lost` | `duoJobs.runDuoDailyJob` | **PASS** (In-container Job Test) |
| `streak.milestone` | `streaksService.recordStreakProgress` | Wired (milestones 3/7/14/30/50/100/365) |
| `streak.at_risk` | `streakJobs.runStreakRiskJob` | **PASS** (In-container Job Test + dedupe) |
| `streak.frozen` | `streakJobs.runStreakDailyResetJob` | **PASS** (In-container Job Test + inventory consume) |
| `streak.lost` | `streakJobs.runStreakDailyResetJob` | **PASS** (In-container Job Test) |

## 5. Docker Port Binding Evidence

Verified via `docker inspect` after `docker compose -p lifequest-int01a2 up -d --wait`:
- `lifequest-int01a2-backend-1`: `Ports={"3000/tcp":[{"HostIp":"127.0.0.1","HostPort":"3000"}]}` (`127.0.0.1:3000->3000/tcp`, `Up (healthy)`).
- `lifequest-int01a2-postgres-1`: `Ports={"5432/tcp":null}` (internal Docker network only, `Up (healthy)`).
- Named volume `lifequest_int01a2_lifequest_int01a2_pgdata` preserved untouched (no `down -v`).

## 6. Remaining Limitations & Recommendations for Next Checkpoint

1. **Single business timezone (`CRON_TIMEZONE=Asia/Ho_Chi_Minh`):** Users outside Vietnam currently share the server's `CRON_TIMEZONE` for daily streak/duo cutoffs; per-user timezone scheduling (`UserSettings.timezone`) requires a future hourly timezone-bucketing job.
2. **In-memory EventBus & Single-Instance Scheduler:** Suitable for single-container Modular Monolith; multi-replica production scaling will need DB advisory locks or a dedicated worker process.
3. **Unimplemented notification categories:** Task reminders, Habit reminders, Deadline alerts, Push (FCM/APNs), and Mascot server triggers remain out of scope for INT-01B.1.
4. **Next checkpoint recommendation:** After project-owner review of INT-01A..1B.1, approve a local checkpoint commit on `integration/full-stack-sync` before wiring real Backend APIs (Auth, Notifications, Social, Wardrobe/Rewards) into Frontend or auditing `origin/feature/mobile-ui`.
