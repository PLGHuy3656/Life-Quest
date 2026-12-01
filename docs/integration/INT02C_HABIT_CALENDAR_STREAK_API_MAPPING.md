# INT-02C — Habit, Journey Calendar & Streak API Mapping

**Checkpoint:** `INT-02C` (LOCAL-ONLY Integration)  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`, `HEAD=c350227`, `MERGE_HEAD=c85d8a4`)  
**Schema Migrations Added:** `0` (`11/11` existing Prisma migrations, `0` drift)

---

## 1. Habit Domain Representation & Honest Limitation

### Actual Database & Domain Model
Prisma (`backend/prisma/schema.prisma`) contains **no dedicated `Habit` table**, and `QuestType` contains only `SIMPLE | CHECKLIST | DURATION | COUNT`.

In INT-02C, Habits are mapped onto the existing sanctioned domain:
- **`Quest`** (`type: 'SIMPLE'`, `priority: 3` LOW -> `10 XP / 5 Coin` under Reward Policy V1)
- **`QuestSchedule`** (`scheduleType: 'RECURRING'`, `recurrenceRule: { frequency: 'DAILY' | 'WEEKLY', interval, daysOfWeek?, timeOfDay? }`, `timezone`, `startAt`, `endAt?`, `isActive`)
- **`QuestExecution`** (per-occurrence execution record with idempotent completion & server-authoritative reward payout)

### Domain Distinction Limitation (Reported Transparently)
Because ordinary recurring Tasks and Habits both use `Quest` + `RECURRING` `QuestSchedule` without a dedicated `HABIT` discriminator column or enum value, **the current database schema cannot unambiguously distinguish a Habit from an ordinary recurring Task at the database level without a schema migration**.
- Accordingly, INT-02C **does not override or branch ordinary recurring Task rewards** in `rewardPolicy.js`.
- Habits created from `HabitsPage.tsx` default to `priority: 3` (LOW), which deterministically yields **10 XP / 5 Coin** per completed occurrence through the unchanged Reward Policy V1 (`LOW: 10 XP / 5 Coin`, `MEDIUM: 20 XP / 10 Coin`, `HIGH: 30 XP / 15 Coin`).
- Any future Habit-specific reward policy or Habit-only database invariant requires an explicit schema migration in a later checkpoint.

---

## 2. Backend API Contract Mapping

| Domain | Method & Endpoint | Auth | Request / Query | Response / Side Effects | Frontend Consumer |
|---|---|---|---|---|---|
| **Habit / Quest** | `GET /api/v1/quests` | Bearer | `status`, `priority`, `goalId`, `limit` | User-scoped quests | `useWorkQuestsQuery` |
| **Habit / Quest** | `POST /api/v1/quests` | Bearer | `{ title, description?, type: 'SIMPLE', priority: 3 }` | Creates quest (`201`) with server-locked Reward Policy V1 | `HabitsPage.tsx` |
| **Habit / Quest** | `PATCH /api/v1/quests/:id` | Bearer | `{ title?, description?, status?, isPinned? }` | Updates quest (`200`), priority-locked | `HabitsPage.tsx` |
| **Habit / Quest** | `DELETE /api/v1/quests/:id` | Bearer | — | Deletes user-owned quest (`200`) | `HabitsPage.tsx` |
| **Schedules (New Batch)** | `GET /api/v1/schedules` | Bearer | `scheduleType?` (`ONE_TIME`\|`RECURRING`), `isActive?` (`true`\|`false`), `includeArchived?` (`true`\|`false`) | Single user-scoped query returning schedules with `quest` included (eliminates N+1 calendar fetch) | `schedulesApi.listAll`, `useUserSchedulesQuery`, `HabitsPage.tsx`, `CalendarPage.tsx` |
| **Schedules** | `POST /api/v1/quests/:questId/schedules` | Bearer | `{ scheduleType, timezone, startAt, endAt?, recurrenceRule?, isActive? }` | Creates schedule (`201`) | `useScheduleMutations` |
| **Schedules** | `PATCH /api/v1/schedules/:id` | Bearer | `{ isActive?, startAt?, endAt?, timezone?, recurrenceRule? }` | Toggles active/inactive or edits recurrence (`200`) | `HabitsPage.tsx` |
| **Executions** | `GET /api/v1/executions` | Bearer | `startDate?`, `endDate?`, `questId?`, `status?` | Filters by `OR: [scheduledAt, startedAt, completedAt]` | `useTaskExecutionsQuery` |
| **Executions** | `POST /api/v1/executions` | Bearer | `{ questId, scheduleId?, scheduledAt?, startImmediately? }` | Transaction + `pg_advisory_xact_lock('quest_exec:' + questId)`. Rejects inactive schedules (`400 SCHEDULE_INACTIVE`), invalid dates/weekdays (`400 INVALID_OCCURRENCE_DATE`), duplicate active/completed occurrences (`409`) | `HabitsPage.tsx`, `TaskDetailPage.tsx` |
| **Executions** | `POST /api/v1/executions/:id/complete` | Bearer | `{ actualDurationSeconds?, actualCount?, notes? }` | Atomic tx + `pg_advisory_xact_lock`: marks `COMPLETED`, runs `awardRewards`, records `XpTransaction`/`CoinTransaction`, calls `streaksService.recordQualifyingCompletion(userId, completedAt, tx)` | `HabitsPage.tsx`, `TaskDetailPage.tsx` |
| **Streaks** | `GET /api/v1/streaks` | Bearer | — | Returns user streaks enriched with `isQualifiedToday`, `isAtRisk`, `freezeCount`, `timezone` | `streaksApi.list`, `useStreaksQuery`, `PlayerStatsRail.tsx`, `ProfileBoundaryPage.tsx` |
| **Streaks** | `GET /api/v1/streak-rules` | Bearer | — | Returns active streak rules | `streaksApi.listRules` |
| **Today** | `GET /api/v1/today` | Bearer | — | Returns real PostgreSQL `streak: { currentCount, longestCount, freezeCount, isAtRisk }` (replaced hardcoded `0/0`) | `useTodayQuery`, `PlayerStatsRail.tsx`, `DashboardPage.tsx` |

---

## 3. Query Key & Cache Invalidation Map (Account-Scoped)

All React Query keys are scoped by authenticated user (`userKey`) to guarantee zero cross-account cache leakage:
- `['work', 'allSchedules', userKey, params]`
- `['streaks', 'me', userKey]`
- `['today', userKey]`
- `['gamification', 'me', userKey]`
- `['calendar', ... , userKey]`

Completing any Habit or Task occurrence invalidates `['work', 'allSchedules']`, `['work', 'executions']`, `['streaks', 'me']`, `['today']`, and `['gamification', 'me']`, updating XP, Coin, Level, Streak, Habit dots, and Calendar state **immediately without page reload**.
