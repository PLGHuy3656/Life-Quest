# INT-02D — Notifications Live Integration Report

**Checkpoint:** `INT-02D` (LOCAL-ONLY Integration)  
**Status:** Implemented & Verified (`100%` automated gates green)

---

## 1. Modified & Added Files

### Backend (Narrow Reliability Hardening — 0 Schema Migrations)
- `backend/src/modules/notifications/notificationsRepository.js` — Added `createNotificationWithDedupe` using `prisma.$transaction` + `SELECT pg_advisory_xact_lock(hashtext('notif_dedupe:' || userId || ':' || type))` to eliminate concurrent deduplication races.
- `backend/src/modules/notifications/notificationsService.js` — Wired `notifyUser` with `dedupeSince` to `createNotificationWithDedupe`; made `markRead` strictly idempotent (returns existing record without overwriting `readAt` if already read).
- `backend/tests/integration/notificationsLiveAndReliability.test.mjs` (NEW) — 2 comprehensive integration tests covering E2E EventBus delivery, ownership, idempotent `markRead`, `markAllRead`, `unreadOnly`, self-notification exclusion, `notificationEnabled=false` suppression, and 5x concurrent deduplication race.

### Frontend (Approved UI Preserved — Zero Redesign)
- `front-end/src/services/api/httpClient.ts` — Exported `apiRequestEnvelope<T>` (reused by `apiRequest`) so top-level `unreadCount` and `pagination` fields on `GET /api/v1/notifications` are preserved with full 401 single-flight refresh & stale-session protection.
- `front-end/src/services/api/notificationsApi.ts` (NEW) — Typed Notification API client (`list`, `markRead`, `markAllRead`, `getSettings`, `updateSettings`).
- `front-end/src/hooks/useNotificationsData.ts` (NEW) — Account-scoped TanStack Query hooks (`useNotificationsQuery`, `useNotificationUnreadCount`, `useNotificationMutations`).
- `front-end/src/features/notifications/notificationPresentation.ts` (NEW) — Maps all 14 real `EVENT_TYPES` to Vietnamese categories, icons, tones, timestamps, and strictly allowlisted internal destination routes (never arbitrary external URLs from metadata).
- `front-end/src/features/notifications/NotificationInboxPanel.tsx` & `.module.css` (NEW) — Live inbox rendered inside the existing `<Sheet open={activeSheet === 'notifications'}>`: `Tất cả` / `Chưa đọc (N)` filters, `Đánh dấu tất cả đã đọc`, loading skeleton, distinct error banner with Retry, distinct empty state, unread dots, pagination, and honest pending-destination notices.
- `front-end/src/features/dashboard/DashboardSheets.tsx` — Replaced the old `UNAVAILABLE` stub with lazy-mounted `<NotificationInboxPanel>` inside the existing Notification Sheet.
- `front-end/src/components/shell/DesktopHeader.tsx` & `.module.css` — Added `<NotificationBellButton>` / `<AuthenticatedNotificationBellButton>` displaying the authoritative unread badge (`data-testid="notification-unread-badge"`, capped at `99+`, zero overhead when unauthenticated).
- `front-end/src/hooks/useSettingsData.ts` & `front-end/src/features/settings/SettingsPage.tsx` — Account-scoped `settingsKeys` by `userKey`, invalidated `['notifications', userKey]` on settings update, and clarified `notificationEnabled` subtext (controls in-app persisted notifications; does not request browser push permission).
- `front-end/e2e-live/notifications.live.spec.ts` (NEW) — 3 independent Live Browser E2E tests covering Scenarios A–F.

---

## 2. Refresh Strategy & Polling Discipline (Not Realtime Transport)

- **Single Shared Source of Truth:** Both the Header Bell unread badge (`useNotificationUnreadCount`) and page-1 Inbox Sheet share the exact same React Query cache key `['notifications', userKey, 'list', 1, 20, false]`.
- **Refetch Triggers:**
  1. Authenticated app initialization.
  2. Opening the Notification Sheet (`useEffect` refetch).
  3. Successful `markRead`, `markAllRead`, and settings mutations.
  4. Window focus (`refetchOnWindowFocus: true` when authenticated).
  5. Controlled foreground polling every **`45,000 ms` (45s)** with `refetchIntervalInBackground: false`, `retry: false`, active **only** while authenticated and stopped immediately on logout.
- **Explicitly NOT Realtime:** No WebSocket, SSE, Redis, RabbitMQ, or Firebase was introduced.

---

## 3. Notification Preference Semantics (`UserSettings.notificationEnabled`)

- Verified against Backend `notificationsService.notifyUser` (lines 8–11):
  - `notificationEnabled` is a single user-scoped boolean controlling **in-app persisted `Notification` creation** across all EventBus listeners and scheduled jobs.
  - Setting `notificationEnabled = false` suppresses new persisted notifications while preserving existing notification history and read status.
  - Does **not** request browser notification permissions or implement Web Push / Email delivery.
