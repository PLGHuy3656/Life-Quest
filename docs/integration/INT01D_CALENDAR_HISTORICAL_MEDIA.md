# INT-01D — Journey Calendar Historical Media & Thumbnail Polish

## 1. Historical Date Proof Retrieval
- `CalendarDayProofs` (`front-end/src/features/calendar/CalendarDayProofs.tsx`) queries `GET /api/v1/executions/:executionId/proofs` for any `COMPLETED` execution matching the selected `date` (today OR historical dates) in Month/Week/Day views.
- Dynamic heading: `"Ảnh minh chứng hôm nay"` for today; `"Ảnh minh chứng ngày DD/MM/YYYY"` for historical dates.
- Backend `proofsService.getProofsByExecutionId` now returns `isHabit` and `completedAt` alongside `taskTitle`, `businessDate`, and private authenticated `url`.

## 2. Thumbnail Presentation Fix (INT-01C.V.1 P2 Resolved)
- Wrapped each proof in a Warm Companion `.dayProofCard` with `.dayProofThumbWrap` (`min-height: 96px`, `aspect-ratio: 4/3`, rounded border, `#f3efe7` surface, `object-fit: contain`) so small or varied-aspect photos never collapse or distort.
- Displays Task vs Habit pill badge (`Nhiệm vụ` / `Thói quen`), title, completion time, and click-to-preview accessible lightbox dialog.
- Private proof images remain strictly owner-authenticated and are never auto-shared to Social.
- Visual evidence: `docs/integration/screenshots/int01d/02-calendar-day-proof-card.png`.
