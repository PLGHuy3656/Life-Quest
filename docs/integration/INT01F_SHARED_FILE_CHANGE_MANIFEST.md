# INT-01F — Shared File Change Manifest (Branch-Local Tracking)

**Branch:** `integration/social-media` (`D:\Development\LifeQuest_Worktrees\Anti_Social`)  
**Zero edits made to:** `Codex_Infrastructure`, `LifeQuest_Integration`, `LifeQuest_Repo`, `LifeQuest_Merge01`, `eventBus.js`, `eventTypes.js`, `authenticate.js`, `server.js`, `app.js`, `package.json`, `package-lock.json`, `docker-compose.yml`, `docker-compose.primary.yml`, or Fox Gate I `32/32` assets.

| Shared File | Change Summary | Coordination Impact for MERGE-03 |
| --- | --- | --- |
| `backend/prisma/schema.prisma` | Added `SocialPostMedia`, `SavedPost`, `SocialPost.sharedPostId`, `User.savedPosts`, `Media.socialPosts` (strictly additive on Social domain; zero changes to Codex/Notification/Auth models) | Low — clean additive merge with Codex's `INT-01E` outbox models |
| `backend/prisma/migrations/20261201190000_int01f_social_post_media_and_saved_posts/` | New domain-scoped INT-01F migration #16; all 15 canonical MERGE-02 migrations untouched (`0` diff) | Low — timestamped clearly for sequential MERGE-03 reconciliation |
| `backend/src/modules/media/mediaStorageAdapter.js`, `mediaService.js`, `mediaRoute.js` | Antigravity-owned Media Service: added `social/<userId>/<uuid>.jpg` pattern and `POST /api/v1/media/social` (exempt from `ProofConsumption`) | None — Antigravity is authoritative owner |
| `front-end/src/services/api/mediaApi.ts`, `friendsApi.ts`, `socialApi.ts` | Additive methods only (`uploadSocialPhoto`, `getFriendProfile`, `getSavedPosts`, `toggleSavePost`, `sharePost`, `PRIVATE_POST_MEDIA` regex) | Low — additive domain API files |
