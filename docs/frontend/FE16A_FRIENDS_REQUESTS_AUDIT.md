# LIFEQUEST — FE-16A: FRIENDS & FRIEND REQUESTS READINESS AUDIT

**Date:** 2026-11-28  
**Audit Mode:** READ-ONLY / AUDIT ONLY (Zero application code, Backend, Prisma, Docker, or Git modifications)  
**Frontend Repository:** `D:\Development\LifeQuest_Repo` (`fix/FE @ f81cd39`)  
**Backend Reference (READ-ONLY):** `D:\Development\LifeQuest_Integration\backend`  

---

## 1. Repository Baseline & Inspected Artifacts

- **Branch:** `fix/FE`
- **HEAD:** `f81cd39` (`feat(frontend): implement FE-15B Experience Shop, Profile Cosmetics, Coin Wallet, and Top-Up Checkout page`)
- **Working Tree:** Zero modified tracked files under `front-end/`; preserved untracked documentation/artifacts (`GEMINI.md`, `docs/experience/`, `docs/frontend/FE13*`, `FE14*`, `FE15*`, `docs/frontend/screenshots/`, `mascot/fox-v2/07_WEB_PREVIEW/`).
- **Inspected Frontend Files:**
  - `front-end/src/app/router.tsx`
  - `front-end/src/features/profile/ProfileBoundaryPage.tsx` & `profileFixtures.ts` & `AdventureProfile.module.css`
  - `front-end/src/features/messages/MessagesPage.tsx`, `ConversationSidebar.tsx`, `ConversationDetailsPanel.tsx`, `messengerFixtures.ts`
  - `front-end/src/features/dashboard/DashboardSheets.tsx`, `SocialFeedSection.tsx`, `SocialPreviewPanel.tsx`
  - `front-end/src/services/api/socialContracts.ts`
  - `front-end/src/components/shell/DesktopHeader.tsx` & `AppShell.tsx`
- **Inspected Backend Files (READ-ONLY):**
  - `D:\Development\LifeQuest_Integration\backend\src\modules\friends\friendsRoute.js`
  - `D:\Development\LifeQuest_Integration\backend\src\modules\friends\friendsService.js`
- **Design References Inspected:** Approved FE-13B/FE-14B screenshots and implementation (`ProfileBoundaryPage.tsx`, `AlbumPage.tsx`, `ShopHubPage.tsx`). External cloud-only Claude canvas links that are not locally stored were not claimed as accessed.

---

## 2. Friends & Friend Requests Feature Inventory

Classification Legend: **IMPLEMENTED** | **PARTIAL** | **MOCK** | **MISSING** | **UNVERIFIED**

### A. Friends

| Feature | Status | Exact Source Evidence | Gap / Notes |
| :--- | :---: | :--- | :--- |
| **Friends list** | **MISSING** | No `/friends` route or list component in `front-end/src/features/` | Only static count (`12 bạn bè`) rendered in `ProfileBoundaryPage.tsx`; not clickable to a list. |
| **Search people** | **MISSING** | `DashboardSheets.tsx` search only queries Quests (`GET /api/v1/quests`) | No user search UI (`GET /api/v1/friends/search` exists on Backend integration but has no FE client/UI). |
| **Suggested friends** | **MISSING** | None in Frontend or Backend | Requires UI-only preview catalog in FE-16C; no Backend suggestions API exists yet. |
| **Friend profile navigation** | **PARTIAL** | `router.tsx` has `/profile/:userId`; `ProfileBoundaryPage.tsx` renders `MOCK_OTHER_PROFILES` | `ConversationDetailsPanel.tsx:111` routes peer `"Hồ sơ"` to `/profile` (self) instead of `/profile/:userId`. |
| **Friend count** | **MOCK** | `profileFixtures.ts` (`friendCount`) rendered in `ProfileBoundaryPage.tsx` | Static mock number; does not decrement/increment globally when unfriending/accepting across pages. |
| **Mutual friends** | **MOCK** | `profileFixtures.ts` (`mutualFriendsLabel`) on Friend/Pending profiles | Hardcoded string in mock fixtures; Backend `getFriends` does not return mutual friends. |
| **Unfriend** | **PARTIAL (MOCK)** | `ProfileBoundaryPage.tsx` overflow menu triggers local `relationOverrides` | Works only in ephemeral component state on `/profile/:userId`; no shared store, no confirmation dialog consistency across a Friends list. |
| **Block / Unblock** | **PARTIAL (MOCK)** | `ProfileBoundaryPage.tsx` supports Block & Blocker Unblock view locally | Backend has `POST /friends/:friendId/block` only; **no Unblock endpoint** exists on Backend integration yet. |

