# INT-01D — Habit 4-Week Calendar & Date Proof Detail Integration

## 1. Preserved Approved Layout
Retained the approved `HabitDetailModal` Warm Companion layout without redesign: Habit/Category badges, Title & subtitle, 3 pastel stat cards (`Chuỗi hiện tại`, `Kỷ lục`, `Tuần này`), 4-week 28-cell Monday–Sunday heatmap, Linked Quest banner, and `ProofPhotoForm` check-in CTA.

## 2. Live Enhancements
- Resolved `V-07`: `Chuỗi hiện tại` (`data-testid="habit-current-streak"`) and `Kỷ lục` (`data-testid="habit-best-streak"`) now render live Backend `currentStreak` / `longestStreak` (`lượt`).
- `Tuần này` (`data-testid="habit-week-stat"`) displays authoritative `weekCompleted/weekScheduled`.
- All 28 cells in `habit-heatmap-grid` are interactive buttons: clicking any date opens `habit-date-detail-card` showing:
  - `COMPLETED`: `"Đã hoàn thành"`, completion time, recorded `+XP / +Xu`, and `<SavedProofPhoto>` (or honest fallback when no historical photo exists).
  - `INCOMPLETE` (today): directs user to `ProofPhotoForm` check-in.
  - `MISSED`: `"Đã bỏ lỡ"` with honest non-backfill note.
  - `UNSCHEDULED` / `FUTURE`: clear Vietnamese explanation.
- Visual evidence: `docs/integration/screenshots/int01d/01-habit-streak-and-date-proof.png`.
