# INT-01B — Profile & Friends Backend Contract Matrix

**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync @ 73f947e`)  
**Backend Base:** `/api/v1` (`lifequest-int01a2-backend-1` on `127.0.0.1:3000`)

## 1. Users / Profile Endpoints (`usersRoute.js`, `usersService.js`, `usersValidation.js`)

| Operation | Method & URL | Auth | Request / Validation | Response Envelope | Error Codes | Frontend Adapter & Status |
| --- | --- | --- | --- | --- | --- | --- |
| **Get current user** | `GET /api/v1/users/me` | `authenticate` | — | `{ success: true, data: { id, email, username, status, profile, ... } }` | `401`, `404 USER_NOT_FOUND` | `usersApi.getMe()` — **LIVE_VERIFIED** |
| **Update profile** | `PATCH /api/v1/users/me` | `authenticate` | `{ displayName?, bio?, title? }` (Joi `min(1)`, `unknown(false)`) | `{ success: true, data: UserProfile }` | `400`, `401`, `404` | `usersApi.updateMe()` — **LIVE_VERIFIED** |
| **Get public profile** | `GET /api/v1/users/:userId` | Public | `:userId` UUID | `{ success: true, data: { id, username, profile } }` | `400`, `404 USER_NOT_FOUND` | `usersApi.getUserById()` — **ADAPTER_READY** (FE route still uses slug-based preview fixtures) |

## 2. Friends & Blocking Endpoints (`friendsRoute.js`, `friendsService.js`, `friendsValidation.js`)

| Operation | Method & URL | Auth | Request / Validation | Response / DB Behavior | Error Codes | Frontend Adapter & Status |
| --- | --- | --- | --- | --- | --- | --- |
| **Friends list** | `GET /api/v1/friends` | `authenticate` | — | `AcceptedFriendRecord[]` (`ACCEPTED` friendships) | `401` | `friendsApi.listFriends()` — **LIVE_VERIFIED** |
| **User search** | `GET /api/v1/friends/search?q=` | `authenticate` | `q` min 1 char | `FriendSearchResult[]` (searches `username` + `displayName`, excludes blocked users, attaches `relationshipStatus` + `friendshipId`) | `400`, `401` | `friendsApi.searchUsers()` — **LIVE_VERIFIED** |
| **Incoming / Outgoing requests** | `GET /api/v1/friend-requests?type=incoming\|outgoing` | `authenticate` | `type` enum | `FriendRequestRecord[]` (`PENDING`) | `400`, `401` | `friendsApi.listRequests()` — **LIVE_VERIFIED** |
| **Send request** | `POST /api/v1/friend-requests` | `authenticate` | `{ receiverId: uuid }` | Creates/reopens `PENDING` under `withPairLock`, emits `FRIEND_REQUEST_SENT` | `400 SELF_REQUEST_NOT_ALLOWED / ALREADY_FRIENDS / REQUEST_ALREADY_PENDING`, `403 BLOCKED_RELATIONSHIP` | `friendsApi.sendRequest()` — **LIVE_VERIFIED** |
| **Accept request** | `POST /api/v1/friend-requests/:requestId/accept` | `authenticate` (`receiverId === req.user.id`) | `:requestId` UUID | Updates `status = ACCEPTED`, emits `FRIEND_REQUEST_ACCEPTED` | `404 REQUEST_NOT_FOUND` | `friendsApi.acceptRequest()` — **LIVE_VERIFIED** |
| **Reject request** | `POST /api/v1/friend-requests/:requestId/reject` | `authenticate` (`receiverId === req.user.id`) | `:requestId` UUID | Updates `status = DECLINED` | `404 REQUEST_NOT_FOUND` | `friendsApi.rejectRequest()` — **LIVE_VERIFIED** |
| **Remove friend** | `DELETE /api/v1/friends/:friendId` | `authenticate` | `:friendId` UUID | Deletes `ACCEPTED` friendship row | `404 FRIENDSHIP_NOT_FOUND` | `friendsApi.removeFriend()` — **LIVE_VERIFIED** |
| **Block user** | `POST /api/v1/friends/:friendId/block` | `authenticate` | `:friendId` UUID | Upserts `status = BLOCKED` (`requesterId = blocker`) | `400 CANNOT_BLOCK_SELF` | `friendsApi.blockUser()` — **LIVE_VERIFIED** |
| **Send poke** | `POST /api/v1/pokes` | `authenticate` | `{ receiverId: uuid }` | Creates Poke (60m cooldown, friends-only) | `400`, `403 NOT_FRIENDS`, `429 POKE_COOLDOWN` | `friendsApi.sendPoke()` — **ADAPTER_READY** |
| **Cancel outgoing request** | *Missing on Backend* | — | — | Not implemented (`DELETE /friend-requests/:id` absent) | `404` | Disabled in live mode with honest notice |
| **Blocked users list** | *Missing on Backend* | — | — | Not implemented (`GET /friends/blocked` absent) | `404` | Returns `[]` in live mode with honest notice |
| **Unblock user** | *Missing on Backend* | — | — | Not implemented (`DELETE /friends/:id/block` absent) | `404` | Returns honest unsupported message in live mode |

## Bổ sung checkpoint 30/11/2026

Xem [API Friends đã nối](INT01B_FRIENDS_CONTRIBUTOR_API_INTEGRATION.md), [kết quả regression mới](INT01B_FULL_REGRESSION_RESULTS.md) và [hàng rào môi trường test](INT01B_TEST_ENVIRONMENT_ISOLATION.md). Báo cáo cũ ở trên giữ làm bằng chứng lịch sử. Các mục còn mở được theo dõi trong [ma trận Backend cập nhật](INT01B_UPDATED_BACKEND_GAP_MATRIX.csv).
