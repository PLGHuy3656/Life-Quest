# LIFEQUEST — FE-18D: STREAK RULE DECISIONS & VALIDATION

**Date:** 2026-11-29  
**Scope:** Real Backend rules vs FE-18C Demo rules across `PERSONAL`, `HABIT`, `DUO`, and `GROUP` streaks.

---

## 1. Real Backend vs Frontend Demo Comparison Matrix

| Rule Dimension | PERSONAL (`StreakRule` / `Streak`) | HABIT (`QuestSchedule[RECURRING]` + `Streak`) | DUO (`Duo` + `duoJobs.js`) | GROUP (`challengesStore.ts` ONLY) |
| :--- | :--- | :--- | :--- | :--- |
| **Authoritative Source** | **Backend** (`streaksService.js`, `streakJobs.js`) | **Backend** (`executionsService.js:294-331` + `streaksService.js`) | **Backend** (`duosService.js`, `duoJobs.js`) | **FRONTEND DEMO ONLY** (`PROVISIONAL` — no DB table) |
| **Qualification Rule** | Any completed `QuestExecution` triggers `recordQualifyingCompletion` (`executionsService.js:331`) | 1 completed `QuestExecution` per recurring occurrence date (`formatOccurrenceDateKey`) | Both `ACCEPTED` members qualified yesterday (`Streak.lastQualifiedDate >= yesterday` OR any `QuestExecution` completed yesterday) | 1 qualifying activity/member/day (`PROVISIONAL` demo) |
| **Timezone / Day Boundary** | Per-user `UserSettings.timezone` (`streaksService.js:119`); Cron jobs default to `CRON_TIMEZONE` (`Asia/Ho_Chi_Minh`, `businessDay.js:1`) | `QuestSchedule.timezone` (fallback `'UTC'`, `executionsService.js:294`) | `CRON_TIMEZONE` (`Asia/Ho_Chi_Minh`, `duoJobs.js:43`) | Fixed demo timezone `Asia/Ho_Chi_Minh` |
| **Duplicate Check-in Prevention** | **YES** (`streaksService.js:139`: `if (diffDays <= 0) return`) | **YES** (`executionsService.js:301`: `409 EXECUTION_OCCURRENCE_ALREADY_COMPLETED`) | **PARTIAL:** `duoJobs.js:95` uses `duo.updatedAt >= todayStartUtc` (fragile if unrelated update touches `updatedAt`) | **GAP (FE P1):** `recordDemoCheckIn` prevents double `streak.days` bump once `MAINTAINED_TODAY`, but still increments `currentValue` |
| **Grace Period** | None implemented | None implemented | None implemented | None implemented |
| **Streak Freeze Support** | **YES** — automatic consumption of `STREAK_FREEZE` item from `UserInventory` at 00:05 (`streakJobs.js:78-111`) | Shares `Streak` table → **YES** | **NO** | **NO** (`freezeSupported: false`) |
| **Streak Recovery** | **NO** (resets to `0`, restarts at `1` on next completion) | **NO** | **NO** (resets to `0`) | **NO** (`recoverySupported: false`) |
| **Member Joins / Leaves** | N/A (single user) | N/A (single user) | Leaving immediately sets `Duo.status = 'DISBANDED'` (`duosService.js:129`) | **PROVISIONAL:** New joiners / leavers do NOT rewrite past history |
| **At-Risk Detection** | **YES** (`streakJobs.js:7-49` evening job + `isAtRisk` in `getMyStreaks`) | Shares `Streak` → **YES** | **NO** (no evening `duo.at_risk` job) | Static demo state (`AT_RISK`) |
| **Notification Emission** | `streak.milestone` (3,7,14,30,60,100,365), `streak.at_risk` (deduped/day), `streak.frozen`, `streak.lost` | Same as Personal | `duo.streak_lost` (`duoJobs.js:127`) | Local DEMO notifications only (never mutates account streaks) |

---

## 2. Identified Streak Gaps & Decisions Required Before Backend Integration

1. **Timezone Consistency (`UserSettings.timezone` vs `CRON_TIMEZONE`):**
   - `streaksService.js` evaluates completions in the user's `UserSettings.timezone`, whereas `streakJobs.js` and `duoJobs.js` run globally in `Asia/Ho_Chi_Minh`. For users in other timezones, midnight reset can misfire.
2. **Duo Qualification Anti-Inflation & Idempotency (`duoJobs.js`):**
   - `duoJobs.js:95` relies on `duo.updatedAt >= todayStartUtc` instead of a dedicated `lastEvaluatedDate` column. Adding `lastEvaluatedDate DateTime? @db.Date` to `Duo` eliminates accidental double-increment or skipped-evaluation bugs.
   - When `duo.ruleId` is `null`, ANY trivial `QuestExecution` qualifies a Duo day. Product must decide whether to require a linked `StreakRule` or minimum task/focus threshold.
3. **Group Streak Product Rule Lock (`PROVISIONAL` → Backend Spec):**
   - Must confirm before creating a `GroupStreak` Prisma model:
     - **All-members-qualify** vs **Majority-threshold (e.g. ≥ 75%)**?
     - **Shared timezone** (`Asia/Ho_Chi_Minh` or group organizer's timezone)?
     - **Joiner cutoff:** Does a member joining at 23:00 count toward today's streak or start qualifying tomorrow? (Recommended: start qualifying next business day.)
     - **Account Streak Isolation (VERIFIED SAFE in FE-18C):** `challengesStore.recordDemoCheckIn` never mutates `useMockProfileStore.stats.streakDays` or `/api/v1/today`.
