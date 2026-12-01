# INT-01B.1 — Timezone & Cron Jobs Test Matrix

**Date:** 2026-11-26  
**Environment:** Docker Compose `lifequest-int01a2` (`node:24-slim` + `postgres:18`, `CRON_TIMEZONE=Asia/Ho_Chi_Minh`)

---

## 1. Timezone Findings & Business-Day Semantics

- **Previous bug:** `jobs/index.js` scheduled jobs at `00:05`/`00:10 Asia/Ho_Chi_Minh` (`17:05`/`17:10 UTC` of the previous UTC calendar day), while `streakJobs.js` and `duoJobs.js` computed day starts in UTC (`getUtcDayStart`), causing a 1-day off-by-one error across the `00:00–07:00 +07` window.
- **Fix (`backend/src/common/utils/businessDay.js`):**
  - Uses `Intl.DateTimeFormat` for `CRON_TIMEZONE` (default `Asia/Ho_Chi_Minh`) to derive:
    - `todayDateOnly` / `yesterdayDateOnly` (UTC midnight of the **local calendar date** for Prisma `@db.Date` columns such as `Streak.lastQualifiedDate`).
    - `todayStartUtc` / `yesterdayStartUtc` (exact UTC instant of **local midnight**, e.g. `2026-11-26T17:00:00.000Z` for `2026-11-27 00:00:00 +07:00`, used for `QuestExecution.completedAt`, `Duo.updatedAt`, and `dedupeSince`).
- **Explicit Limitation (Users Outside Vietnam):** All scheduled jobs currently evaluate against the global `CRON_TIMEZONE` (`Asia/Ho_Chi_Minh`). Users in other timezones (e.g. `America/Los_Angeles`) will experience daily rollovers at Vietnam midnight until per-user timezone bucketing is added in a future phase.

---

## 2. Timezone & Scheduler Guard Test Results

| Test Case | Injected Clock / Condition | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| VN post-midnight boundary | `2026-11-26T17:05:00.000Z` (`2026-11-27 00:05 +07`) | `today=2026-11-27`, `yesterday=2026-11-26`, `todayStartUtc=2026-11-26T17:00:00.000Z` | Exact match | **PASS** |
| VN pre-midnight boundary | `2026-11-26T16:55:00.000Z` (`2026-11-26 23:55 +07`) | `today=2026-11-26`, `yesterday=2026-11-25`, `todayStartUtc=2026-11-25T17:00:00.000Z` | Exact match | **PASS** |
| In-flight overlap guard | Concurrent `runWithGuard('testOverlap', ...)` | Second call skipped (`{ skipped: true, reason: 'IN_FLIGHT' }`) | Exact match | **PASS** |
| Error isolation & recovery | First run throws `Error`, second run succeeds | First returns `{ failed: true }`, lock released, second succeeds | Exact match | **PASS** |
| Graceful shutdown & restart | `docker compose -p lifequest-int01a2 restart backend` | Clean restart, 0 pending migrations, `/api/v1/health` returns `200` | `200` (`database: "connected"`) | **PASS** |

---

## 3. Deterministic In-Container Cron Job Test Matrix

Executed inside `lifequest-int01a2-backend-1` against disposable test users with injected timestamps (no host clock changes, no real waiting).

| Job | Scenario | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| `runStreakRiskJob` | VN `2026-11-26 20:00 +07` (first run) | Sends `streak.at_risk` to unqualified active streaks | `notifiedCount >= 2` | **PASS** |
| `runStreakRiskJob` | Repeated same VN day (`20:00 +07`) | Deduplicated via `dedupeSince: todayStartUtc` | `notifiedCount === 0` | **PASS** |
| `runStreakDailyResetJob` | VN `00:05 +07`, User 1 has 1 `STREAK_FREEZE` | Consumes 1 freeze, keeps `currentCount=5`, updates `lastQualifiedDate`, emits `streak.frozen` | Exact match | **PASS** |
| `runStreakDailyResetJob` | VN `00:05 +07`, User 2 has 0 freeze | Resets `currentCount=0`, emits `streak.lost` | Exact match | **PASS** |
| `runStreakDailyResetJob` | Repeated at VN `00:06 +07` | Idempotent (0 double-freeze, 0 double-reset) | `frozenCount=0, resetCount=0` | **PASS** |
| `runDuoDailyJob` | Qualified Duo (both completed on VN yesterday) | Increments `currentStreak` (`2 -> 3`) | `currentStreak === 3` | **PASS** |
| `runDuoDailyJob` | Repeated at VN `00:12 +07` (same day) | Idempotent guard prevents double increment | `currentStreak === 3` | **PASS** |
| `runDuoDailyJob` | Unqualified Duo | Resets `currentStreak` (`3 -> 0`), emits `duo.streak_lost` | `currentStreak === 0`, notification created | **PASS** |
| `runChallengeCompletionJob` | Challenge ended (`endAt <= now`) | `ACTIVE -> COMPLETED`, ranks members, grants `100 XP` & `40 Coin`, emits `challenge.completed` | `completedChallenges=1, rewardedMembers=2` | **PASS** |
| `runChallengeCompletionJob` | Repeated 5 minutes later | Idempotent (0 duplicate XP/Coin, 0 duplicate completion) | `completedChallenges=0`, `totalXp=100`, `coinBalance=40` | **PASS** |
