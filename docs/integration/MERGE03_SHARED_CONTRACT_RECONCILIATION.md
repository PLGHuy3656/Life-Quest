# MERGE-03 — Shared Contract Reconciliation (Friends, Media, Socket.IO)

1. **Friends Shared Transaction Contract (`friendsRepository.js`, `friendsService.js`, `messagesService.js`):**
   - Canonical advisory lock: `pg_advisory_xact_lock(hashtext('friendship:' + [userA, userB].sort().join(':')))`.
   - Enforced on `blockUser`, `removeFriend`/`deleteFriendship`, `getOrCreateDirectConversation`, `sendMessage` (DIRECT), `inviteMember`, and `respondToInvitation` (accept).
   - Preserves Social's strict SRS allowlist Friend Profile (`GET /api/v1/friends/:friendId/profile`), `cancelFriendRequest`, `getBlockedUsers`, and `unblockUser`.
2. **Shared Media (`LOCAL_PRIVATE_V1` — `mediaStorageAdapter.js`, `mediaService.js`, `mediaRoute.js`):**
   - Unified `storageKeyPattern`: `^(?:avatars|messages|proofs/<uuid>|social/<uuid>)/<uuid>\.jpg$` on one Docker Named Volume (`lifequest-primary_media_data:/app/storage/media`).
   - Strict per-purpose ACLs: `avatars/` (privacy-checked), `proofs/` (owner + active execution only; never attachable to Messenger; duplicate-proof consumption preserved), `social/` (owner-only preview on `/media/:id`, post-visibility ACL on `/posts/:postId/media/:mediaId/content`, zero extra XP/Coin, zero byte duplication on explicit proof sharing), `messages/` (conversation-locked membership-window ACL on `/media/messages/:mediaId`, gated by `MESSENGER_ENABLED=true`).
3. **Authentication & Socket.IO (`socketServer.js`, `server.js`, `local-runtime/nginx.conf`):**
   - Single Socket.IO Gateway with `sid`-based PostgreSQL session verification (`io.use`, `socket.use`, `emitToConversation`, `emitToUser`, `5000ms` sweep).
   - Same-origin Nginx `/socket.io/` WebSocket + polling proxy verified (`HTTP 200` on `http://127.0.0.1:45531/socket.io/?EIO=4&transport=polling`).
   - Feature flags remain disabled by default in `.env.example`; enabled explicitly only in QA and Primary UAT (`docker-compose.primary.yml`).
