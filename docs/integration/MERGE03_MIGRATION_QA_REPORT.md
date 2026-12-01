# MERGE-03 — Combined Migration QA Report

- **Canonical Migration Count:** **`17`** (all 15 MERGE-02 migrations verified byte-identical via `git diff 1d44c48b -- backend/prisma/migrations/` + #16 Social + #17 Messenger).
- **Combined Order:**
  - `#1–#15`: MERGE-02 canonical migrations (unchanged checksums)
  - `#16`: `20261201190000_int01f_social_post_media_and_saved_posts` (`SocialPostMedia`, `SavedPost`, `SocialPost.sharedPostId`)
  - `#17`: `20261201190000_int01j_messenger` (`Conversation`, `ConversationMember`, `Message`, `MessageAttachment`, `GroupInvitation`)
- **Superseded Contributor Migrations Excluded:** `20261129141544_add_messaging_realtime`, `20261129145212_add_duo_challenge_proof_storage`, `20261130095500_add_duo_meta_and_streak_lock` (TV3) and `20261130120000_add_social_post_media` (TV1).
- **Verified Migration Paths (PostgreSQL 18 + `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code`):**
  - **Path A (Fresh `0 -> 17`):** `17` applied, `drift_exit=0` (**PASS**)
  - **Path B (Populated MERGE-02 `15 -> 17`):** `17` applied, `drift_exit=0` (**PASS**)
  - **Path C (Social branch `16 -> 17`):** `17` applied, `drift_exit=0` (**PASS**)
  - **Path D (Messenger branch `16 -> 17`):** `17` applied, `drift_exit=0` (**PASS**)
  - **Primary Cutover (`lifequest_uat01` `15 -> 17`):** `17` applied, `No difference detected`, `drift_exit=0`, 100% pre-existing data preserved (**PASS**).