### B. Friend Requests

| Feature | Status | Exact Source Evidence | Gap / Notes |
| :--- | :---: | :--- | :--- |
| **Incoming requests list** | **MISSING** | No dedicated requests inbox UI | Only single-profile `PENDING_IN` banner exists on `/profile/:userId`. |
| **Outgoing requests list** | **MISSING** | No dedicated sent-requests list UI | Only single-profile `PENDING_OUT` pill exists on `/profile/:userId`. |
| **Accept request** | **PARTIAL (MOCK)** | `ProfileBoundaryPage.tsx` (`PENDING_IN` → `FRIEND`) | Local state only; not connected to a shared Friends store or Backend `POST /friend-requests/:id/accept`. |
| **Decline request** | **PARTIAL (MOCK)** | `ProfileBoundaryPage.tsx` (`PENDING_IN` → `NON_FRIEND`) | Local state only; Backend has `POST /friend-requests/:id/reject`. |
| **Cancel outgoing request** | **PARTIAL (MOCK)** | `ProfileBoundaryPage.tsx` (`PENDING_OUT` → `NON_FRIEND`) | Local state only; **Backend has NO cancel-outgoing endpoint** (`DELETE /friend-requests/:id` missing). |
| **Duplicate-request prevention** | **PARTIAL** | Backend `friendsService.js:40` uses `withPairLock` (`ALREADY_FRIENDS`, `REQUEST_ALREADY_PENDING`) | Frontend has no shared request store to disable duplicate sends across Search, Suggestions, and Profile. |
| **Pending state transitions** | **PARTIAL (MOCK)** | `ProfileBoundaryPage.tsx` transitions `NON_FRIEND → PENDING_OUT`, `PENDING_IN → FRIEND/NON_FRIEND` | State is lost on route unmount because it is not in a shared Zustand store (`friendsStore.ts`). |
| **Request notification entry points** | **MISSING** | `DashboardSheets.tsx:376–389` shows static `UNAVAILABLE` box | Notifications sheet has no Friend Request items or shortcut to `/friends/requests`. |

### C. Cross-Module Navigation

| Flow | Status | Findings |
| :--- | :---: | :--- |
| **Profile → Friends** | **MISSING** | `12 bạn bè` meta on Own Profile is plain text; needs link to `/friends`. |
| **Profile → Messenger** | **PARTIAL** | Friend Profile `"Nhắn tin"` navigates to `/messages` without selecting the peer's conversation ID. |
| **Messenger → Profile** | **PARTIAL** | `ConversationDetailsPanel.tsx:111` hardcodes `onNavigate('/profile')` instead of `/profile/:userId`. |
| **Friends → Duo Challenge** | **MISSING** | No `"Mời Duo Challenge"` action on Friends cards (Backend `duos` module exists on integration branch). |
| **Friends → Group Challenge** | **MISSING** | No `"Mời vào nhóm Quest"` entry from Friends list. |
| **Notification → Friend Request** | **MISSING** | Notifications sheet is a static `UNAVAILABLE` placeholder. |
| **Friend removal → Profile privacy update** | **PARTIAL (MOCK)** | Works locally inside `ProfileBoundaryPage.tsx` (`projectProfileForViewer`), but requires a shared `friendsStore` so unfriending from `/friends` immediately restricts `/profile/:userId` and `/album/shared/:id`. |

### D. UI States Coverage

