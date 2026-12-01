# INT-02D — EventBus, Deduplication & Streak Downtime Reliability Audit

**Checkpoint:** `INT-02D` (LOCAL-ONLY Integration)

---

## 1. EventBus Reliability Audit

| Check | Actual Implementation | Verified Status |
|---|---|---|
| Single listener registration | `registerNotificationListeners()` called once in `app.js:9` with module-level `isRegistered` guard | **PASS** |
| Post-commit emission | Audited `friendsService.js`, `socialService.js`, `duosService.js`, `challengesService.js`, `streaksService.js` — all `eventBus.emit(...)` calls occur strictly after awaited DB writes succeed | **PASS** |
| Failure isolation | `safeNotify` in `registerNotificationListeners.js` wraps every listener in `try/catch` and logs safely without crashing business flows or leaking tokens/credentials | **PASS** |
| Self-notification exclusion | Enforced in `POST_REACTED` (`postOwnerId === actorId`), `POST_COMMENTED` (`postOwnerId === actorId`), `DUO_ACCEPTED` (`creatorId === partnerId`) | **PASS** (verified in `notificationsLiveAndReliability.test.mjs`) |
| Ownership validation | `markRead` & `deleteDevice` verify `record.userId === req.user.id`, returning `404` on cross-user access | **PASS** |
| Read idempotency | `markRead` returns existing record without mutating `readAt` when already read | **PASS** |
| Concurrent deduplication | Fixed in INT-02D: `createNotificationWithDedupe` serializes concurrent `dedupeSince` calls via `pg_advisory_xact_lock(hashtext('notif_dedupe:' || userId || ':' || type))` | **PASS** (5x parallel race -> `1` created, `4` suppressed) |

### Known In-Memory EventBus Limitation (Modular Monolith)
- `backend/src/common/events/eventBus.js` uses Node's in-process `EventEmitter`.
- If the Node process crashes abruptly in the milliseconds between a committed domain write and `safeNotify` completing its `prisma.notification.create`, that single in-flight notification is lost (at-most-once delivery).
- This is an accepted Modular Monolith trade-off for V1; no distributed broker (Redis/RabbitMQ) was introduced.

---

## 2. Streak Notification Dependency Audit & Outstanding Checkpoint Registration

### Audited Scheduled Jobs (`backend/src/jobs/streakJobs.js`)
- `runStreakRiskJob`: Queries `currentCount > 0` where `lastQualifiedDate < todayDateOnly` (`Asia/Ho_Chi_Minh` / `CRON_TIMEZONE`), calls `notifyUser` with `dedupeSince: todayStartUtc` (now protected against concurrent races by `pg_advisory_xact_lock`).
- `runStreakDailyResetJob`: Queries `currentCount > 0` where `lastQualifiedDate < yesterdayDateOnly`, atomically decrements `STREAK_FREEZE` (`STREAK_FROZEN`) or resets `currentCount = 0` (`STREAK_LOST`) inside `prisma.$transaction`, then persists the corresponding notification.

### Impact of Docker Downtime Across Midnight
- As reported in INT-02C, `gracefulShutdown` drains active in-flight jobs via `waitForInFlightJobs(5000)` before `prisma.$disconnect()`.
- However, **startup reconciliation for missed cron windows is still NOT implemented**. If the Docker Backend container is stopped across the evening risk window (`runStreakRiskJob`) or midnight reset window (`runStreakDailyResetJob`), those notifications will not fire retroactively upon restart and will wait for the next scheduled cron tick.
- Per project owner direction, no broad startup reconciliation rewrite or Streak qualification rule change was introduced in INT-02D.

### Registered Outstanding Technical Checkpoint
- **`INT-02C.4 — Streak Startup Reconciliation & Downtime Reliability`** is formally registered as an outstanding technical checkpoint to handle missed midnight/risk cron windows after container downtime.
- Streak milestone XP/Coin payouts remain **inactive** (deferred to `INT-02G`).
