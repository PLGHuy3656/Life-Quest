# INT-01B-FIX — Live Friends E2E Repair & Backend Gap Handoff

**Date:** 2026-11-29  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync @ 73f947e`)  
**INT-01B Final Classification:** **`PARTIALLY_LIVE`** *(All Backend-supported Profile, Friends, Social Feed, Notifications, and Multi-Account Isolation flows are **3/3 LIVE_VERIFIED** in Playwright against Docker Backend + PostgreSQL; 3 missing Backend Friends endpoints remain honestly disabled and handed off below).*

---

## 1. Root Cause Analysis & Live E2E Repair (`friends-social.live.spec.ts`)

1. **Obsolete `live-friends-panel` assumption on `/profile`:**
   - FE-19E's Adventure Journal [ProfileBoundaryPage.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/profile/ProfileBoundaryPage.tsx) mounts `<LiveFriendsPanel />` inside the **`friends` tab** (`data-testid="profile-tab-friends"`), and renders the friend count pill as `data-testid="profile-friends-link"` (`"1 bạn bè"`).
   - **Fix:** Updated [friends-social.live.spec.ts](file:///D:/Development/LifeQuest_Integration/front-end/e2e-live/friends-social.live.spec.ts) to click `profile-tab-friends` before interacting with `live-friends-panel` / `accepted-friend-row` and assert `profile-friends-link` (`"1 bạn bè"`).
2. **Obsolete `notification-bell-btn` / `notification-unread-badge` selectors + `useNotificationsData` import:**
   - FE-19E's [DesktopHeader.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/components/shell/DesktopHeader.tsx) renders `<NotificationBellDropdown testId="header-notifications-bell-btn" />` with `data-testid="header-notifications-badge"`, and [NotificationCardRow.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/notifications/NotificationCardRow.tsx) routes clicks on `[data-testid^="notif-open-"]` inside `[data-notification-type="..."]`.
   - Also fixed `useNotificationsData.ts` (`presentNotification` → `getNotificationPresentation`) and updated [NotificationBellDropdown.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/notifications/NotificationBellDropdown.tsx) to display `LIVE` when `source === 'LIVE'`.
   - **Fix:** Updated [friends-social.live.spec.ts](file:///D:/Development/LifeQuest_Integration/front-end/e2e-live/friends-social.live.spec.ts) to scope `header-notifications-bell-btn` → `header-notifications-badge`, click `[data-notification-type="friend.request"] [data-testid^="notif-open-"]`, and keep all original assertions intact.

---

## 2. Live Two-Account & E2E Verification Results

- **Live Playwright E2E (`npx playwright test --config playwright.live.config.ts e2e-live/friends-social.live.spec.ts`):** **3/3 PASSED (`1.3m`)** against real Docker Backend (`127.0.0.1:3000`) + PostgreSQL (zero mock interception on Friends/Social scenarios):
  - `Scenario A & F` (`23.3s`): User A discovery (`username`), send friend request, outgoing tab, logout A -> login B, live notification badge `1`, click `friend.request` notification -> `/profile`, accept request, reload persistence (`1 bạn bè`), Poke + honest 60m cooldown feedback.
  - `Scenario B, C, D & E` (`36.5s`): Private `FRIENDS` feed CRUD, reactions toggle, comments, unrelated User C `403`, unfriend revocation (`403`), real `social.comment` & `social.reaction` notifications, post deletion.
  - `Scenario G` (`13.3s`): Privacy settings `PRIVATE` reload persistence, controlled feed error recovery (no mock fallback), private post cross-account isolation (A -> B).
- **Live Two-Account API Matrix (`INT01B_MULTI_ACCOUNT_QA.md`):** Cases A–H & J **PASS**; Case I (`unblock`) **BLOCKED** (`404`, missing Backend endpoint).

---

## 3. Backend Gap Handoff (TV1 Approval Required — Not Implemented)

Based on existing conventions in [friendsRoute.js](file:///D:/Development/LifeQuest_Integration/backend/src/modules/friends/friendsRoute.js), [friendsValidation.js](file:///D:/Development/LifeQuest_Integration/backend/src/modules/friends/friendsValidation.js), and [friendsService.js](file:///D:/Development/LifeQuest_Integration/backend/src/modules/friends/friendsService.js):

### Gap 1 — Cancel Outgoing Friend Request
- **Proposed Route:** `DELETE /api/v1/friend-requests/:requestId`
- **Authorization:** `authenticate`; `request.requesterId === req.user.id` AND `request.status === 'PENDING'`.
- **Validation:** `params: { requestId: Joi.string().uuid().required() }`.
- **Expected Errors:** `401` unauthenticated; `400` invalid UUID; `404 REQUEST_NOT_FOUND` (if missing, not `PENDING`, or not owned by requester).
- **DB Effects:** Delete `Friendship` row (or update to `CANCELLED` if enum extended; deleting `PENDING` row matches `removeFriend` `deleteFriendship` pattern with zero schema migration).
- **Notifications:** No new notification required (optionally mark/remove unread `friend.request` notification if desired).
- **Suggested Backend Tests:** Requester cancels `PENDING` -> `200`; Receiver or User C attempts cancel -> `404`; Cancel after `ACCEPTED` -> `404`; Re-send request after cancel -> `201`.

### Gap 2 — List Blocked Users
- **Proposed Route:** `GET /api/v1/friends/blocked`
- **Authorization:** `authenticate`; return only rows where `status === 'BLOCKED'` AND `requesterId === req.user.id` (never expose who blocked the current user!).
- **Validation:** Optional pagination query (`page`, `limit`).
- **Expected Errors:** `401` unauthenticated.
- **DB Effects:** Read-only `prisma.friendship.findMany({ where: { requesterId: userId, status: 'BLOCKED' }, include: { receiver: ... } })`.
- **Notifications:** None.
- **Suggested Backend Tests:** Blocker sees blocked user; Blocked user sees empty list (privacy symmetry); Non-blocked friends excluded.

### Gap 3 — Unblock User
- **Proposed Route:** `DELETE /api/v1/friends/:friendId/block`
- **Authorization:** `authenticate`; `existing.status === 'BLOCKED'` AND `existing.requesterId === req.user.id` (only the blocker can unblock; blocked user MUST NOT be able to unblock themselves).
- **Validation:** `params: { friendId: Joi.string().uuid().required() }` (`friendsValidation.friendIdParam`).
- **Expected Errors:** `401` unauthenticated; `400` invalid UUID; `404 BLOCKED_RELATIONSHIP_NOT_FOUND` (if not blocked or caller is `receiverId`).
- **DB Effects:** `deleteFriendship(existing.id)` (returns relationship to `NONE` cleanly without schema migration).
- **Notifications:** None (silent unblock).
- **Suggested Backend Tests:** Blocker unblocks -> `200`; Blocked user attempts unblock -> `404`; After unblock, search & new friend request succeed (`201`).

## Bổ sung checkpoint 30/11/2026

Xem [API Friends đã nối](INT01B_FRIENDS_CONTRIBUTOR_API_INTEGRATION.md), [kết quả regression mới](INT01B_FULL_REGRESSION_RESULTS.md) và [hàng rào môi trường test](INT01B_TEST_ENVIRONMENT_ISOLATION.md). Báo cáo cũ ở trên giữ làm bằng chứng lịch sử. Các mục còn mở được theo dõi trong [ma trận Backend cập nhật](INT01B_UPDATED_BACKEND_GAP_MATRIX.csv).
