# INT-01D — Heart Frontend Integration

## 1. Placement & Design Preservation
- Reuses the approved `PlayerStatsRail` (`front-end/src/components/shell/PlayerStatsRail.tsx`) Heart icon, Warm Companion styling, and tooltip interaction without redesigning Dashboard or Header.
- Reads authoritative `heart` summary from `GET /api/v1/gamification/me` via `useGamificationMeQuery()`.
- Displays:
  - Live `balance` (`3` / `2` / `1` / `0`) when authenticated and loaded.
  - Neutral `—` when unauthenticated or unavailable (never fakes a full Heart balance on reload).
  - Accessible tooltip explaining `${balance}/${maxBalance} trái tim hiện có`, the two-consecutive-failed-days rule, and consecutive-failure warning (`Đã bỏ lỡ 1 ngày (thiếu thêm 1 ngày liên tiếp sẽ mất 1 tim)`) when `consecutiveFailedDays > 0`.
- Added `gamificationApi.getHeartLedger()` for future Heart history UI.
- Unit tested in `PlayerStatsRail.test.tsx` (both unauthenticated `—` and authenticated `2/3` live state) and verified live in `habit-streak-heart.live.spec.ts`.
