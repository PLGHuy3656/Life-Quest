# INT-01B — Live Two-Account QA & Session Isolation Report

**Date:** 2026-11-29  
**Backend Runtime:** `lifequest-int01a2-backend-1` (`127.0.0.1:3000`) + `lifequest-int01a2-postgres-1` (`healthy`)  
**Test Accounts:** Temporary unique accounts `int01ba<ts>` (Account A) and `int01bb<ts>` (Account B) — no credentials or tokens recorded.

---

## 1. Two-Account Live API Matrix (Cases A–J)

| Case | Scenario | Result | Observed Evidence |
| --- | --- | --- | --- |
| **A** | Account A searches for B | **PASS** | `GET /friends/search?q=<uB>` returned B with `relationshipStatus: NONE` |
| **B** | A sends friend request to B | **PASS** | `POST /friend-requests` returned `201`, `status: PENDING` |
| **C** | B receives incoming request | **PASS** | `GET /friend-requests?type=incoming` returned `count: 1` |
| **D** | B accepts request | **PASS** | `POST /friend-requests/:id/accept` returned `200`, `status: ACCEPTED` |
| **E** | A and B see each other as friends | **PASS** | `GET /friends` for A & B reflected mutual friendship |
| **F** | A removes friendship | **PASS** | `DELETE /friends/:idB` returned `200`, `remainingCount: 0` |
| **G** | A blocks B | **PASS** | `POST /friends/:idB/block` returned `200`, `status: BLOCKED` |
| **H** | B cannot send friend request to A & search hides A | **PASS** | `POST /friend-requests` returned `403 BLOCKED_RELATIONSHIP`; `GET /friends/search?q=<uA>` returned `0` matches (`aHiddenFromSearch=True`) |
| **I** | A unblocks B | **BLOCKED** | `DELETE /friends/:idB/block` returned `404` — Backend lacks unblock & blocked-list endpoints |
| **J** | Logout / switch accounts does not leak cached data | **PASS** | `e2e-live/auth-profile-settings.live.spec.ts` (`36.9s` PASS) + `useAuthStore.clearSession()` / `queryClient.clear()` / `sessionGeneration` |

---

## 2. Automated Test Distinction

- **Contract & Adapter Tests (`friendsLiveAdapter.test.ts`):** **3/3 passed** (mocked `fetch` verifying URLs, status mapping, user-scoped keys, `sessionGeneration`).
- **Mocked Component & E2E Tests:** `e2e/friends.spec.ts` (running after final edit) + full Vitest suite (running after final edit).
- **Live Backend E2E:** `e2e-live/auth-profile-settings.live.spec.ts` **1/1 passed** (`36.9s`); `e2e-live/friends-social.live.spec.ts` failed (`7.5s`) because that legacy spec expects `LiveFriendsPanel` directly on the old `/profile` right column rather than inside FE-19E's `/profile` Friends tab or `/friends`.

## Bổ sung checkpoint 30/11/2026

Xem [API Friends đã nối](INT01B_FRIENDS_CONTRIBUTOR_API_INTEGRATION.md), [kết quả regression mới](INT01B_FULL_REGRESSION_RESULTS.md) và [hàng rào môi trường test](INT01B_TEST_ENVIRONMENT_ISOLATION.md). Báo cáo cũ ở trên giữ làm bằng chứng lịch sử. Các mục còn mở được theo dõi trong [ma trận Backend cập nhật](INT01B_UPDATED_BACKEND_GAP_MATRIX.csv).

### Ca Friends INT-01B với PostgreSQL

Ca focused `INT-01B: three-account Friends lifecycle and account isolation` đạt 1/1. A tìm B, gửi/hủy lời mời, B tải lại không thấy lời mời. B từ chối một lời mời mới rồi chấp nhận lời mời kế tiếp. Hai bên thấy danh sách đã kết bạn. A mở được hồ sơ live của B, hủy kết bạn và chặn lại từ kết quả tìm kiếm. B nhận 403 khi gửi lời mời bị cấm. C nhận danh sách block rỗng và 404 khi cố bỏ chặn thay A. Đổi tài khoản A → C → A trên cùng browser không hiện dữ liệu tài khoản trước. Bỏ chặn và reload giữ danh sách rỗng. Truy vấn DB đã xác minh ghi `DECLINED`, `blockedAt IS NULL` và `acceptedAt IS NULL`.
