# INT-01F — Migration Coordination Report

- **Canonical Baseline Preserved:** All `15` MERGE-02 migrations remain bit-for-bit unchanged (`0` checksum edits, `0` renumbering).
- **New Domain-Scoped INT-01F Migration (#16):**
  - `20261201190000_int01f_social_post_media_and_saved_posts`
  - Adds: `SocialPost.sharedPostId` (nullable FK `ON DELETE SET NULL`), `SocialPostMedia` (`@@unique([postId, mediaId])`, `@@unique([postId, position])`), `SavedPost` (`@@unique([userId, postId])`).
- **Contributor Migrations Audited & Explicitly Deferred / Superseded:**
  - `20261129100000_add_goal_priority` (`origin/api_fe_be`): Deferred (out of INT-01F scope).
  - `20261129110000_add_milestone_dates_and_focus_target` (`origin/api_fe_be`): Deferred (out of INT-01F scope).
  - `20261130120000_add_social_post_media` (`origin/api_fe_be`): Superseded by canonical #16 (`20261201190000_int01f_social_post_media_and_saved_posts`) so timestamp ordering strictly follows #14 & #15.
  - `20261125054500_add_auth_user_schedule_today` (canonical #10): Retained intact (not archived).
  - `origin/be_api_social` & `origin/feat/duo-social-audio` Messenger/Duo/Wager migrations: Deferred.
- **Verification:**
  - Fresh Install (`int01f_fresh`): **`16 / 16` applied, `0` schema drift**.
  - Populated `15 -> 16` Upgrade (`lifequest_anti_qa`): verified cleanly via `docker compose -f docker-compose.anti-qa.yml up -d --build` (preserves existing `anti_qa_marker_p00` data, `0` drift).
  - Primary DB (`lifequest_uat01`): **Untouched** (no Primary migration executed).
