# INT-02E — Friends Live Integration Report

**Checkpoint:** `INT-02E` (LOCAL-ONLY Integration)  
**Status:** Implemented & Verified (`100%` automated gates green)

---

## 1. Scope & Modified Files

### Backend (Zero Schema Migrations)
- `backend/src/modules/friends/friendsRepository.js`:
  - Added `findBlockedUserIds(userId)` for bidirectional block enforcement.
  - Hardened `searchUsers(queryText, currentUserId)` to search only `username` and `profile.displayName` (removed `email` filter to prevent email enumeration), hide blocked users, and attach `relationshipStatus` + `friendshipId`.
  - Added `withPairLock(userId1, userId2, callback)` using canonical sorted `pg_advisory_xact_lock(hashtext('friendship:' || minId || ':' || maxId))`.
  - Added `createBlockedFriendship(requesterId, receiverId)` so blocking a non-friend creates `status = 'BLOCKED'` instead of `PENDING`.
- `backend/src/modules/friends/friendsService.js`:
  - Wrapped `sendFriendRequest` inside `withPairLock` and emitted `FRIEND_REQUEST_SENT` strictly after commit.
  - Fixed `blockUser` to call `createBlockedFriendship` when no prior relationship exists.

### Frontend (Approved `/profile` Layout Preserved)
- `front-end/src/services/api/friendsApi.ts` (NEW) — Typed client for discovery, friends, requests, remove, block, and poke.
- `front-end/src/hooks/useFriendsData.ts` (NEW) — Account-scoped TanStack Query hooks (`['friends', userKey, ...]`) with coordinated invalidation of friends, social feed, and notifications.
- `front-end/src/features/profile/LiveFriendsPanel.tsx` & `.module.css` (NEW) — Mounted in the existing right column of `ProfileBoundaryPage.tsx` when authenticated:
  - Debounced (300ms) server-side user search (`@username` / display name) with relationship badges (`Kết bạn`, `Đã gửi`, `Chấp nhận`, `Bạn bè`).
  - `Bạn bè (N)` and `Lời mời (N)` tabs (incoming Accept/Reject + outgoing pending list).
  - Accepted friend actions: **Poke** (with honest 60-minute `429` cooldown feedback), **Hủy kết bạn**, and **Chặn**.
- `front-end/src/features/profile/ProfileBoundaryPage.tsx` — Displays real accepted friend count (`N Bạn bè`) and mounts `<LiveFriendsPanel />` when authenticated (preserving unauthenticated preview).

---

## 2. Verified Concurrency & Lifecycle Guarantees

- Simultaneous `A -> B` and `B -> A` friend requests: **`[201, 400]`** (1 created, 1 rejected with `REQUEST_ALREADY_PENDING`, `0` duplicate bidirectional rows in PostgreSQL).
- Self-request (`400`), unauthorized accept by User C (`404`), repeated accept (`404`), self-poke (`400`), non-friend poke (`403`), repeat poke within 60m (`429 POKE_COOLDOWN`).
- Visual evidence: [01-user-search.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02e/01-user-search.png), [02-outgoing-request.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02e/02-outgoing-request.png), [03-incoming-request.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02e/03-incoming-request.png), [04-friends-list-accepted.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02e/04-friends-list-accepted.png).
