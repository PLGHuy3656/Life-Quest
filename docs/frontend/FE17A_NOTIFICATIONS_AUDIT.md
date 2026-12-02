# LIFEQUEST — FE-17A: NOTIFICATIONS CENTER UI READINESS AUDIT

**Date:** 2026-11-28  
**Checkpoint:** `FE-17A` (READ-ONLY / AUDIT ONLY)  
**Main Frontend Repo:** `D:\Development\LifeQuest_Repo`  
**Branch & HEAD:** `fix/FE @ f81cd39` (uncommitted local FE-16C Friends Hub, Wardrobe ↔ Profile/Mascot sync, Custom Avatar Upload, Social Profile Links, Social Share Dialog, and Facebook-style Comments Modal are present and preserved intact)  
**Backend Integration Repo (READ-ONLY):** `D:\Development\LifeQuest_Integration` (`backend/src/modules/notifications/*`, `backend/src/common/events/registerNotificationListeners.js`, `docs/integration/INT02D_NOTIFICATION_API_AND_EVENT_MAPPING.md`, `front-end/src/hooks/useNotificationsData.ts`)

---

## 1. Executive Summary

- **Main Frontend (`fix/FE`):** Has **no dedicated Notifications Center, no unread count badge on the header bell, no notification store/API client, no category filtering, and no mark-as-read workflow**. Clicking the Bell icon in `DesktopHeader.tsx` or `AppShell.tsx` opens `DashboardSheets.tsx` (`activeSheet === 'notifications'`), which currently displays only FE-16C local incoming Friend Request previews plus a `NOTIFICATION API PENDING` notice.
- **Settings (`fix/FE`):** `SettingsPage.tsx` (`activeSection === 'notifications'`) already implements a single global toggle (`notificationEnabled`) wired to `GET/PATCH /api/v1/users/me/settings`, but lacks per-category preferences or quiet hours.
- **Backend (`LifeQuest_Integration`, READ-ONLY):** Already provides a production-ready Notifications REST module (`/api/v1/notifications`, `/:id/read`, `/read-all`, `/settings`, `/devices`) and **14 live `EVENT_TYPES`** across Friends, Social/Moments, Duos, Streaks, and Challenges. It does **not** yet emit Task/Habit deadline notifications, Quest/XP/Coin reward notifications, Messenger message/mention notifications, or Account Security/System notifications.
- **Recommendation:** Adopt a **Hybrid Architecture** — upgrade the Header Bell with a live unread badge + quick **Notification Dropdown Popover** (Desktop/Tablet) AND add a dedicated **`/notifications` Center route** (Full Archive, Category Filters, All/Unread tabs, Bulk Mark All Read, Full-Screen Mobile view) **without** adding a new top-level navigation item.

---

## 2. Existing Notification UI Inventory (`D:\Development\LifeQuest_Repo`)

| Component / Module | Exact Source File | Status | Current Behavior |
| :--- | :--- | :--- | :--- |
| Desktop Header Bell | `front-end/src/components/shell/DesktopHeader.tsx` (L161–168) | **PARTIAL** | Renders `<Bell size={18} />` button calling `openSheet('notifications')`. **Missing:** unread count badge, dropdown popover, `aria-label` unread count announcement. |
| Mobile/Tablet Header Bell | `front-end/src/components/shell/AppShell.tsx` (L179–186) | **PARTIAL** | Renders `<Bell size={18} />` icon button calling `openSheet('notifications')`. **Missing:** unread count badge. |
| Notifications Sheet | `front-end/src/features/dashboard/DashboardSheets.tsx` (L384–466) | **MOCK** | Renders FE-16C incoming friend request preview rows (`useFriendsStore`) + `NOTIFICATION API PENDING` info box. No All/Unread filter, no mark-read, no other categories. |
| Notification Settings | `front-end/src/features/settings/SettingsPage.tsx` (L385–439) | **IMPLEMENTED** (Global toggle only) | Single `notificationEnabled` checkbox synced to `useUserSettingsQuery` / `useSettingsMutations`. Missing per-category toggles & link from Notification Center. |
| Messenger Unread Indicators | `front-end/src/stores/messengerStore.ts`, `front-end/src/features/messages/ConversationSidebar.tsx`, `FloatingChatHost.tsx` | **MOCK** | Per-conversation unread count pills & per-conversation mute toggle (`muted`). Isolated from global Notifications Center. |
| Fox Contextual Deadline Reminders | `front-end/src/features/mascot/dialogue/deadlineMonitor.ts`, `FoxCompanionRail.tsx` | **IMPLEMENTED** (Mascot dialogue only) | Emits in-app Fox speech bubbles for approaching task deadlines. Not persisted in a Notification Inbox. |
| Dedicated `/notifications` Route | `front-end/src/app/router.tsx` | **MISSING** | No `/notifications` route registered. |
| Notifications API Client | `front-end/src/services/api/notificationsApi.ts` | **MISSING** (on `fix/FE`; exists in `LifeQuest_Integration`) | Not yet present on `fix/FE`. |
| Notifications Query Hook / Store | `front-end/src/hooks/useNotificationsData.ts`, `front-end/src/stores/notificationsStore.ts` | **MISSING** (on `fix/FE`; `useNotificationsData.ts` exists in `LifeQuest_Integration`) | No shared UI notification store on `fix/FE`. |
| Notification Tests | `front-end/src/features/friends/FriendsHubPage.test.tsx` (L121–135) | **PARTIAL** | Only tests Friend Request preview row inside `DashboardSheets`. No dedicated Notification Center unit/E2E suite on `fix/FE`. |

