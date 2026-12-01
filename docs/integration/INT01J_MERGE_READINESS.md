# INT-01J — MERGE-03 Readiness & Conflict Resolution Plan

- **Ownership Update:** Antigravity is now the sole implementation agent for LifeQuest (Codex suspended).
- **Branch-Local Acceptance Status:** **`PASS — MESSENGER AND SOCKET SECURITY VERIFIED`** on `integration/messenger-realtime` (independent of NiFi; feature flags `MESSENGER_ENABLED`, `REALTIME_ENABLED`, `VITE_MESSENGER_LIVE` remain disabled by default outside QA).
- **Preserved Peer Branches (Untouched):**
  - `develop` (`origin/develop`): `1d44c48bc82b5ac8850b2d7b6b3dfc8ee58e619e`
  - `integration/social-media`: `4f9f4518f94969d7e368cf3052565c1a5e7ed131`
  - `integration/notification-infra`: `3369b41f8edebb03959c5e81b160e6d15f79e68e` (inherits `5ee2136efed8970f059c5e81b160e6d15f79e68e`)

## Exact MERGE-03 Conflict Resolutions Prepared
1. **Shared Friends Pair-Lock (`friendsRepository.js`, `friendsService.js`):**
   - Preserve Messenger's transactional advisory pair lock `pg_advisory_xact_lock(hashtext('friendship:' + [a, b].sort().join(':')))` on BOTH `blockUser` AND `removeFriend`/`deleteFriendship`, combined with Track A's active-user checks and Friend Profile SRS allowlist (`GET /api/v1/friends/:friendId/profile`).
2. **Shared Media (`mediaStorageAdapter.js`, `mediaService.js`, `mediaRoute.js`):**
   - Merge additively so `storageKeyPattern` allows `avatars/`, `proofs/<uuid>/`, `social/<uuid>/`, and `messages/<uuid>/` with strict per-purpose ACLs: owner-only preview for `social/`, post-scoped ACL for Social posts, conversation-locked membership-window ACL for `messages/`, and owner-only execution ACL for `proofs/` (never allowing `proofs/` to be attached to messages).
3. **Combined Canonical Migration Order (No Checksum Mutation on Migrations #1–#15):**
   - Keep all 15 MERGE-02 migrations byte-identical.
   - Apply Social migration (`20261201190000_int01f_social_post_media_and_saved_posts`) and Messenger migration (`20261201190000_int01j_messenger` — lexicographically ordered after `int01f`, zero schema table overlap: Social adds `SocialPostMedia`/`SavedPost`/`SocialPost.sharedPostId`, Messenger adds `Conversation`/`ConversationMember`/`Message`/`MessageAttachment`/`GroupInvitation`).
   - Run combined Fresh (`0 -> 17`) and Populated (`15 -> 17`) migration QA with `0` drift during `MERGE-03`.
4. **Contributor History (`origin/be_api_social` @ `632a0343`):**
   - Execute coordinated normal merge of TV3 (`632a0343`) during `MERGE-03` preserving original contributor authorship while excluding unapproved AI/Duo-wager/non-session-auth code.
5. **Remaining Limitations:**
   - Combined Social + Messenger migration (`15 -> 17`) and TV3 normal merge are intentionally deferred to `MERGE-03` per checkpoint boundaries.
   - `PrismaPg` schema fix in `backend/src/config/database.js` must be carried into `MERGE-03`.
