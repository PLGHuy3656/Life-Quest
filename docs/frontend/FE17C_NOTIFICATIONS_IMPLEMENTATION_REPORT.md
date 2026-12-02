# LIFEQUEST — FE-17C: NOTIFICATIONS CENTER IMPLEMENTATION REPORT

**Date:** 2026-11-28  
**Branch:** `fix/FE` (LOCAL-ONLY, uncommitted per FE-17C safety rules)  
**Git Baseline Commit:** `f81cd39` (`feat(frontend): implement FE-15B Experience Shop, Profile Cosmetics, Coin Wallet, and Top-Up Checkout page`)  
**Backend Integration Repo (`D:\Development\LifeQuest_Integration`):** READ-ONLY (unmodified)

---

## 1. Design Reference & Honesty Record

- **Claude Canvas URL (`https://claude.ai/artifact/CK868s2E91d2Qv4dyZSNTQ`) & `FE17B_NOTIFICATIONS_DESIGN_HANDOFF.md`:** Not accessible locally in this workspace/environment. No unverified board inspection is claimed.
- **Verified Local References Used:**
  - `docs/frontend/FE17A_NOTIFICATIONS_AUDIT.md`
  - `docs/frontend/FE17A_NOTIFICATION_SCREEN_MATRIX.md`
  - `docs/frontend/FE17A_NOTIFICATION_EVENT_MATRIX.md`
  - `docs/frontend/FE17A_CLAUDE_DESIGN_HANDOFF.md`
  - Approved LifeQuest Warm Companion visual tokens (`#F5F3EE`, `#FBF7EF`, `#16324A`, `#F26B3A`, `#168C78`, Plus Jakarta Sans).

---

## 2. Files Added & Changed

### Added
- `front-end/src/stores/notificationsStore.ts` — Shared Zustand store (`useNotificationsStore`), Backend-compatible `BackendNotificationDto` → `UiNotificationItem` projection (`projectBackendNotificationDto`), `formatUnreadBadge` (`99+` cap), explicit `LIVE` / `DEMO` markers, and 14 verified Backend event types separated from UI-only events.
- `front-end/src/hooks/useNotificationsData.ts` — Single shared view hook (`useNotificationsData`) & `shouldQueryLiveNotifications` enforcing strict guest query isolation and preventing Messenger double counting.
- `front-end/src/features/notifications/NotificationCardRow.tsx` — Shared notification card with bidirectional FE-16 `friendsStore` sync bound by stable `friendUserId` / `friendRequestId` (never inferred from text).
- `front-end/src/features/notifications/NotificationBellDropdown.tsx` — Header Bell with `99+` unread badge, accessible anchored Desktop/Tablet dropdown popover (`Escape` + click-outside + focus restoration), and direct `/notifications` routing on Mobile.
- `front-end/src/features/notifications/NotificationDialogs.tsx` — Accessible dialogs for `MISSING_DELETED`, `PERMISSION_REVOKED`, `FE18_PENDING`, and Mobile Bottom Sheet (`<= 767px`) with `>= 44px` touch targets and safe-area padding.
- `front-end/src/features/notifications/NotificationsPage.tsx` — Full Notifications Center (`/notifications`) with All/Unread tabs, 8 category filters, Today/Yesterday/Earlier grouping, Load more pagination, mark-read / mark-all-read, loading/empty/error/offline/action_failed states, and Fox V2 static `FoxStage` empty/guest illustrations.
- `front-end/src/features/notifications/NotificationsPage.module.css` — Responsive Warm Companion styles with reduced-motion support.
- `front-end/src/features/notifications/NotificationsPage.test.tsx` — 5 Vitest tests covering guest isolation, `99+` badge, LIVE DTO projection, Bell dropdown, filters, mark-read/mark-all-read, Friends sync, edge dialogs, network states, and Settings preservation.
- `front-end/e2e/notifications.spec.ts` — Playwright E2E suite + 6-viewport responsive screenshot capture.

### Modified
- `front-end/src/app/router.tsx` — Registered `/notifications` route.
- `front-end/src/components/shell/AppShell.tsx` — Added `/notifications` title and Fox-free workspace layout handling; upgraded Mobile header Bell to `NotificationBellDropdown` (`mobileDirectRoute`). No new top-level navigation tab added.
- `front-end/src/components/shell/DesktopHeader.tsx` — Upgraded Desktop header Bell to `NotificationBellDropdown`.
- `front-end/src/features/settings/SettingsPage.tsx` — Preserved LIVE `notificationEnabled` toggle untouched; added `Chờ API` category preferences grouping, `Chưa hỗ trợ` Web Push card (zero automatic browser permission requests), and `/notifications` shortcut.

