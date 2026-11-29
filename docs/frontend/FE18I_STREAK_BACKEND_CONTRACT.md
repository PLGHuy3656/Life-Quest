# LIFEQUEST — FE-18I: PERSONAL & SOCIAL STREAK BACKEND CONTRACT

**Date:** 2026-11-29  
**Backend Reference (READ-ONLY):** `D:\Development\LifeQuest_Integration\backend` (`streaksService.js`, `streakJobs.js`, `duosService.js`, `duoJobs.js`, `executionsService.js`)

---

## 1. Personal Streak — Current Backend vs FE-18I Target Rule Gap

| Dimension | Current Backend (`streaksService.js` + `streakJobs.js`) | FE-18I Approved Product Rule | Backend Work Needed |
| :--- | :--- | :--- | :--- |
| **Qualification** | **ANY** single completed `QuestExecution` qualifies the day (`executionsService.js:331`). | **ALL** Tasks due today completed on time (`completedAt <= dueAt`) **AND** **ALL** Habits scheduled today checked in on time. | Replace single-execution trigger with end-of-day / completion-time evaluator checking all due Tasks & scheduled Habits for `businessDayKey`. |
| **Late Completion** | Any completion on a later day starts/continues that day's streak. | Late completions (`completedAt > dueAt`) MUST NOT retroactively qualify a missed day without an approved recovery rule. | Compare `execution.completedAt <= quest.dueAt` strictly. |
| **Neutral Day** | Missing any completion resets streak (or consumes `STREAK_FREEZE`). | `0` due Tasks & `0` scheduled Habits → **NEUTRAL DAY** (preserve streak, do not increment, do not reset, do not consume Freeze). | Add explicit `NEUTRAL` check in `runStreakDailyResetJob` before Freeze/Reset. |
| **7-Day History** | Only `currentCount`, `longestCount`, `lastQualifiedDate` stored on `Streak`. | 7-day history with per-day status (`MAINTAINED | AT_RISK | LOST | NEUTRAL`) and `tasksDone/tasksDue`, `habitsDone/habitsDue`. | Add `PersonalStreakDayLog` table + `GET /api/v1/streaks/personal/summary`. |

---

## 2. Social Streak (TASK-Only) — Required Backend Contract

- **Endpoint:** `POST /api/v1/conversations/:conversationId/shared-task-completions`
  - **Request:** `{ taskExecutionId: string }` (NEVER accept `completed: true` from client!).
  - **Server Verification:**
    1. Sender is an active eligible member of `conversationId` and not blocked.
    2. `taskExecutionId` belongs to `senderId`, its parent `Quest` is a **Task** (not Habit/Quest-Goal), and `execution.status === 'COMPLETED'`.
    3. `execution.completedAt` falls inside `conversation.timezone` (`Asia/Ho_Chi_Minh`) current `businessDayKey`.
    4. Idempotent unique constraint on `(conversationId, senderId, businessDayKey)` for streak qualification (max 1/member/day).
  - **Safe Summary Projection:** Returns `{ eventId, sourceTaskId, publicSummaryTitle, businessDayKey, verificationStatus: 'SERVER_VERIFIED' }` — NEVER leaks private Task description or `PRIVATE` `QuestProof` images.
- **Thresholds & Evaluation:**
  - `DUO`: `qualifiedDistinctMembers >= 2` (`2/2`).
  - `GROUP` (3+): `qualifiedDistinctMembers >= Math.ceil(activeEligibleMembers / 2)` (`3→2`, `4→2`, `5→3`).
  - **Membership Changes:** Snapshot `eligibleMemberIds` per `SocialStreakDayRecord` so joining/leaving never rewrites past daily outcomes.

---

## 3. Remaining Product Decisions Before Live Backend Migration

1. Confirm whether `STREAK_FREEZE` in `UserInventory` continues to protect **Personal Streak** when a scheduled day is missed (while remaining disabled for **Social Streak**).
2. Confirm exact Group timezone editability (fixed to creator's timezone at creation vs configurable by Group Owner with next-day effective date).
3. Confirm whether uncompleted Tasks with `dueAt = null` (unscheduled backlog tasks) are excluded from Personal Streak daily requirements (recommended: **YES**, only tasks explicitly due/scheduled for `businessDayKey` count).
