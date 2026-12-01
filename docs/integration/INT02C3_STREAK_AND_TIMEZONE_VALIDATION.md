# INT-02C.3 — Streak, Timezone & Scheduled Job Validation

**Checkpoint:** `INT-02C`  
**Status:** Implemented & Verified (with known startup-reconciliation debt documented transparently)

---

## 1. Authoritative Streak Qualification Flow

### Atomic Transaction Integration
- `backend/src/modules/executions/executionsService.js` (`completeExecution`) invokes `streaksService.recordQualifyingCompletion(userId, completedAt, tx)` inside the **exact same Prisma transaction** as `QuestExecution` completion and `awardRewards`.
- If execution completion fails (e.g., `REQUIRED` proof missing -> `400`), **zero** XP, **zero** Coin, and **zero** Streak increment occur (verified in Scenario F).

### Idempotency & No Same-Day Inflation
- `streaksService.recordQualifyingCompletion` computes the user's business day via `getBusinessDayBoundaries(date, timezone)` using the user's persisted timezone (`UserSetting.timezone`, defaulting to `Asia/Ho_Chi_Minh`).
- Auto-provisions the default `DAILY_COMPLETION` `StreakRule` if none exists for the user.
- Completing a second Task or Habit on the **same business day** updates `lastQualifiedDate` idempotently without incrementing `currentCount` (`currentCount` remains `1`, `longestCount` remains `1` — verified in `habitCalendarStreak.test.mjs`).
- `STREAK_MILESTONES` (`[3, 7, 14, 30, 60, 100, 365]`) emits `EVENT_TYPES.STREAK_MILESTONE` notification only; **milestone XP/Coin payouts are NOT activated in INT-02C** (deferred to `INT-02G`).

### Today & Frontend Streak Sync
- `backend/src/modules/today/{todayRepository,todayService}.js`: Replaced hardcoded `streak: { currentCount: 0, longestCount: 0 }` with live PostgreSQL `Streak` + `STREAK_FREEZE` inventory count.
- `backend/src/modules/streaks/streaksService.js` (`getMyStreaks`): Enriches each streak with `isQualifiedToday`, `isAtRisk`, `freezeCount`, `timezone`.
- `front-end/src/services/api/streaksApi.ts`, `useStreaksQuery()`, `PlayerStatsRail.tsx`, and `ProfileBoundaryPage.tsx` render real Streak state immediately without page reload.
- Visual evidence: [09-streak-display.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/09-streak-display.png).

---

## 2. Deterministic Timezone Boundary Verification

Verified in `backend/tests/integration/habitCalendarStreak.test.mjs`:
- **`Asia/Ho_Chi_Minh` (`UTC+7`):** `2026-11-27T16:59:59Z` -> `2026-11-27`; `2026-11-27T17:00:00Z` -> `2026-11-28`.
- **`UTC`:** Exact midnight boundary `23:59:59Z` vs `00:00:00Z`.
- **`Asia/Tokyo` (`UTC+9`):** `2026-11-27T14:59:59Z` -> `2026-11-27`; `2026-11-27T15:00:00Z` -> `2026-11-28`.
- **Year boundary:** `2026-12-31T17:00:00Z` in `Asia/Ho_Chi_Minh` -> `2027-01-01`.

---

## 3. Scheduled Job Lifecycle & Known Limitation (Honest Disclosure)

### What Was Fixed in INT-02C
- `backend/src/jobs/index.js`: Tracks active in-flight job promises in a `Map` and exposes `waitForInFlightJobs(timeoutMs = 5000)`.
- `backend/src/server.js`: `gracefulShutdown` stops cron schedules and awaits `waitForInFlightJobs(5000)` **before** calling `prisma.$disconnect()`, preventing mid-flight DB disconnection errors during container restarts.
- `runStreakDailyResetJob` remains idempotent (`notificationsAndJobs.test.mjs`: `3/3 PASS`).

### Known Remaining Technical Debt
- **Missed-window startup reconciliation is NOT implemented in INT-02C.** If the Docker Backend container is stopped across a midnight reset window and restarted hours later, `node-cron` will wait for the next scheduled tick rather than retroactively replaying missed daily reset windows on startup.
- This limitation is documented for a future operational hardening milestone and does not block INT-02C acceptance.
