# LIFEQUEST — FE-16A: FRIENDS & FRIEND REQUESTS INTERACTION MATRIX

**Date:** 2026-11-28  
**Baseline:** `fix/FE @ f81cd39` (READ-ONLY Audit)

---

## 1. Proposed UI-Facing `FriendRelation` State Model

> **IMPORTANT:** The types below are **UI-facing Frontend models** proposed for FE-16C (`src/stores/friendsStore.ts`). They extend existing `ViewerRelation` in `front-end/src/features/profile/profileFixtures.ts` and do **NOT** claim to be existing Backend Prisma/API schemas.

```ts
// UI-FACING MODEL ONLY (not an existing server contract)
export type FriendRelationState =
  | 'SELF'
  | 'FRIEND'
  | 'NON_FRIEND'
  | 'PENDING_IN'
  | 'PENDING_OUT'
  | 'GROUP_MEMBER'
  | 'BLOCKED_BY_ME'
  | 'BLOCKED_BY_OTHER'
  | 'NOT_FOUND'

export interface UiFriendPerson {
  userId: string
  slug: string
  displayName: string
  username: string
  initials: string
  decorativeTitle: string // Always displayed with TRANG TRÍ when decorative
  level: number
  relation: FriendRelationState
  requestId?: string
  mutualFriendsCount?: number // UI-only preview until Backend provides mutual count
  sharedGroupName?: string
  sinceLabel?: string
  requestTimeLabel?: string
  suggestionReason?: string
}
```

### Valid State Transitions

| Current State | Action | Next State | Duplicate / Guard Rule |
| :--- | :--- | :--- | :--- |
| `NON_FRIEND` or `GROUP_MEMBER` | Send Friend Request | `PENDING_OUT` | Disabled while in-flight; prevents duplicate clicks (`REQUEST_ALREADY_PENDING`). |
| `PENDING_OUT` | Cancel Outgoing Request | `NON_FRIEND` (or `GROUP_MEMBER`) | Immediate local state transition; Backend `DELETE /friend-requests/:id` pending. |
| `PENDING_IN` | Accept Request | `FRIEND` | Increments own `friendCount`, unlocks `FRIENDS` Profile/Album projection. |
| `PENDING_IN` | Decline Request | `NON_FRIEND` (or `GROUP_MEMBER`) | Removes from Incoming inbox; allows future re-request per Backend `DECLINED` rule. |
| `FRIEND` | Unfriend (after confirm) | `NON_FRIEND` (or `GROUP_MEMBER`) | Decrements `friendCount`, immediately locks friend-only Profile/Album projections. |
| Any non-`SELF` | Block (after confirm) | `BLOCKED_BY_ME` | Removes friendship/requests, hides from Friends/Search/Suggestions, shows neutral Blocker view. |
| `BLOCKED_BY_ME` | Unblock | `NON_FRIEND` | Does NOT automatically restore prior friendship; Backend Unblock endpoint pending. |

---

## 2. Action-by-Action Interaction Matrix

