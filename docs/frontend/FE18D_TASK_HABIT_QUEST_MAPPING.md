# LIFEQUEST — FE-18D: TASK / HABIT / QUEST → CHALLENGE MAPPING

**Date:** 2026-11-29  
**Scope:** Exact Backend vs Frontend mapping of how Tasks, Habits, and Quests feed (or do not feed) Challenges and Duos.

---

## 1. Core Architectural Fact (CRITICAL)

In LifeQuest's actual Prisma schema (`backend/prisma/schema.prisma:249-343`), **Task, Habit, and Quest are unified under `Quest` + `QuestSchedule` + `QuestExecution` + `FocusSession`**, with `Goal` and `Milestone` as parent hierarchy:
- **One-time Task** = `Quest` with `QuestSchedule.scheduleType = ONE_TIME` (or no schedule).
- **Recurring Habit** = `Quest` with `QuestSchedule.scheduleType = RECURRING` (`recurrenceRule` JSON).
- **Focus Activity** = `Quest` (`type = FOCUS`) + `QuestExecution` + `FocusSession`.
- **Epic / Multi-step Quest** = `Goal` → `Milestone[]` → `Quest[]`.

**CRITICAL FINDING:** Selecting a target in the FE-18C Create Challenge Wizard (`TASK_COUNT`, `FOCUS_MINUTES`, `STREAK_DAYS`) **does NOT create a linked `Quest`, `QuestSchedule`, or `StreakRule`**, and completing a `QuestExecution` in Backend **does NOT update `ChallengeMember.progress`**.

---

## 2. Source-by-Source Validation Matrix

### A. TASK (`Quest` + `QuestExecution`)

| Requirement | Status | Exact Evidence |
| :--- | :--- | :--- |
| Completing selected tasks | `UNSUPPORTED` | `Challenge.conditionConfig` is unstructured JSON (`schema.prisma:603`); no FK or listener links specific `questId`s to a `Challenge`. |
| Completing qualifying task counts | `FRONTEND DEMO ONLY` | FE-18C Wizard offers `TASK_COUNT`, but Backend never increments `ChallengeMember.progress` on `executionsService.completeExecution`. |
| Duplicate completion prevention | `SUPPORTED BY BACKEND` (for `QuestExecution` itself) | `executionsService.js:280-318` uses `pg_advisory_xact_lock` + atomic `completeExecutionAtomically` (`409 QUEST_ALREADY_COMPLETED`). |
| Reopened or deleted tasks | `PARTIAL` | `Quest` supports `deletedAt` soft-delete (`schema.prisma:271`), and `QuestExecution` cannot transition out of `COMPLETED`, so a completed execution cannot be reopened. However, Challenge has no rollback/recalc if a quest is deleted. |
| Task ownership & evidence privacy | `SUPPORTED BY BACKEND` (on `QuestProof`) / `FRONTEND DEMO ONLY` (on Challenge) | `QuestProof.visibility` defaults to `PRIVATE` (`schema.prisma:369`). Challenge API exposes only `ChallengeMember.progress` (numeric) — never `Quest.title` or `QuestProof`. |

### B. HABIT (`Quest` + `QuestSchedule[RECURRING]` + `Streak`)

| Requirement | Status | Exact Evidence |
| :--- | :--- | :--- |
| Habit check-in | `SUPPORTED BY BACKEND` (standalone) / `UNSUPPORTED` (for Challenge) | `executionsService.js:294-308` enforces 1 completion per occurrence date (`formatOccurrenceDateKey(ref, tz)`). |
| Daily qualification | `SUPPORTED BY BACKEND` (Personal & Duo) / `FRONTEND DEMO ONLY` (Group) | `streaksService.js:178-198` (`recordQualifyingCompletion`); `duoJobs.js:7-37` (`didMemberQualifyOnDay`). |
| Missed day | `SUPPORTED BY BACKEND` (Personal & Duo) | `streakJobs.js:52-153` resets or consumes `STREAK_FREEZE`; `duoJobs.js:117-136` resets `Duo.currentStreak = 0`. |
| Duplicate check-in prevention | `SUPPORTED BY BACKEND` (Personal/Habit) / `PARTIAL` (FE-18C Demo) | Backend `streaksService.js:139` (`if (diffDays <= 0) return`). FE-18C `recordDemoCheckIn` lacks a same-day block for `STREAK_DAYS` `currentValue`. |
| Habit timezone & streak rules | `SUPPORTED BY BACKEND` | `UserSettings.timezone` (`streaksService.js:119`) + `businessDay.js` (`Asia/Ho_Chi_Minh` default for cron jobs). |

### C. QUEST (`Goal` / `Milestone` / `Quest`)

| Requirement | Status | Exact Evidence |
| :--- | :--- | :--- |
| Quest milestones | `SUPPORTED BY BACKEND` (standalone) / `UNSUPPORTED` (for Challenge) | `Milestone` (`schema.prisma:231-247`) has no relation to `Challenge` or `Duo`. |
| Quest completion | `SUPPORTED BY BACKEND` (standalone) / `UNSUPPORTED` (for Challenge) | Completing a `QuestExecution` awards XP/Coins (`executionsService.js:326-328`) and updates `Streak` (`:331`), but emits no Challenge progress event. |
| Shared or individual Quest progress | `UNSUPPORTED` | `Goal` and `Quest` are strictly single-owner (`userId` FK). Shared collaborative quests do not exist in Backend yet. |
| Duplicate milestone rewards | `SUPPORTED BY BACKEND` | `XpTransaction.idempotencyKey` and `CoinTransaction.idempotencyKey` (`@unique`, `schema.prisma:383,397`) prevent duplicate payouts. |
| Quest cancellation & failure | `PARTIAL` | `ExecutionStatus` supports `SKIPPED` & `ABANDONED` (`executionsService.js:344-368`), but neither triggers Challenge failure/recalculation. |

---

## 3. Recommended Contract Bridge (For Future Backend Integration)

To turn FE-18C Wizard targets into real Backend-measured progress without leaking private data:
1. Standardize `Challenge.conditionType` enum: `TASK_COUNT | FOCUS_MINUTES | STREAK_DAYS`.
2. Add a `ChallengeProgressEvent` ledger table `(challengeId, userId, sourceExecutionId, delta, createdAt)` with `@@unique([challengeId, sourceExecutionId])` for idempotent, auditable progress increments.
3. Emit an internal `EXECUTION_COMPLETED` event from `executionsService.js:332` containing `{ userId, executionId, questType, durationSeconds, completedAt }` — listener updates all `ACTIVE` challenges for `userId` where `startAt <= completedAt <= endAt`.
4. Never expose `sourceExecutionId` or `Quest.title` in `GET /challenges/:id` or `/leaderboard` — only aggregate `ChallengeMember.progress`.
