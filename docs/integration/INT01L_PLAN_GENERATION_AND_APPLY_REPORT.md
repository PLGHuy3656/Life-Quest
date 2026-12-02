# INT-01L — Plan Generation & Atomic Apply Plan Report

## 1. Strict Schema Validation (`backend/src/modules/ai-plans/aiPlanSchema.js`)
- Treats all LLM output and user draft edits as **untrusted input**.
- Enforces bounds: `timeframeDays` (`1..365`), `dailyAvailableMinutes` (`5..1440`), `milestones` (`1..8`), `quests` per milestone (`1..10`, total `<= 40`), valid `QuestType` (`SIMPLE|QUANTITY|DURATION|PROGRESS|FOCUS`), valid `ScheduleType` (`ONE_TIME|RECURRING`), valid `priority` (`1..3`).
- **Authoritative Reward Policy:** Strips any AI-supplied or client-forged `xpReward`/`coinReward` and computes rewards strictly via `resolveDefaultTaskRewards(priority)` (`P1=30 XP/15 Coin`, `P2=20 XP/10 Coin`, `P3=10 XP/5 Coin`).

## 2. Atomic & Idempotent Apply Plan (`POST /api/v1/ai-plans/:planId/apply` & `/accept`)
- Executes inside a single `prisma.$transaction`:
  1. **Atomic CAS Claim:** `tx.aiPlan.updateMany({ where: { id: planId, userId, status: { in: ['DRAFT', 'ACCEPTED'] } }, data: { status: 'APPLIED' } })` prevents duplicate creation under retries or concurrent double-clicks.
  2. **Goal Creation:** Creates `Goal` with valid `startDate < dueDate` (`status: 'ACTIVE'`).
  3. **Milestones & Quests:** Creates `Milestone` (`status: 'ACTIVE'`) and `Quest` (`status: 'ACTIVE'`, authoritative `xpReward`/`coinReward`, `startAt < dueAt`).
  4. **Calendar & Habit Scheduling:** Creates `QuestSchedule` (`RECURRING` daily/weekly for habits, `ONE_TIME` for tasks, `timezone: 'Asia/Ho_Chi_Minh'`, `isActive: true`) so applied items immediately surface across **Task, Habit, Quest, Calendar, and Today**.
  5. **Idempotent Replay:** Re-calling `/apply` on an `APPLIED` plan returns `200 { success: true, idempotentReplay: true, goalId, milestoneCount, questCount, scheduleCount }` with **0 duplicate rows**.
