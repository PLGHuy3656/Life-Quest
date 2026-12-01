# INT-02D — Notification API & Event-to-Notification Matrix

**Checkpoint:** `INT-02D` (LOCAL-ONLY Integration)  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`, `HEAD=c350227`, `MERGE_HEAD=c85d8a4`)  
**Schema Migrations Added:** `0` (`11/11` migrations up to date, `0` drift)

---

## 1. Verified Backend Notification API Contract

| Method & Path | Auth | Query / Body | Response Envelope | Notes |
|---|---|---|---|---|
| `GET /api/v1/notifications` | Bearer | `page` (int>=1, default 1), `limit` (1..100, default 20), `unreadOnly` (boolean, optional) | `{ success: true, data: Notification[], unreadCount: number, pagination: { page, limit, total, totalPages } }` | Ordered by `createdAt DESC`; user-scoped (`where: { userId }`). |
| `POST /api/v1/notifications/:notificationId/read` | Bearer | param `notificationId` (UUID) | `{ success: true, data: Notification }` | Ownership enforced (`404 NOTIFICATION_NOT_FOUND` if missing or owned by another user). **Idempotent:** preserves original `readAt` if already read. |
| `POST /api/v1/notifications/read-all` | Bearer | — | `{ success: true, data: { success: true, message } }` | Updates all `where: { userId, readAt: null }` rows with `readAt = new Date()`. |
| `GET /api/v1/notifications/settings` | Bearer | — | `{ success: true, data: { notificationEnabled: boolean } }` | Reads `UserSettings.notificationEnabled` (default `true`). |
| `PATCH /api/v1/notifications/settings` | Bearer | `{ notificationEnabled: boolean }` | `{ success: true, data: { notificationEnabled: boolean } }` | Upserts `UserSettings.notificationEnabled`. Also mirrored by `GET/PATCH /api/v1/users/me/settings`. |
| `POST /api/v1/devices` | Bearer | `{ platform: 'IOS'\|'ANDROID'\|'WEB', pushToken?, deviceName? }` | `{ success: true, data: Device }` (`201`) | Push device registration exists on Backend; **not invoked by Web UI in INT-02D** (no browser push permission requested). |
| `DELETE /api/v1/devices/:deviceId` | Bearer | param `deviceId` (UUID) | `{ success: true, data: { success: true, message } }` | Ownership enforced (`404 DEVICE_NOT_FOUND`). |

---

## 2. Actual Event-to-Notification Matrix (All 14 `EVENT_TYPES`)

| # | Event Type (`EVENT_TYPES`) | Source Module / Publisher | Trigger Condition | Recipient | Persisted `Notification.data` | Deduplication | Preference (`notificationEnabled`) | Frontend Rendering | Destination Route & Support |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `friend.request` | `friendsService.js` (L62, L73) | `POST /friend-requests` committed | `receiverId` | `{ requesterId, friendshipId }` | None (per request) | Respected | Icon `UserPlus`, tag `Bạn bè` | `/profile` (`supported: false`, honest pending notice) |
| 2 | `friend.accepted` | `friendsService.js` (L94) | `POST /friend-requests/:id/accept` committed | `requesterId` | `{ receiverId, friendshipId }` | None | Respected | Icon `UserPlus`, tag `Bạn bè` | `/profile` (`supported: false`, honest pending notice) |
| 3 | `social.poke` | `friendsService.js` (L170) | `POST /pokes` committed | `receiverId` | `{ senderId, pokeId }` | None | Respected | Icon `Hand`, tag `Nhắc nhở` | `/work` (**`supported: true`**) |
| 4 | `social.reaction` | `socialService.js` (L107) | `POST /posts/:id/reactions` (added) | `postOwnerId` (self excluded) | `{ postId, actorId, reactionType }` | None | Respected | Icon `Heart`, tag `Tương tác` | `/` (`supported: false`, honest pending notice) |
| 5 | `social.comment` | `socialService.js` (L165) | `POST /posts/:id/comments` committed | `postOwnerId` (self excluded) | `{ postId, actorId, commentId }` | None | Respected | Icon `Heart`, tag `Bình luận` | `/` (`supported: false`, honest pending notice) |
| 6 | `duo.invite` | `duosService.js` (L26, L63) | Duo invite created/resent | `partnerId` | `{ duoId, inviterId }` | None | Respected | Icon `Users`, tag `Duo` | `null` (`supported: false`, honest pending notice) |
| 7 | `duo.accepted` | `duosService.js` (L90) | Duo invite accepted | `creatorId` (self excluded) | `{ duoId, partnerId }` | None | Respected | Icon `Users`, tag `Duo` | `null` (`supported: false`, honest pending notice) |
| 8 | `duo.streak_lost` | `duoJobs.js` (L126, direct `notifyUser`) | Daily Duo job resets active streak | Each accepted member | `{ duoId, previousStreak }` | Guarded by daily job `updatedAt >= todayStartUtc` | Respected | Icon `Flame`, tag `Duo` | `/work/habits` (**`supported: true`**) |
| 9 | `streak.milestone` | `streaksService.js` (L154) | Streak hits `[3,7,14,30,60,100,365]` | `userId` | `{ streakId, ruleId, currentCount }` | Once per milestone increment | Respected | Icon `Sparkles`, tag `Chuỗi Streak` | `/work/habits` (**`supported: true`**) |
| 10 | `streak.at_risk` | `streakJobs.js` (L29, direct `notifyUser`) | Evening risk job (not yet qualified today) | `userId` | `{ streakId, ruleId, currentCount }` | `dedupeSince = todayStartUtc` + **`pg_advisory_xact_lock`** | Respected | Icon `Flame`, tag `Cảnh báo Streak` | `/work/habits` (**`supported: true`**) |
| 11 | `streak.frozen` | `streakJobs.js` (L123, direct `notifyUser`) | Midnight reset consumes `STREAK_FREEZE` | `userId` | `{ streakId, ruleId, currentCount }` | Atomic inventory decrement + `lastQualifiedDate` update | Respected | Icon `ShieldCheck`, tag `Streak Freeze` | `/work/habits` (**`supported: true`**) |
| 12 | `streak.lost` | `streakJobs.js` (L135, direct `notifyUser`) | Midnight reset sets `currentCount = 0` | `userId` | `{ streakId, ruleId, previousCount }` | Reset sets `currentCount = 0` (won't re-match) | Respected | Icon `Flame`, tag `Chuỗi Streak` | `/work/habits` (**`supported: true`**) |
| 13 | `challenge.invite` | `challengesService.js` (L147) | Challenge invite created | `targetUserId` | `{ challengeId, inviterId }` | None | Respected | Icon `Trophy`, tag `Thử thách` | `null` (`supported: false`, honest pending notice) |
| 14 | `challenge.completed` | `challengeJobs.js` (L171, direct `notifyUser`) | Challenge ends (`ACTIVE -> COMPLETED` lock) | Each accepted member | `{ challengeId, rank, rewardXp, rewardCoin }` | Atomic `ACTIVE -> COMPLETED` lock | Respected | Icon `Trophy`, tag `Thử thách` | `null` (`supported: false`, honest pending notice) |

---

## 3. Fox Companion Event Preparation (For Future `INT-02J`)

No new Fox animations or asset modifications were made in `INT-02D` (Fox V2 Gate I `32/32` checksums preserved). Future `INT-02J` runtime mapping candidates:
- `streak.at_risk` -> Fox urgent gentle reminder bubble + alert ear posture
- `streak.frozen` -> Fox shield/relief expression
- `streak.lost` -> Fox empathetic encouragement dialogue
- `friend.request` / `friend.accepted` / `social.poke` -> `friend_greet` wave (`FoxEventMap.ts:399`)
- `challenge.invite` / `challenge.completed` -> Fox cheer / trophy dialogue
- Task/Habit completion -> Already wired via existing `TASK_CREATED` / completion feedback without notification-based XP/Coin payouts.
