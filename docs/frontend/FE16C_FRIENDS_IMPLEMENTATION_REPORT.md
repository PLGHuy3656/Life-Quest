# LIFEQUEST — FE-16C: FRIENDS & FRIEND REQUESTS IMPLEMENTATION REPORT

**Date:** 2026-11-28  
**Branch:** `fix/FE` (LOCAL-ONLY, uncommitted per FE-16C safety rules)  
**Git Baseline Commit:** `f81cd39` (`feat(frontend): implement FE-15B Experience Shop, Profile Cosmetics, Coin Wallet, and Top-Up Checkout page`)  
**Backend Repository (`D:\Development\LifeQuest_Integration`):** READ-ONLY (unmodified)

---

## 1. Design Reference & Verification Honesty

- **Claude Canvas URL (`https://claude.ai/artifact/CK868s2E91d2Qv4dyZSNTQ`) & `FE16B_FRIENDS_DESIGN_HANDOFF.md`:** Not accessible locally in this workspace/environment. No unverified board inspection is claimed.
- **Verified Local References Used:**
  - `docs/frontend/FE16A_CLAUDE_DESIGN_HANDOFF.md`
  - `docs/frontend/FE16A_FRIENDS_INTERACTION_MATRIX.md`
  - `docs/frontend/FE16A_FRIENDS_SCREEN_MATRIX.md`
  - `docs/frontend/FE16A_FRIENDS_REQUESTS_AUDIT.md`
  - Approved LifeQuest Warm Companion / Adventure Journal visual baseline (`#F5F3EE`, `#FBF7EF`, `#16324A`, `#F26B3A`, `#168C78`, Plus Jakarta Sans).

---

## 2. Files Added & Changed

### Added
- `front-end/src/stores/friendsStore.ts` — Shared Zustand store (`useFriendsStore`) coordinating Friends Hub, Profile, Messenger, and Notification previews.
- `front-end/src/features/friends/FriendsHubPage.tsx` — Friends Hub (`/friends`, `/friends/requests`, `/friends/suggestions`, `/friends?q=...`).
- `front-end/src/features/friends/FriendDialogs.tsx` — Accessible Confirmation Dialogs (Unfriend, Block), Blocked Users Management modal, Challenge Invite Preview modal (honest FE-18 boundary), and Mobile Bottom Sheet (`<= 767px`) with Escape handling and focus restoration.
- `front-end/src/features/friends/FriendsPage.module.css` — Responsive styles, Warm Companion palette, `>= 44px` mobile touch targets, reduced-motion support.
- `front-end/src/features/friends/FriendsHubPage.test.tsx` — 6 Vitest tests covering routes, search, state transitions, shared store sync, Messenger peer profile routing, notifications, and loading/error/offline states.
- `front-end/e2e/friends.spec.ts` — Playwright E2E suite + 6-viewport responsive screenshot capture.

### Modified
- `front-end/src/app/router.tsx` — Registered `/friends`, `/friends/requests`, `/friends/suggestions`.
- `front-end/src/components/shell/AppShell.tsx` — Added route titles and Fox-free workspace layout handling for `/friends/*` (no new top-level navigation item added).
- `front-end/src/components/shell/DesktopHeader.tsx` — Added `Bạn bè & Lời mời` shortcut inside the existing Profile dropdown menu.
- `front-end/src/features/profile/profileFixtures.ts` — Added `sharedGroupNames` (independent from friendship state), `isBlockerOverride` support in `projectProfileForViewer`, and aligned demo peer records (`gia-bao`, `minh-anh-peer`, `thao-vy`, `hoang-tung`, `khanh-ngan`).
- `front-end/src/features/profile/ProfileBoundaryPage.tsx` — Connected all relationship actions (`sendRequest`, `acceptRequest`, `declineRequest`, `cancelRequest`, `unfriend`, `blockUser`, `unblockUser`) to `useFriendsStore`, made Own Profile friend count navigate to `/friends`, added incoming requests shortcut to `/friends/requests`, and rendered separate `Cùng nhóm ...` group membership pill.
- `front-end/src/features/messages/ConversationDetailsPanel.tsx` — Fixed Profile shortcut bug: now navigates to the selected peer's `/profile/:slug` via `resolveProfileRouteForConversation` instead of `/profile`.
- `front-end/src/features/messages/MessagesPage.tsx` — Added `?peer=<slug>` deep-link resolution to select the matching direct conversation when navigating from Friends Hub or Profile.
- `front-end/src/features/dashboard/DashboardSheets.tsx` — Connected incoming Friend Request preview rows inside the Notifications sheet with direct navigation to `/friends/requests` and honest `NOTIFICATION API PENDING` notice.
- `front-end/src/features/album/AlbumAndProfile.test.tsx` — Reset `useFriendsStore` in `beforeEach` for deterministic isolation.

*(Existing prior local edits for Fox Wardrobe ↔ Profile ↔ Mascot sync were preserved untouched.)*

---

## 3. Routes Implemented

