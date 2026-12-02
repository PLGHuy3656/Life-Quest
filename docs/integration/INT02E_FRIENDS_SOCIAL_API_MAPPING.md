# INT-02E — Friends & Private Social API Contract Mapping

**Checkpoint:** `INT-02E` (LOCAL-ONLY Integration)  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`, `HEAD=c350227`, `MERGE_HEAD=c85d8a4`)  
**Schema Migrations Added:** `0` (`11/11` existing Prisma migrations, `0` drift)

---

## 1. Friends & Discovery API Contract

| Method & Path | Auth | Request / Query | Response Envelope | Authorization & Integrity Rules |
|---|---|---|---|---|
| `GET /api/v1/friends` | Bearer | — | `{ success: true, data: AcceptedFriendRecord[] }` | User-scoped (`status = 'ACCEPTED'`), ordered by `acceptedAt DESC`. Exposes only public fields (`username`, `profile`, `level`, `totalXp`, `since`). |
| `GET /api/v1/friends/search` | Bearer | `q` (trimmed string, min 1) | `{ success: true, data: FriendSearchResult[] }` (max 20) | Searches **only** `username` & `profile.displayName` (email enumeration removed in INT-02E). Excludes self and `BLOCKED` users (bidirectional). Attaches `relationshipStatus` & `friendshipId`. |
| `GET /api/v1/friend-requests` | Bearer | `type` (`incoming` \| `outgoing`, default `incoming`) | `{ success: true, data: FriendRequestRecord[] }` | Pending requests (`status = 'PENDING'`), ordered by `createdAt DESC`. |
| `POST /api/v1/friend-requests` | Bearer | `{ receiverId: uuid }` | `{ success: true, data: Friendship }` (`201`) | Rejects self (`400`), `ALREADY_FRIENDS` (`400`), `REQUEST_ALREADY_PENDING` (`400`), `BLOCKED_RELATIONSHIP` (`403`). Serialized via `pg_advisory_xact_lock('friendship:' \|\| minId \|\| ':' \|\| maxId)` to prevent simultaneous bidirectional duplicates. |
| `POST /api/v1/friend-requests/:requestId/accept` | Bearer | param `requestId` (UUID) | `{ success: true, data: Friendship }` (`200`) | Receiver-only & `PENDING`-only (`404` otherwise). Emits `friend.accepted` post-commit. |
| `POST /api/v1/friend-requests/:requestId/reject` | Bearer | param `requestId` (UUID) | `{ success: true, data: Friendship }` (`200`) | Receiver-only & `PENDING`-only (`404` otherwise). Sets `status = 'DECLINED'`. |
| `DELETE /api/v1/friends/:friendId` | Bearer | param `friendId` (UUID) | `{ success: true, data: { success: true, message } }` | Removes `ACCEPTED` relationship (`404` otherwise); immediately revokes `FRIENDS` feed access. |
| `POST /api/v1/friends/:friendId/block` | Bearer | param `friendId` (UUID) | `{ success: true, data: Friendship }` (`200`) | Rejects self (`400`). Updates existing or creates new row with `status = 'BLOCKED', blockedAt = now()` (fixed in INT-02E). |
| `POST /api/v1/pokes` | Bearer | `{ receiverId: uuid }` | `{ success: true, data: Poke }` (`201`) | Accepted friends only (`403`), no self-poke (`400`), **60-minute cooldown** per `(senderId, receiverId)` (`429 POKE_COOLDOWN`). Emits `social.poke` post-commit. |

---

## 2. Private Social Feed, Posts, Reactions & Comments API Contract

| Method & Path | Auth | Request / Query | Response Envelope | Rules |
|---|---|---|---|---|
| `GET /api/v1/feed` | Bearer | `page` (default 1), `limit` (1..50, default 20) | `{ success: true, data: LiveSocialPost[], pagination }` | Returns `deletedAt: null` posts where (`PUBLIC` \| owner \| accepted friend's `FRIENDS`), **excluding all `BLOCKED` authors** (even for `PUBLIC` posts). `_count.comments` excludes soft-deleted comments. |
| `POST /api/v1/posts` | Bearer | `{ caption?, visibility: 'PUBLIC'\|'FRIENDS'\|'PRIVATE', postType? }` | `{ success: true, data: SocialPost }` (`201`) | Default `visibility = 'FRIENDS'`, `postType = 'MANUAL'`. Zero XP/Coin granted. |
| `GET /api/v1/posts/:postId` | Bearer | param `postId` (UUID) | `{ success: true, data: LiveSocialPost }` (`200`) | `404` if soft-deleted; `ensureCanViewPost` enforces bidirectional `BLOCKED` (`403`), `PRIVATE` (`403`), and `FRIENDS` (`403`). |
| `PATCH /api/v1/posts/:postId` | Bearer | `{ caption?, visibility? }` | `{ success: true, data: SocialPost }` (`200`) | Owner-only (`403 NOT_POST_OWNER`). |
| `DELETE /api/v1/posts/:postId` | Bearer | param `postId` (UUID) | `{ success: true, data: { success: true, message } }` | Owner-only soft delete (`deletedAt = now()`). |
| `POST /api/v1/posts/:postId/reactions` | Bearer | `{ reactionType: 'LIKE'\|'CELEBRATE'\|'SUPPORT'\|'FIRE'\|'HEART' }` | `{ success: true, data: { reacted, reactionType, message } }` | Requires `ensureCanViewPost`. Toggle semantics; unique `(postId, userId, reactionType)` with `P2002` concurrency guard. Self-notification excluded. Zero XP/Coin. |
| `DELETE /api/v1/posts/:postId/reactions` | Bearer | `{ reactionType }` | `{ success: true, data: { success: true, message } }` | Requires `ensureCanViewPost` (hardened in INT-02E). |
| `GET /api/v1/posts/:postId/comments` | Bearer | `page`, `limit` (1..50) | `{ success: true, data: LivePostComment[], pagination }` | Requires `ensureCanViewPost`; excludes soft-deleted comments (`deletedAt: null`), ordered `createdAt ASC`. |
| `POST /api/v1/posts/:postId/comments` | Bearer | `{ content }` | `{ success: true, data: LivePostComment }` (`201`) | Requires `ensureCanViewPost`. Emits `social.comment` post-commit (self-notification excluded). Zero XP/Coin. |
| `DELETE /api/v1/comments/:commentId` | Bearer | param `commentId` (UUID) | `{ success: true, data: { success: true, message } }` | Comment author OR post owner only (`403`). Soft delete (`deletedAt = now()`). |

---

## 3. Explicitly Unsupported Operations (Honest Boundaries)

- **Cancel outgoing friend request:** No `DELETE /friend-requests/:id` endpoint on Backend -> outgoing requests display `Đang chờ` status honestly.
- **Unblock user:** No `DELETE /friends/:id/block` endpoint on Backend -> documented for future milestone.
- **Edit comment / Nested replies:** No `PATCH /comments/:id` or `parentCommentId` on Backend -> flat comments with add/delete only.
- **Share / Repost / Bookmark / Save Post:** No Backend Share/Save endpoints -> UI preserves buttons with honest pending feedback, zero fake counts, and zero privacy bypass.
- **Binary photo upload / Moments media / Albums:** Deferred to `INT-02F`.