---

## 3. Route Architecture Evaluation

### Alternatives Compared

| Option | Description | Pros | Cons |
| :--- | :--- | :--- | :--- |
| **A. Sheet-Only (`DashboardSheets`)** | Keep everything inside the existing right-side `Sheet` drawer | Zero new routes | Cramped for 8 categories, filter chips, pagination, and contextual actions; awkward on Mobile (`375×812`); cannot deep-link from email/push/settings. |
| **B. `/notifications` Page Only** | Clicking Bell always navigates away to `/notifications` | Full viewport space | Interrupts user's current workflow (e.g., Focus/Work/Calendar/Messenger) just to glance at 1 new alert. |
| **C. Hybrid: Header Dropdown + `/notifications` Center (Recommended)** | Desktop/Tablet Bell opens compact **Notification Dropdown** (latest 6–8 items, quick mark-read, "Xem tất cả" → `/notifications`); Mobile Bell opens **`/notifications` full-screen** directly | Zero workflow interruption on Desktop; full filtering, pagination & mobile ergonomics on `/notifications`; **no new top-level nav tab needed**. | Requires 2 coordinated views sharing 1 store (`useNotificationsStore`). |

**Recommendation:** **Option C (Hybrid)** — Register `/notifications` (Fox-free workspace route in `AppShell.tsx`, matching `/friends`, `/profile`, `/album`, `/shop`) + compact Desktop/Tablet Header Dropdown Popover, keeping top-level navigation untouched.

---

## 4. State & Data Architecture Proposal

> **IMPORTANT:** The model below is a **UI-facing Frontend model** for FE-17C (`src/stores/notificationsStore.ts`), designed to align cleanly with Backend `Notification` (`id`, `type`, `title`, `body`, `data`, `readAt`, `createdAt`) and `INT-02D` `useNotificationsData.ts` without inventing non-existent server endpoints.

```ts
// UI-FACING MODEL ONLY (compatible with future Backend Notification DTO)
export type NotificationCategory =
  | 'TASK_HABIT'
  | 'QUEST_REWARD'
  | 'FRIENDS'
  | 'MESSENGER'
  | 'SOCIAL'
  | 'CHALLENGES'
  | 'FOX_STREAK'
  | 'SYSTEM'

export type NotificationSourceStatus = 'LIVE_API' | 'LOCAL_PREVIEW' | 'BACKEND_PENDING'
export type NotificationDestinationStatus = 'SUPPORTED' | 'PREVIEW_ONLY' | 'MISSING_DELETED' | 'PERMISSION_REVOKED'

export interface UiNotificationItem {
  id: string
  category: NotificationCategory
  eventType: string // Matches Backend EVENT_TYPES where supported, or UI-only key
  isBackendSupportedEvent: boolean
  title: string
  body: string
  createdAt: string
  relativeTimeLabel: string
  readAt: string | null // null = unread
  actor?: {
    userId: string
    slug?: string
    displayName: string
    initials: string
    avatarTone: 'coral' | 'teal' | 'navy' | 'gold' | 'plum'
  }
  target?: {
    kind: 'TASK' | 'QUEST' | 'FRIEND_REQUEST' | 'PROFILE' | 'CONVERSATION' | 'MOMENT' | 'CHALLENGE' | 'STREAK' | 'REWARD' | 'SYSTEM'
    id: string
    label?: string
  }
  destination: {
    route: string | null
    status: NotificationDestinationStatus
    fallbackMessage?: string
  }
  actions: Array<{
    id: string
    label: string
    kind: 'ACCEPT_FRIEND' | 'DECLINE_FRIEND' | 'OPEN_ROUTE' | 'MARK_READ' | 'PREVIEW_DISABLED'
    tone: 'primary' | 'teal' | 'secondary'
    disabled?: boolean
    disabledReason?: string
  }>
  sourceStatus: NotificationSourceStatus
  privacyScope: 'PRIVATE_SELF' | 'FRIEND_SCOPED' | 'GROUP_SCOPED'
}
```

