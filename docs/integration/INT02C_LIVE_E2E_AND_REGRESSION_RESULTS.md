# INT-02C — Live E2E, Backend, Unit & Regression Test Results

**Checkpoint:** `INT-02C` (LOCAL-ONLY Integration)  
**Verification Mode:** Sequential execution against real Docker Backend (`127.0.0.1:3000`) & PostgreSQL 18 (`lifequest-int01a2`)

---

## 1. Automated Verification Summary (Baseline vs New)

| Gate / Suite | Scope | Existing Baseline | New (INT-02C) | Total | Exit Code | Status |
|---|---|---:|---:|---:|---:|---|
| Backend ESLint (`npm run lint`) | Backend | 0 err / 0 warn | — | 0 err / 0 warn | `0` | **PASS** |
| Prisma Validate | Schema | Valid | 0 new migrations | Valid | `0` | **PASS** |
| Prisma Migrate Status | DB Migrations | 11/11 | 0 new | 11/11 | `0` | **PASS** |
| Prisma Migrate Diff (`--exit-code`) | Schema Drift | 0 drift | — | 0 drift | `0` | **PASS** |
| Backend `questMilestoneAndAuth.test.mjs` | Auth + Quest–Milestone (disposable DB) | 4/4 | — | 4/4 | `0` | **PASS** |
| Backend `notificationsAndJobs.test.mjs` | Jobs + Notifications | 3/3 | — | 3/3 | `0` | **PASS** |
| Backend `rewardPolicyV1.test.mjs` | Reward Policy V1 | 3/3 | — | 3/3 | `0` | **PASS** |
| Backend `rewardsAndExecutions.test.mjs` | Rewards + Executions | 1/1 | — | 1/1 | `0` | **PASS** |
| Backend `habitCalendarStreak.test.mjs` | Habit, Schedules, Advisory Lock, Streak, TZ | — | 2/2 | 2/2 | `0` | **PASS** |
| Frontend `npm run typecheck` | TypeScript (`tsc -b --noEmit`) | 0 errors | — | 0 errors | `0` | **PASS** |
| Frontend `npm run lint` | ESLint (`--max-warnings 0`) | 0 err / 0 warn | — | 0 err / 0 warn | `0` | **PASS** |
| Frontend `npm run build` + Fox V2 Gate I | Production Bundle + 32/32 SHA-256 | 32/32 assets | — | 32/32 assets | `0` | **PASS** |
| Frontend Vitest (`npx vitest run`) | Unit & Component Tests | 23 files / 111 | — | 23 files / 111 | `0` | **PASS** |
| Frontend Mocked Playwright (`npx playwright test`) | UI/Layout/Fox/Calendar/Work Regression | 33/33 | — | 33/33 | `0` | **PASS** |
| Frontend Live Playwright (`playwright.live.config.ts`) | Real Docker Backend + PostgreSQL E2E | 8/8 | 3/3 | 11/11 | `0` | **PASS** |

---

## 2. Live Playwright E2E Breakdown (`11/11 PASS`)

### Existing Baseline (`8/8 PASS`)
1. `auth-profile-settings.live.spec.ts` — `1/1 PASS` (27.6s)
2. `productivity.live.spec.ts` — `5/5 PASS` (Scenarios A, B, C&D, E, F)
3. `xp-coin-sync.live.spec.ts` — `2/2 PASS` (Scenarios A+B, C+D)

### New INT-02C Suite (`habit-calendar-streak.live.spec.ts` — `3/3 PASS`)
1. **Scenario A & B (16.6s):** Habit create (`priority: 3` -> `10 XP / 5 Coin`), edit, daily check-in (immediate XP/Coin/Streak sync without F5), reload persistence, deactivate/toggle, and screenshots (`01`–`04`, `09`).
2. **Scenario C (2.7s):** Journey Calendar live Month, Week, Day views & Daily Agenda panel with real scheduled Task + Habit, zero `(mẫu)` label, and screenshots (`05`–`08`).
3. **Scenario D, E & F (9.7s):** Multi-account isolation (`User A -> Logout -> User B`, zero leakage across Habit, Calendar, Streak, Coin) and required-proof failure awarding `0 XP / 0 Coin / 0 Streak`.

---

## 3. Read-Only PostgreSQL Consistency Audit (Phase R8)

Executed read-only SQL checks directly against `lifequest-int01a2` PostgreSQL 18 after the full 11-test Live E2E suite:

| Audit Check | Result | Notes |
|---|---:|---|
| `XP_RECONCILIATION_MISMATCHES` (`UserGamification.totalXp` vs `SUM(XpTransaction.amount)`) | **`0`** | 100% ledger match across all 173 accounts |
| `COIN_RECONCILIATION_MISMATCHES` (`UserGamification.coinBalance` vs `SUM(CoinTransaction.amount)`) | **`0`** | 100% ledger match across all 173 accounts |
| `DUPLICATE_EXECUTION_XP_REWARDS` | **`0`** | Zero double-rewarded executions |
| `DUPLICATE_EXECUTION_COIN_REWARDS` | **`0`** | Zero double-rewarded executions |
| `STREAK_INTEGRITY_VIOLATIONS` (`currentCount < 0` or `longestCount < currentCount`) | **`0`** | 100% streak integrity |
| `LEVEL_FORMULA_MISMATCHES` (`level <> FLOOR(totalXp / 100) + 1`) | `2` (legacy test fixture) | Both rows are `jobtest_1795701462113.{1,2}@example.com` seeded via raw Prisma insert by `notificationsAndJobs.test.mjs` on 2026-11-26 (`totalXp=100, level=1`). **0 mismatches** across all INT-02B.2 & INT-02C users. |

---

## 4. Visual Evidence Inventory (`docs/integration/screenshots/int02c/`)

1. [01-habit-create.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/01-habit-create.png)
2. [02-habit-list.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/02-habit-list.png)
3. [03-habit-completed-and-stats.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/03-habit-completed-and-stats.png)
4. [04-habit-detail.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/04-habit-detail.png)
5. [05-calendar-month.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/05-calendar-month.png)
6. [06-calendar-week.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/06-calendar-week.png)
7. [07-calendar-day.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/07-calendar-day.png)
8. [08-calendar-agenda.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/08-calendar-agenda.png)
9. [09-streak-display.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/09-streak-display.png)