| State | Status | Notes |
| :--- | :---: | :--- |
| Loading / Skeleton | **MISSING** (for Friends) | Only Profile & Album have loading preview states. |
| Empty friends | **MISSING** | Needs Fox V2 encouraging empty state + CTA to search/suggestions. |
| Empty incoming / outgoing requests | **MISSING** | Needs clean empty states per tab. |
| Search no results | **MISSING** | Needs friendly empty state with query reset. |
| Offline / Failed action | **MISSING** | Needs inline error toast/banner with Retry action (no silent fallback to fake success). |
| Blocked / Restricted / Pending | **IMPLEMENTED (MOCK)** | Present in `ProfileBoundaryPage.tsx` (`FE-13C`), needs extension to `GROUP_MEMBER` and sync with `friendsStore`. |
| Successful state transition | **PARTIAL (MOCK)** | Toast banner exists in `ProfileBoundaryPage.tsx`; needed in `/friends` too. |

---

## 3. Privacy Matrix Audit

| Viewer Relation | Profile Header & Bio | Fox & Level | Streak & Quests | Badges | Album & Moments | Actions Available |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SELF** | Full + Edit button | Full + Wardrobe link | Full | All (Earned + In-progress) + Pinning | All (incl. `PRIVATE`) | Edit Profile, Open Friends (`/friends`) |
| **FRIEND** | Full | Full | Streak obeys `showStreakToFriends` | Earned + Pinned | `FRIENDS` & shared `GROUP` only (never `PRIVATE`) | Message, Invite Quest, Unfriend, Block |
| **NON_FRIEND** | Name, `@handle`, Title (`TRANG TRÍ`), Level | Fox portrait only | Hidden (lock card) | Pinned public badges only (max 3) | Locked (`Chỉ bạn bè mới xem được`) | Add Friend, Block |
| **PENDING_IN** | Same as `NON_FRIEND` + Incoming request banner | Fox portrait only | Hidden | Pinned public badges only | Locked | **Accept**, **Decline**, Block |
| **PENDING_OUT** | Same as `NON_FRIEND` | Fox portrait only | Hidden | Pinned public badges only | Locked | **Cancel Request** (`Đã gửi lời mời`), Block |
| **GROUP_MEMBER** *(Missing in current `ViewerRelation`)* | Name, `@handle`, Title, shared group badge | Fox portrait only | Hidden (until friends) | Pinned public badges only | Shared Group Albums/Moments ONLY (no private/friends-only data) | Add Friend, Open Group Chat, Block |
| **BLOCKED (Viewer is Blocker)** | Minimal neutral card (no bio/stats/Fox) | Hidden | Hidden | Hidden | Hidden | **Unblock** (`Bỏ chặn`) |
| **BLOCKED (Viewer is Blocked) / NOT_FOUND** | Identical neutral `"Không tìm thấy hồ sơ"` screen | Hidden | Hidden | Hidden | Hidden | Back to Dashboard |

**Mandatory Privacy Guarantees:**
- Mock fixtures MUST NEVER leak `PRIVATE` albums, hidden Streaks, or blocked-user data into unauthorized projections.
- Frontend projection (`projectProfileForViewer`) is a **UI safeguard only**, NEVER a substitute for Backend authorization.
- Unfriending a user from `/friends` MUST immediately update the shared `friendsStore` so `/profile/:userId` re-projects as `NON_FRIEND` and locks friend-only Album/Moments tabs.

---

## 4. Route Architecture Evaluation & Recommendation

### Alternatives Compared

| Option | Routes | Pros | Cons |
| :--- | :--- | :--- | :--- |
| **A. Dedicated Hub (Recommended)** | `/friends`, `/friends/requests`, `/friends/suggestions` | Clean deep-linking from Notifications, Profile (`12 bạn bè`), and Messenger; matches `/album`, `/album/gallery`, `/album/timeline` and `/shop`, `/shop/profile`, `/shop/wallet` conventions; zero top-level nav clutter. | Adds 1 feature folder (`src/features/friends/`). |
| **B. Tab inside `/profile`** | `/profile?tab=friends` | Fewer routes. | Overloads Profile (already 4 tabs: Tổng quan, Huy hiệu, Album, Moments); awkward when viewing other users' profiles or jumping from Notifications/Messenger. |
| **C. Panel inside `/messages`** | `/messages/friends` | Close to chat. | Messenger is viewport-fit (`isViewportFitRoute`) with 3 columns; cramming Search, Suggestions, and Requests breaks tablet/mobile ergonomics. |

