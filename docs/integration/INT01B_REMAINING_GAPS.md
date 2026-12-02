# INT-01B — Remaining Gaps & Next Integration Slice

**Date:** 2026-11-29  
**Final INT-01B Classification:** **`PARTIALLY_LIVE`** *(All Backend-supported Profile, Friends, Private Social & Notification flows verified **3/3 LIVE_VERIFIED**; 3 Backend Friends endpoints missing and handed off to TV1).*

---

## 1. P0 / P1 / P2 Blockers Remaining in Profile & Friends

| Priority | Gap | Impact | Owner |
| --- | --- | --- | --- |
| **P1** | Missing `DELETE /api/v1/friends/:friendId/block` (unblock) & `GET /api/v1/friends/blocked` (list blocked) | Users cannot view blocked list or unblock in live mode (Case I `BLOCKED`); full spec in `INT01B_FIX_VERIFICATION_REPORT.md`. | Backend Owner (TV1) |
| **P1** | Missing `DELETE /api/v1/friend-requests/:requestId` (cancel outgoing request) | Outgoing request cancel button disabled in live mode; full spec in `INT01B_FIX_VERIFICATION_REPORT.md`. | Backend Owner (TV1) |
| **P2** | Public `/profile/:userId` UUID lookup wiring | `usersApi.getUserById` added; `ProfileBoundaryPage` peer view still uses mock slugs. | FE Integration |
| **P2** | Avatar binary upload & `HttpOnly` refresh cookie | Deferred to Media / Security checkpoint. | Backend + FE |

*(Resolved in INT-01B-FIX: `e2e-live/friends-social.live.spec.ts` repaired and **3/3 PASSED** against Docker Backend + PostgreSQL).*

---

## 2. Next Integration Slice

- **Slice 3 — Tasks, Quests & Schedules Regression (`INT-02B/C`):** Verify `WorkPage`, `TaskDetailPage`, `QuestsPage`, `QuestDetailPage`, `HabitsPage`, and `CalendarPage` against live Docker Backend (`e2e-live/productivity.live.spec.ts`, `xp-coin-sync.live.spec.ts`, `habit-calendar-streak.live.spec.ts`).

## Bổ sung checkpoint 30/11/2026

Xem [API Friends đã nối](INT01B_FRIENDS_CONTRIBUTOR_API_INTEGRATION.md), [kết quả regression mới](INT01B_FULL_REGRESSION_RESULTS.md) và [hàng rào môi trường test](INT01B_TEST_ENVIRONMENT_ISOLATION.md). Báo cáo cũ ở trên giữ làm bằng chứng lịch sử. Các mục còn mở được theo dõi trong [ma trận Backend cập nhật](INT01B_UPDATED_BACKEND_GAP_MATRIX.csv).
