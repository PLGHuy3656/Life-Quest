# INT-01F — Read-Only Friends & Media Contract Handoff for Codex (`INT-01J` Messenger)

- **Source Branch (Preserved & Untouched):** `integration/social-media`
- **Accepted Local Commit SHA:** `4f9f4518f94969d7e368cf3052565c1a5e7ed131`
- **Normal Contributor Merge Commit:** `89372142db05e8314c1d9f0b4f87a4fb52e268a7` (preserves `d21f7b11` & `5e21e2ac`)
- **Purpose:** Concise read-only contract reference for Codex while implementing `INT-01J` Messenger and future Transactional Outbox / Notification V2, without modifying `integration/social-media` or `Codex_Infrastructure`.

---

## 1. Friends & Block Contract (`backend/src/modules/friends/`)

- **Source Files:**
  - `backend/src/modules/friends/friendsRepository.js`
  - `backend/src/modules/friends/friendsService.js`
  - `backend/src/modules/friends/friendsController.js`
  - `backend/src/modules/friends/friendsRoute.js`
- **Accepted Friendship Lookup:**
  - `friendsRepository.findFriends(userId)` queries `prisma.friendship` where `status: 'ACCEPTED'` and `(requesterId = userId OR receiverId = userId)`.
  - Pairwise relationship lookup checks both directions `(requesterId = A, receiverId = B)` and `(requesterId = B, receiverId = A)`.
- **Bidirectional Block Behavior:**
  - `friendsRepository.findBlockedUserIds(userId)` returns all counterparty `userId`s where `status = 'BLOCKED'` in **either** direction (`requesterId = userId` OR `receiverId = userId`).
  - `friendsRepository.findBlockedUsers(userId)` returns only users blocked *by* `userId` (`requesterId = userId, status = 'BLOCKED'`).
  - Any blocked pair MUST be denied (`403`) on Friend Profile (`GET /api/v1/friends/:friendId/profile`), Social posts/media, and Messenger DM/attachment operations.
- **Relationship Mutation Semantics:**
  - `POST /api/v1/friends/request` -> `PENDING`
  - `DELETE /api/v1/friends/friend-requests/:requestId` -> cancels outgoing `PENDING` request
  - `POST /api/v1/friends/:requestId/accept` -> `ACCEPTED`
  - `POST /api/v1/friends/:friendId/block` -> `BLOCKED` (supersedes prior friendship/request)
  - `DELETE /api/v1/friends/:friendId/block` (alias) and `POST /api/v1/friends/:friendId/unblock` -> removes `BLOCKED` row created by actor
- **Friend Profile Strict Allowlist (`GET /api/v1/friends/:friendId/profile`):**
  - Exposes ONLY: `id`, `username`, `displayName`, `bio`, `avatarUrl`, `level`, `currentStreak`, `longestStreak`, `friendshipStatus`, `publicStats`.
  - Never exposes: `email`, `passwordHash`, `tasks`, `habits`, `proofs`, `calendar`, `hearts`, `coins`.

---

## 2. Shared Media & `LOCAL_PRIVATE_V1` Storage Contract (`backend/src/modules/media/`)

- **Source Files:**
  - `backend/src/modules/media/mediaStorageAdapter.js`
  - `backend/src/modules/media/mediaService.js`
  - `backend/src/modules/media/mediaRepository.js`
  - `backend/src/modules/media/mediaRoute.js`
- **Storage Provider & Key Patterns (`LOCAL_PRIVATE_V1`):**
  - Root: `path.resolve(process.env.MEDIA_STORAGE_ROOT || 'storage/media')`.
  - Allowed key regex (`storageKeyPattern`): `^(?:avatars|proofs/<uuid>|social/<uuid>)/<uuid>\.jpg$` (no path traversal, `O_NOFOLLOW`, `0o600` files, `0o700` dirs).
  - Normalization (`normalizePhoto(bytes, mime, avatar)`): JPEG/PNG/WebP up to `8 MiB`, max `20_000_000` pixels, `activeDecodes <= 2` (`503 MEDIA_BUSY`), re-encoded to JPEG `q=85` (avatar `320x320`, non-avatar max `2400x2400`), computes `contentSha256` + `normalizedSha256`.
  - `readStoredPhoto(media, readBytes = false)`: verifies `storageProvider === 'LOCAL_PRIVATE_V1'`, `status === 'READY'`, `deletedAt === null`, `mimeType === 'image/jpeg'`, valid `storageKey`, and exact `BigInt(stat.size) === media.sizeBytes`.
- **Ownership & Duplicate-Proof Isolation:**
  - `POST /api/v1/media/social` (`uploadSocialPhoto`): writes `social/<userId>/<uuid>.jpg` inside `persistPhoto` transaction with orphan cleanup on pre-commit failure; **exempt** from `ProofConsumption` duplicate-proof blocking and awards zero XP/Coin.
  - Direct `GET /api/v1/media/:mediaId/content`: owner-only (for composer preview; non-owner receives `403`).
  - Post-scoped `GET /api/v1/posts/:postId/media/:mediaId/content`: enforces viewer post visibility (`PRIVATE` / `FRIENDS` / `PUBLIC`) and bidirectional block check before calling `readStoredPhoto(media, true)`.
  - Explicit proof sharing (`sourceType: 'EXECUTION_PROOF', sourceId: executionId`): links existing `Media` record to `SocialPostMedia` without duplicating bytes or awarding extra rewards.

---

## 3. Migration #16 & Existing Event Contracts

- **Migration #16 (Track A Domain-Scoped):**
  - `backend/prisma/migrations/20261201190000_int01f_social_post_media_and_saved_posts/migration.sql`
  - Adds `SocialPostMedia`, `SavedPost`, and `SocialPost.sharedPostId` (zero modifications to canonical migrations #1–#15).
- **Existing Event Contracts:**
  - Track A did **not** modify `eventBus.js` or `eventTypes.js`.
  - Social/Friends notification handoff requirements are documented in `docs/integration/INT01F_NOTIFICATION_EVENT_HANDOFF.md` on `integration/social-media`.

---

## 4. Coordination Notes for `INT-01J` Messenger

1. **Messenger Attachment ACL:** Do **not** reuse `GET /api/v1/media/:mediaId/content` directly for other conversation participants (it is owner-only). Serve Messenger attachments via a conversation-scoped endpoint (e.g., `GET /api/v1/conversations/:id/attachments/:mediaId/content`) verifying active membership + bidirectional block check, and coordinate adding a `messenger/<conversationId>/<uuid>.jpg` prefix to `mediaStorageAdapter.js` during `MERGE-03`.
2. **Transaction Locking:** Avatar mutations use `pg_advisory_xact_lock(hashtext('avatar:' || userId))`; Proof completion uses execution-scoped locks. Messenger message/attachment transactions must not hold locks across `Media` filesystem writes longer than `persistPhoto`, and must remain independent of NiFi availability.
3. **Block Enforcement:** Messenger DM creation, sending, and Socket.IO room emission should check `friendsRepository.findBlockedUserIds(userId)` so blocked users cannot message or view attachments.