### Recommended Smallest Coherent Architecture
- **Routes:** `/friends` (Friends List + People Search), `/friends/requests` (Incoming & Outgoing tabs), `/friends/suggestions` (Suggested Friends preview).
- **Zero new top-level navigation item in `DesktopHeader` `HEADER_NAV`.**
- **Natural Entry Points:**
  1. Own Profile (`/profile`) `X bạn bè` stat pill → `/friends`
  2. `DesktopHeader` profile dropdown menu → `Bạn bè & Lời mời` (`/friends`)
  3. `MessagesPage` sidebar (`ConversationSidebar`) quick `Bạn bè` button → `/friends`
  4. `DashboardSheets` Notifications sheet → Friend Request items link to `/friends/requests`

---

## 5. Responsive Audit Summary (`1440` → `375`)

| Viewport | Current Risks / Requirements for FE-16C |
| :--- | :--- |
| **1440×900 & 1280×800** | Follow the 2-row Header + Unified `#FBF7EF` Toolbar pattern (`AlbumPage` / `ShopHubPage`); 2-column or 3-column friend cards; avoid duplicating full Profile cards inside lists (use compact horizontal user cards). |
| **1024×768 & 834×1112 (Tablet)** | Switch friend card grid to 2 columns; ensure toolbar tabs wrap cleanly without horizontal overflow; confirmation dialogs (Unfriend / Block) centered `max-width: 440px`. |
| **390×844 & 375×812 (Mobile)** | Single-column card stack; all action buttons (`Chấp nhận`, `Từ chối`, `Kết bạn`, `Nhắn tin`) MUST have `min-height: 44px`; Unfriend/Block confirmations and overflow menus MUST render as **bottom sheets** on mobile (`<= 640px`) rather than tiny right-aligned popovers that clip off-screen. |

---

## 6. Mock vs. Backend Integration Boundaries

| Capability | Backend Integration Status (`LifeQuest_Integration`) | FE-16C Mode |
| :--- | :--- | :--- |
| Friends list, Search, Send, Accept, Decline, Unfriend, Block | **EXISTS** on `integration/full-stack-sync` (`friendsRoute.js`) | UI-first shared `friendsStore` (typed mock preview); ready to swap to `friendsApi.ts` in later integration checkpoint. |
| Cancel outgoing request (`DELETE /friend-requests/:id`) | **MISSING on Backend** | UI-only local state + honest preview notice. |
| Unblock user (`DELETE /friends/:friendId/block`) | **MISSING on Backend** | UI-only local state + honest preview notice. |
| Suggested friends (`GET /friends/suggestions`) | **MISSING on Backend** | UI-only preview fixture list (`Sắp kết nối API`). |
| Mutual friends count/list | **MISSING on Backend** | UI-only preview metadata. |
| Notifications → Friend Request deep-link | `notifications` module exists on Backend integration; FE sheet is `UNAVAILABLE` | Add preview/mock notification entries when in preview mode, linking to `/friends/requests`. |

---

## 7. Recommended Execution Order

1. **FE-16B (Claude Design):** Design only the 5 missing screens/sheets documented in `FE16A_CLAUDE_DESIGN_HANDOFF.md` (preserving FE-13B Profile, FE-14B Album, and FE-06A Messenger styling).
2. **FE-16C (Frontend Implementation Order):**
   - Step 1: Create shared `src/stores/friendsStore.ts` (unifying `FriendRelation` state across Profile, Friends, Messenger, and Notifications, including `GROUP_MEMBER`).
   - Step 2: Implement `/friends`, `/friends/requests`, `/friends/suggestions` with all empty/loading/error/offline states and responsive bottom sheets.
   - Step 3: Wire cross-module links (`ProfileBoundaryPage` `X bạn bè` + shared store sync, `ConversationDetailsPanel` `/profile/:userId`, `DesktopHeader` dropdown, `DashboardSheets` notifications entry).
   - Step 4: Run all 5 Frontend quality gates (`typecheck`, `lint`, `build`, `Vitest`, `Playwright` across 6 viewports).
3. **Future Backend Integration (INT-03 / INT-04):** Add missing Backend endpoints (Cancel Request, Unblock, Suggestions, Mutual Friends) and wire live `friendsApi.ts`.