| Route | Purpose | Notes |
| :--- | :--- | :--- |
| `/friends` | Friends Hub & Accepted Friends List | Compact cards, `Nhắn tin`, `Hồ sơ`, `⋯` menu / mobile bottom sheet, `Đã chặn (N)` modal |
| `/friends?q=...` | Inline People Search | Relation-aware CTAs (`Kết bạn`, `Đã gửi lời mời` + `Hủy`, `Chấp nhận`/`Từ chối`, `Nhắn tin`); blocked users strictly excluded |
| `/friends/requests` | Friend Requests Inbox | `Lời mời đến (N)` & `Đã gửi (N)` sub-tabs; Accept, Decline, Cancel |
| `/friends/suggestions` | Suggested Friends | Honest `Gợi ý xem trước · Đang chờ Backend Suggestions API` pill, `Kết bạn`, Dismiss (`×`), Restore |

---

## 4. Shared Store & Privacy / Mock Boundaries

- **7 Friendship States Supported:** `SELF`, `FRIEND`, `NON_FRIEND`, `PENDING_IN`, `PENDING_OUT`, `BLOCKED`, `NOT_FOUND`.
- **`GROUP_MEMBER` Represented Separately:** Modeled via `sharedGroupNames: string[]` (`isGroupMemberPerson`) independent of `relation`, displayed as an emerald `Cùng nhóm ...` badge without granting friend-only privacy access.
- **Privacy Enforcement in Demo Projections:**
  - Blocked users (`BLOCKED`) are excluded from Friends List, Search results, and Suggestions.
  - Blocking a user removes friendship/requests and renders the neutral Blocker Unblock card (zero private stats/albums/moments).
  - Unblocking returns to `NON_FRIEND` (never auto-restores friendship).
- **Honest Mock/API Separation:** Every preview-only surface displays explicit Vietnamese preview labels (`Xem trước cục bộ · Chờ đồng bộ API`, `Gợi ý xem trước`, `FE-18`, `NOTIFICATION API PENDING`). No mock action is presented as server-persisted, and no live Backend endpoints are invoked.

---

## 5. Quality Gate Results

| Gate | Command | Result |
| :--- | :--- | :--- |
| **Typecheck** | `npm run typecheck` (`tsc -b --noEmit`) | **PASS** (0 errors) |
| **Lint** | `npm run lint` (`eslint src --max-warnings 0`) | **PASS** (0 warnings) |
| **Production Build** | `npm run build` (`tsc -b && vite build`) | **PASS** (32 Gate I assets verified, built in 12.62s) |
| **Vitest** | `npx vitest run` (Friends, Profile, Album, Shop, Wardrobe) | **PASS** (5/5 files, 23/23 tests) |
| **Playwright E2E** | `npx playwright test e2e/friends.spec.ts` | **PASS** (2/2 specs, 5.5s, 0 horizontal overflow across all 6 viewports) |

---

## 6. Responsive Screenshots (`docs/frontend/screenshots/fe16c_friends/`)

- `01-friends-list-1440x900.png` — Desktop 1440×900 Friends List
- `02-friends-search-1440x900.png` — Desktop 1440×900 Inline People Search (`/friends?q=Minh Khôi`)
- `03-friends-requests-1440x900.png` — Desktop 1440×900 Friend Requests Inbox
- `04-friends-suggestions-1440x900.png` — Desktop 1440×900 Suggested Friends
- `05-friends-blocked-dialog-1440x900.png` — Desktop 1440×900 Blocked Users Dialog
- `06-friends-1280x800.png` — Desktop 1280×800
- `07-friends-1024x768.png` — Laptop 1024×768
- `08-friends-834x1112.png` — Tablet 834×1112
- `09-friends-390x844.png` — Mobile 390×844
- `10-friends-375x812.png` — Mobile 375×812
- `11-friends-mobile-sheet-375x812.png` — Mobile 375×812 Bottom Sheet action menu

---

## 7. Known Design Deviations & Backend Integration Blockers

### Known Deviations
- Implemented directly against `FE16A_CLAUDE_DESIGN_HANDOFF.md` and approved Warm Companion patterns because the external Claude Canvas URL (`CK868s2E91d2Qv4dyZSNTQ`) and `FE16B_FRIENDS_DESIGN_HANDOFF.md` were unavailable locally.
- Kept Own Profile tabs unchanged (`Tổng quan`, `Huy hiệu`, `Album`, `Moments`) to preserve existing FE-13C tests and visual stability, while making Own Profile's friend count (`X bạn bè`) and `X lời mời mới` direct links to `/friends` and `/friends/requests`.

### Backend Integration Blockers (Deferred to Integration Phase)
- `DELETE /api/v1/friend-requests/:requestId` (Cancel outgoing request) — currently missing on Backend.
- `DELETE /api/v1/friends/:friendId/block` (Unblock user) — currently missing on Backend.
- `GET /api/v1/friends/suggestions` (Suggested friends) — not yet implemented on Backend.
- `GET /api/v1/notifications` (Real-time / persisted Friend Request notifications) — not yet implemented on Backend.
- Duo / Group Challenge Invite APIs — deferred to **FE-18**.

### Recommended FE-17 Dependencies
- Reuse `useFriendsStore` as the single source of truth when wiring live `friendsApi` adapters (`GET /friends`, `GET /friends/search`, `POST /friend-requests`, `POST /friend-requests/:id/accept|reject`, `DELETE /friends/:id`, `POST /friends/:id/block`) and hydrating real peer profile projections.
