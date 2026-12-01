# INT-01B — Friends Live Integration Report

**Date:** 2026-11-29  
**Classification:** **`PARTIALLY_LIVE`** *(All Backend-supported operations live-verified; `cancelRequest`, `blockedList`, and `unblockUser` honestly disabled/blocked on missing Backend endpoints).*

---

## 1. Changes Implemented

- [friendsLiveAdapter.ts](file:///D:/Development/LifeQuest_Integration/front-end/src/features/friends/friendsLiveAdapter.ts) *(NEW)*: Maps `AcceptedFriendRecord`, `FriendRequestRecord`, and `FriendSearchResult` into `LiveFriendDirectoryPerson` with normalized user IDs, `requestId`, `friendshipId`, and relationship statuses (`FRIEND`, `PENDING_IN`, `PENDING_OUT`, `NON_FRIEND`).
- [FriendsHubPage.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/friends/FriendsHubPage.tsx):
  - Added live mode (`isLiveMode = isAuthenticated && !isMockSession`) wired to `useFriendsQuery()`, `useFriendRequestsQuery('incoming')`, `useFriendRequestsQuery('outgoing')`, `useFriendSearchQuery(debouncedQuery)`, and `useFriendMutations()`.
  - Live mutations (`sendRequest`, `acceptRequest`, `declineRequest`, `unfriend`, `blockUser`) invalidate `['friends', userKey]`, `['social', userKey]`, and `['notifications', userKey]`.
  - Header pill displays `"Kết nối trực tiếp · Backend API"` in live mode.
  - Unsupported Backend actions (`cancelRequest` and `unblockUser` / `blockedPeople`) are honestly disabled / surfaced with explicit messages rather than faking success.
  - Unauthenticated / mock preview mode retains `useFriendsStore` fixtures so all FE-16C preview UX and `e2e/friends.spec.ts` remain green.
- [friendsLiveAdapter.test.ts](file:///D:/Development/LifeQuest_Integration/front-end/src/features/friends/friendsLiveAdapter.test.ts) *(NEW)*: Contract & adapter unit tests (`3/3` passed).

---

## 2. Notification Synchronization

- Accepting, rejecting, or sending requests triggers `invalidateAll()` on `['friends', userKey]`, `['social', userKey]`, and `['notifications', userKey]`.
- Notification unread counts refresh via `useNotificationUnreadCount` (`45s` foreground polling + window focus + query invalidation; no WebSocket push claimed).

## Bổ sung checkpoint 30/11/2026

Xem [API Friends đã nối](INT01B_FRIENDS_CONTRIBUTOR_API_INTEGRATION.md), [kết quả regression mới](INT01B_FULL_REGRESSION_RESULTS.md) và [hàng rào môi trường test](INT01B_TEST_ENVIRONMENT_ISOLATION.md). Báo cáo cũ ở trên giữ làm bằng chứng lịch sử. Các mục còn mở được theo dõi trong [ma trận Backend cập nhật](INT01B_UPDATED_BACKEND_GAP_MATRIX.csv).
