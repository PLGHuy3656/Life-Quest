# INT-01D — Heart System Business Policy

## 1. Policy Summary (`HEART_V1`)
- **Initial / Maximum Balance (Configurable Proposed Default):** `3 / 3` (`HEART_DEFAULT_BALANCE`, `HEART_MAX_BALANCE`, aligned with existing approved `PlayerStatsRail` `DEFAULT_HEARTS = 3`). Subject to owner approval at the Activation Gate before initializing persistent Primary owner accounts.
- **Business-Day Authority:** Closed `Asia/Ho_Chi_Minh` business days strictly `< today` and strictly `>= activatedAt` date.
- **Required Daily Work Eligibility:** Distinct active non-deleted `Quest`s owned by the user that either have an active `QuestSchedule` scheduled on `D` (`isScheduledOn`), OR have no active schedule and `dueAt` on `D`. Parent `Goal`/`Milestone` wrappers are never double-counted; unscheduled Tasks (no `dueAt`, no active schedule) and Social/Album activities never trigger failure.
- **Pair-Based Deduction Rule:**
  - `EMPTY_DAY` (`requiredCount === 0`): no deduction; resets `consecutiveFailedDays = 0` (proposed policy).
  - `SUCCESS` (`completedCount >= requiredCount`): no deduction; resets `consecutiveFailedDays = 0`.
  - `FAILED` (`completedCount < requiredCount`):
    - Day 1 failed -> `consecutiveFailedDays = 1`, `heartDelta = 0`.
    - Day 2 consecutive failed -> `heartDelta = balance > 0 ? -1 : 0`, `balance = max(0, balance - 1)`, `consecutiveFailedDays = 0` (reset for next pair).
    - Day 3 failed -> `consecutiveFailedDays = 1`, `heartDelta = 0`.
    - Day 4 consecutive failed -> 2nd deduction, `consecutiveFailedDays = 0`.
- **Non-Punitive Safeguards:** Heart balance never goes negative (`>= 0`), never deducts XP/Coin/Level, and 0 Hearts never locks accounts or blocks creating Tasks/Habits. Heart purchasing, Coin-to-Heart conversion, and automatic regeneration remain out of scope.
