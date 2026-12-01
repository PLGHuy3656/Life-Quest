# INT-02E — Social & Friends Notification Validation

**Checkpoint:** `INT-02E` (reusing accepted `INT-02D` Notification pipeline — no WebSocket/SSE)

---

## 1. End-to-End Social Event -> Notification Matrix

| Domain Action (UI / API) | EventBus Event | Recipient | Self-Exclusion | Deduplication Behavior | Updated Destination Route | Verified In |
|---|---|---|---|---|---|---|
| Send Friend Request | `friend.request` | `receiverId` | Self-request blocked (`400`) | None (per unique request) | `/profile` (**LIVE `supported: true`**) | `friends-social.live.spec.ts` (Scenario A & F) |
| Accept Friend Request | `friend.accepted` | `requesterId` | Receiver != requester | None | `/profile` (**LIVE `supported: true`**) | `notificationsLiveAndReliability.test.mjs` |
| Send Poke | `social.poke` | `receiverId` | Self-poke blocked (`400`) | Enforced via 60m `POKE_COOLDOWN` (`429`) | `/work` (**LIVE `supported: true`**) | `friends-social.live.spec.ts` + `notifications.live.spec.ts` |
| Add Post Reaction | `social.reaction` | `postOwnerId` | Excluded when `postOwnerId === actorId` | None (distinct reactions & re-likes emit independently) | `/` (**LIVE `supported: true`**) | `friends-social.live.spec.ts` (Scenario B/C) |
| Add Post Comment | `social.comment` | `postOwnerId` | Excluded when `postOwnerId === actorId` | None (separate legitimate comments are **not** suppressed!) | `/` (**LIVE `supported: true`**) | `friendsAndSocial.test.mjs` (2 comments -> 2 notifs) + `friends-social.live.spec.ts` |

---

## 2. Deduplication Audit (Independent Legitimate Events)

- Confirmed `notificationsService.notifyUser` applies `dedupeSince` (with `pg_advisory_xact_lock`) **only** to daily periodic alerts (`streak.at_risk`), **NOT** to interactive Social events (`social.comment`, `social.reaction`, `friend.request`, `friend.accepted`, `social.poke`).
- Verified in `friendsAndSocial.test.mjs`: two separate legitimate comments from User B on User A's post produce **2** distinct `social.comment` notifications (not accidentally suppressed).
- Verified in `friends-social.live.spec.ts`: clicking `friend.request` in the Bell Sheet marks it read and navigates directly to `/profile`; [09-social-notification.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02e/09-social-notification.png) confirms live `social.comment` & `social.reaction` items in the Bell Sheet.
- Existing `notificationEnabled = false` suppression and `Notification.readAt` idempotency remain intact (`notifications.live.spec.ts` `3/3 PASS`).
- Outstanding technical debt `INT-02C.4 — Streak Startup Reconciliation & Downtime Reliability` remains explicitly preserved (not silently marked resolved).