| Action | Trigger | UI Response | State Transition | Navigation | Loading State | Error / Offline State | Mock Dependency (FE-16C) | Future Backend API Mapping |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **View Friends List** | Click `X bạn bè` on `/profile`, Header dropdown, or Messenger `Bạn bè` | Opens `/friends` grid with search & count | None | → `/friends` | 6 skeleton cards | Error banner + Retry | `friendsStore` seeded from `MOCK_OTHER_PROFILES` | `GET /api/v1/friends` (**EXISTS**) |
| **Search People** | Type in `/friends` search input (300ms debounce) | Filters directory & shows relation-aware buttons | None | Stays on `/friends?q=...` | Inline spinner + 3 skeleton rows | Offline/error banner; never fakes results | Local directory fixture | `GET /api/v1/friends/search?q=...` (**EXISTS**) |
| **Send Friend Request** | Click `Kết bạn` on Search, Suggestions, or `/profile/:userId` | Button disables → updates to `Đã gửi lời mời` + toast | `NON_FRIEND` / `GROUP_MEMBER` → `PENDING_OUT` | None | Button spinner (`Đang gửi...`) | Inline error toast; rolls back button state | `friendsStore.sendRequest(userId)` | `POST /api/v1/friend-requests` (**EXISTS**, pair-locked) |
| **Accept Incoming Request** | Click `Chấp nhận` on `/friends/requests`, `/profile/:userId`, or Notification | Card shows success toast, moves from Requests to Friends | `PENDING_IN` → `FRIEND` | Optional toast link `Xem hồ sơ` | Button spinner on clicked card | Inline alert; card stays in Incoming list | `friendsStore.acceptRequest(userId)` | `POST /api/v1/friend-requests/:requestId/accept` (**EXISTS**) |
| **Decline Incoming Request** | Click `Từ chối` on `/friends/requests` or `/profile/:userId` | Card fades out with subtle toast | `PENDING_IN` → `NON_FRIEND` | None | Button spinner | Inline alert; preserves card | `friendsStore.declineRequest(userId)` | `POST /api/v1/friend-requests/:requestId/reject` (**EXISTS**) |
| **Cancel Outgoing Request** | Click `Hủy lời mời` on `/friends/requests` (Sent tab) or `/profile/:userId` | Removes from Outgoing list; Profile button returns to `Kết bạn` | `PENDING_OUT` → `NON_FRIEND` | None | Button spinner | Inline alert | `friendsStore.cancelRequest(userId)` | **MISSING on Backend** (needs `DELETE /api/v1/friend-requests/:requestId`) |
| **Unfriend** | Click `Hủy kết bạn` in card `⋯` menu or `/profile/:userId` → Confirm dialog/sheet | Removes from Friends list, updates Profile projection to `NON_FRIEND` | `FRIEND` → `NON_FRIEND` | Stays on current page | Confirm button spinner | Error stays inside dialog (does not dismiss) | `friendsStore.unfriend(userId)` | `DELETE /api/v1/friends/:friendId` (**EXISTS**) |
| **Block User** | Click `Chặn người dùng` → Confirm dialog/sheet | Removes from Friends/Requests/Suggestions; `/profile/:userId` switches to Blocker view | Any → `BLOCKED_BY_ME` | If on `/profile/:userId`, re-renders neutral Blocker card | Confirm button spinner | Error inside dialog | `friendsStore.blockUser(userId)` | `POST /api/v1/friends/:friendId/block` (**EXISTS**) |
| **Unblock User** | Click `Bỏ chặn` in Blocked List or Blocker Profile card | Restores `NON_FRIEND` state (never auto-friends) | `BLOCKED_BY_ME` → `NON_FRIEND` | Stays on current page | Button spinner | Inline alert | `friendsStore.unblockUser(userId)` | **MISSING on Backend** (needs `DELETE /api/v1/friends/:friendId/block`) |
| **Open Peer Profile** | Click avatar/name in Friends, Requests, Suggestions, or Messenger Details | Opens peer profile with live `friendsStore` projection | None | → `/profile/:slug` | Profile skeleton | Neutral `Không tìm thấy hồ sơ` | `projectProfileForViewer` | Future `GET /api/v1/users/:id/profile` |
| **Message Friend** | Click `Nhắn tin` on Friend card or Friend Profile | Opens Messenger focused on peer conversation | None | → `/messages?peer=:userId` | None | Toast if Messenger unavailable | `messengerStore` | Future Messenger API |
| **Invite to Duo / Group Challenge** | Click `Mời Duo` / `Mời nhóm` in Friend card `⋯` menu | Opens existing Quest/Invite preview sheet or navigates to `/work/quests` | None | → `/work/quests` (or invite sheet) | None | Disabled/labelled `Chờ API` if backend unavailable | Preview invite boundary | Backend `duos` / `challenges` modules (later integration) |
| **Notification → Request** | Click Friend Request item in `DashboardSheets` Notifications | Closes sheet and opens Incoming Requests tab | None | → `/friends/requests` | None | Clear preview label when offline/mock | `friendsStore` incoming count | Future live `GET /api/v1/notifications` |