*(All prior local FE-16C, Wardrobe/Profile/Mascot sync, Custom Avatar, Social Profile Links, Social Share Dialog, and Facebook-style Comments Modal changes were preserved intact.)*

---

## 3. Real API vs. Demo Behavior & Cross-Module Synchronization

- **Guest Query Isolation:** `shouldQueryLiveNotifications(accessToken)` strictly blocks authenticated queries for guests. Unauthenticated guests see `0` unread badges and a calm Guest Protection card (with explicit opt-in `Xem trước DEMO` button or `?preview=demo` for UI review).
- **Explicit Source Separation:** Every item carries `source: 'LIVE' | 'DEMO'` and `isBackendSupportedEvent: boolean`. UI-only events (Task deadline, Quest/Reward summary, Messenger preview, System security) are labelled `DEMO · UI-only`. Challenge results never fabricate reward amounts.
- **No Messenger Double Counting:** Bell unread count reads exclusively from `useNotificationsData()` (`notificationsStore`), independent from `messengerStore` unread counters.
- **Bidirectional FE-16 Friends Sync:** Accepting or declining a friend request inside Bell Dropdown or `/notifications` updates `useFriendsStore` (`FriendsHubPage` + `ProfileBoundaryPage`) immediately; processing a request in Friends Hub immediately updates the notification card to `Đã là bạn bè` / `Lời mời đã xử lý` via stable `friendUserId`/`friendRequestId`.
- **Safe Navigation:** `MISSING_DELETED`, `PERMISSION_REVOKED`, and `FE18_PENDING` open dedicated accessible dialogs instead of navigating to broken routes.

---

## 4. Quality Gate Results

| Gate | Command | Result |
| :--- | :--- | :--- |
| **Typecheck** | `npm run typecheck` (`tsc -b --noEmit`) | **PASS** (0 errors) |
| **Lint** | `npm run lint` (`eslint src --max-warnings 0`) | **PASS** (0 warnings) |
| **Production Build** | `npm run build` (`tsc -b && vite build`) | **PASS** (32 Gate I assets verified) |
| **Vitest** | `npx vitest run` (Notifications, Friends, Profile, Album) | **PASS** (4/4 files, 20/20 tests) |
| **Playwright E2E** | `npx playwright test e2e/notifications.spec.ts` | **PASS** (2/2 specs, 4.6s, 0 horizontal overflow across all 6 viewports) |

---

## 5. Responsive Screenshot Evidence (`docs/frontend/screenshots/fe17c_notifications/`)

- `01-notifications-guest-1440x900.png` — Desktop 1440×900 Strict Guest Protection Card
- `02-notifications-center-1440x900.png` — Desktop 1440×900 Full Notifications Center
- `03-notifications-dropdown-1440x900.png` — Desktop 1440×900 Header Bell Dropdown
- `04-notifications-fe18-dialog-1440x900.png` — Desktop 1440×900 FE-18 Pending Safe Dialog
- `05-notifications-1280x800.png` — Desktop 1280×800
- `06-notifications-1024x768.png` — Laptop 1024×768
- `07-notifications-834x1112.png` — Tablet 834×1112
- `08-notifications-390x844.png` — Mobile 390×844
- `09-notifications-375x812.png` — Mobile 375×812
- `10-notifications-mobile-sheet-375x812.png` — Mobile 375×812 Contextual Bottom Sheet

---

## 6. Remaining Backend Dependencies & Recommended FE-18 Dependencies

- **Backend Integration (next integration phase):** Wire `notificationsApi` (`GET /api/v1/notifications`, `POST /:id/read`, `POST /read-all`) into `useNotificationsData.ts` via `projectBackendNotificationDto` (1 shared 45s poller, strictly gated on `accessToken`), plus future Backend publishers for Task/Quest/XP/Coin/Messenger/System events and per-category notification preferences.
- **Recommended FE-18 Dependencies:** Replace `FE18_PENDING` dialogs on `duo.invite`, `duo.accepted`, `challenge.invite`, and `challenge.completed` notifications with real Challenge Detail / Duo Invite routes once FE-18 is implemented.
