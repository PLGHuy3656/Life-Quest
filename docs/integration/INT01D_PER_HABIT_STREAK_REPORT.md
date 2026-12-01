# INT-01D — Per-Habit Current & Best Streak Report (`V-07` Resolved)

## 1. Authoritative Semantics (`computeHabitStreaks` in `habitHistory.js`)
- **Unit:** `OCCURRENCES` (consecutive eligible scheduled occurrences for both `currentStreak` and `longestStreak`).
- **Rules:**
  1. Completing an eligible scheduled occurrence advances `currentStreak` by 1 and updates `longestStreak = max(longestStreak, currentStreak)`.
  2. A missed eligible scheduled occurrence strictly before `today` (`Asia/Ho_Chi_Minh`) resets `currentStreak = 0` while preserving `longestStreak`.
  3. Unscheduled days (e.g., Tue/Thu/Sat/Sun on a Mon/Wed/Fri Habit) do **not** break scheduled continuity.
  4. Future dates (`> today`) and today's still-open incomplete occurrence do **not** break `currentStreak`.
  5. Brand-new Habits with 0 completed occurrences honestly return `currentStreak: 0, longestStreak: 0`.
  6. Rejected exact-duplicate proofs (INT-01C.1) cannot complete an occurrence and therefore never advance `currentStreak` or `longestStreak`.

## 2. Verification
- Unit + Live Integration (`backend/tests/integration/habitStreakAndHeart.test.mjs`): Daily, Mon/Wed/Fri selected weekdays, missed-day reset, open-today continuity, honest `0/0` new Habit, and rejected duplicate proof isolation — all **PASS**.
- Browser Live E2E (`front-end/e2e-live/habit-streak-heart.live.spec.ts`): Verified `0/0` & `0/3` on Mon/Wed/Fri Habit, and `1/1` & `1/7` after valid photo check-in + reload on Daily Habit.
