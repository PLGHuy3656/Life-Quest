# INT-01E — Contributor Reuse Matrix

**Branch:** `integration/notification-outbox-nifi-v2` (normal-merged into `integration/merge04-notification-infrastructure`)
**Baseline:** `origin/develop` `1969a264c4adaa8a1fa988f251e447cf56c0bb8b` (published MERGE-04A PR #36)

| Source Commit / Path | Contributor / Origin | Status | How Reused in INT-01E |
| :--- | :--- | :--- | :--- |
| `3369b41f8edebb03959c250827e3858442bdd73b` (`infra/nifi-poc/*`) | Codex / Antigravity NiFi 2.13.0 PoC | **Normal-merged & Preserved** | Preserved ancestor history (`c5273196`, `5ee2136e`, `3369b41f`) and all `infra/nifi-poc/*` files untouched; reused pinned `apache/nifi:2.13.0@sha256:bc4f695c6ae29c51b68062a16463fb4f6c93ccac8609e774d5097af0be034672` digest and `nifi-standard-nar:2.13.0` processor contract in production `infra/nifi/flow.json`. |
| `backend/src/modules/events/eventBus.js` (`EVENT_TYPES`) | Existing LifeQuest Core | **Reused Directly** | Canonical dot-notation event names (`friend.request`, `friend.accepted`, `social.poke`, `album.shared`, `moment.shared`, `achievement.unlocked`, `gamification.heart_recovered_coin`, etc.) reused identically in `outboxContract.js`, `notificationV2Service.js`, and NiFi `RouteOnAttribute`. |
| `backend/src/modules/notifications/registerNotificationListeners.js` | Existing V1 Notification Module | **Extended (Non-breaking)** | Retained for V1 fallback and non-migrated events; suppresses duplicate V1 DB writes for V2-migrated durable events when `OUTBOX_V2_ENABLED=true`. |
| `backend/src/modules/messages/messengerEvents.js` | Existing Realtime Gateway | **Extended** | Added post-commit `emitNotificationNew(userId, payload)` over existing authenticated user rooms (`user:${userId}`) via Socket.IO event `server:notification_new`. |
| `front-end/src/features/messages/messengerSocket.ts` & `useNotificationsData.ts` | Existing Frontend Notification Hook | **Extended (Zero Redesign)** | Subscribed to `server:notification_new` to invalidate TanStack Query `['notifications']` with zero UI redesign and zero duplicate toasts. |
| `backend/prisma/migrations/*` (23 canonical migrations) | LifeQuest History | **Byte-Identically Preserved** | Added strictly additive Migration #24 (`20261202200000_int01e_transactional_outbox_notification_v2`) without editing any prior migration or dropping historical V1 `Notification` rows. |