### Auth & Privacy Guardrails
- **Guest Guard (Preserving `INT-02D` `useNotificationsData.ts` pattern):** Private notifications MUST NEVER be fetched or rendered for unauthenticated guests (`enabled: isAuthenticated`). In local UI preview mode (when `isMockSession` or explicit preview banner is active), all demo fixtures MUST carry an explicit `Xem trước cục bộ` pill and never pretend to be live server data.
- **Single Source of Truth:** Avoid duplicate notification stores — both the Header Bell badge, Desktop Dropdown, `/notifications` Center, and Friends Request sync read from `useNotificationsStore` (and later swap its backing query to `useNotificationsQuery` with 1 shared 45s poller).
- **Deleted / Revoked Destinations:** Clicking a notification whose target was deleted (`MISSING_DELETED`) or whose access was revoked (`PERMISSION_REVOKED`, e.g., user blocked/unfriended) MUST NOT navigate to a broken 404 or leak private content; it shows a calm neutral inline notice (`Nội dung không còn khả dụng hoặc bạn không có quyền xem`).

---

## 5. Responsive & Accessibility Audit (`1440×900` → `375×812`)

| Viewport | Current Gap | Required FE-17B / FE-17C Behavior |
| :--- | :--- | :--- |
| `1440×900`, `1280×800` | Bell opens right `Sheet` with no unread badge; no category filters | Bell displays `99+`-capped unread badge; opens 400px anchored popover dropdown (max-height `520px`, Escape/click-outside close) with `Xem tất cả` → `/notifications`. |
| `1024×768` | Header right cluster is tight | Popover aligns flush right (`right: 0`) within viewport bounds; `/notifications` uses 1-column max-width `880px` centered layout. |
| `834×1112` (Tablet) | Mobile header shown (`< 1024px`) with no badge | Bell shows unread badge; opens `/notifications` or adaptive popover; horizontal scrollable category chip rail. |
| `390×844`, `375×812` (Mobile) | Right `Sheet` feels cramped; small touch targets | Bell navigates directly to full-screen `/notifications` with sticky header, horizontally scrollable category chips, `>= 44px` touch targets, per-item `⋯` bottom sheet (`Đánh dấu đã đọc`, `Mở trang đích`, `Ẩn`), and `env(safe-area-inset-bottom)` padding. |

### Accessibility & Reduced Motion Gaps
- Bell button `aria-label` must dynamically announce unread count (e.g., `Thông báo (5 chưa đọc)`).
- Dropdown & bottom sheet require `role="dialog"`, `aria-modal`, `Escape` dismissal, and focus restoration to the Bell button.
- Unread indicator must not rely on color alone (combine coral dot + bold title + `sr-only` `"Chưa đọc"` label).
- Mark-read / mark-all-read actions announce feedback via `role="status"` (`aria-live="polite"`).
- Skeleton shimmer and badge pulse must be disabled under `@media (prefers-reduced-motion: reduce)` and `:global(html.lq-rm)`.

---

## 6. Recommended FE-17C Implementation Order

1. **Shared Store & Fixtures (`src/stores/notificationsStore.ts`)** — Typed `UiNotificationItem` model, 8-category demo fixtures honestly split between Backend-supported vs UI-only events, synced with `useFriendsStore` for incoming friend requests.
2. **Header Bell Badge + Desktop/Tablet Dropdown (`src/features/notifications/NotificationDropdown.tsx`)** — Upgrade `DesktopHeader.tsx` & `AppShell.tsx` Bell buttons with unread badge (`99+` cap) and accessible popover.
3. **Full Notifications Center (`/notifications` — `NotificationsPage.tsx`)** — Unified 2-row Header + `#FBF7EF` Toolbar (All / Unread capsule + 8 category chips + `Đánh dấu tất cả đã đọc` + link to `/settings` notifications), contextual inline actions, deleted/revoked/loading/error/offline/empty states, and mobile bottom-sheet actions.
4. **Cross-Module Safe Navigation & Tests** — Wire safe destination routing (with honest preview modals for FE-18 Challenges & Moment Detail), add Vitest + Playwright E2E across all 6 viewports (`1440×900` → `375×812`).
