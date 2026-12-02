# MERGE-02 — Canonical Migration Reconciliation Matrix

**Canonical Baseline:** `15` migrations (`13` original develop migrations preserved bit-for-bit + `2` reviewed MERGE-02 migrations).  
**Primary Database Compatibility (`lifequest_uat01`):** `15` applied, `0` failed, `0` schema drift.

---

## 1. Canonical 15-Migration Chain (Included in MERGE-02)

| # | Migration Name | Source Branch | Applied on Primary | Canonical Candidate Status | Duplicate DDL Risk | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `20261030210412_create_user` | `origin/develop` | Yes | Retained unchanged | None | Original baseline |
| 2 | `20261102090731_create_goal` | `origin/develop` | Yes | Retained unchanged | None | Original baseline |
| 3 | `20261110120806_create_milestone` | `origin/develop` | Yes | Retained unchanged | None | Original baseline |
| 4 | `20261112132846_add_milestone_deleted_at` | `origin/develop` | Yes | Retained unchanged | None | Original baseline |
| 5 | `20261113042238_create_quest` | `origin/develop` | Yes | Retained unchanged | None | Original baseline |
| 6 | `20261113062230_add_quest_deleted_at` | `origin/develop` | Yes | Retained unchanged | None | Original baseline |
| 7 | `20261113064132_add_delete_at_quest` | `origin/develop` | Yes | Retained unchanged | None | Original baseline |
| 8 | `20261113111525_add_quest_is_pinned` | `origin/develop` | Yes | Retained unchanged | None | Original baseline |
| 9 | `20261115085330_add_quest_fields` | `origin/develop` | Yes | Retained unchanged | None | Original baseline |
| 10 | `20261125054500_add_auth_user_schedule_today` | `origin/develop` | Yes | Retained unchanged | **HIGH if removed** | Omitted on `api_fe_be` / `be_api_social`; MUST remain intact on canonical chain |
| 11 | `20261126093728_init_all_remaining_modules` | `origin/develop` | Yes | Retained unchanged | **HIGH if recreated** | Canonical Nov 26 full-module DDL |
| 12 | `20261128115514_add_auth_profile_settings_fields` | `origin/develop` | Yes | Retained unchanged | None | MERGE-01 baseline |
| 13 | `20261128120741_add_session_metadata` | `origin/develop` | Yes | Retained unchanged | None | MERGE-01 baseline |
| 14 | `20261201150000_add_proof_integrity_and_consumption` | `integration/full-stack-sync` (`INT-01C.1`) | Yes | **Canonical NEW (#14)** | None | Adds `Media` SHA-256/normalizedSha256/pHash fields & `ProofConsumption` unique active guard |
| 15 | `20261201163000_add_heart_system_and_daily_evaluation` | `integration/full-stack-sync` (`INT-01D`) | Yes | **Canonical NEW (#15)** | None | Adds `HeartAccount`, `HeartDailyEvaluation`, `HeartLedger` & `NotificationType.HEART_LOST` |

---

## 2. Non-Canonical Contributor Migrations (Deferred — NOT in MERGE-02)

| Migration Name | Source Branch | Original Commit | Applied on Primary | Duplicate DDL Risk | Future Reconciliation Checkpoint |
| --- | --- | --- | --- | --- | --- |
| `20261129100000_add_goal_priority` | `origin/api_fe_be` | `d21f7b11` | No | Medium (check existing `Goal` columns) | `INT-01F` (Anti Track) |
| `20261129110000_add_milestone_dates_and_focus_target` | `origin/api_fe_be` | `d21f7b11` | No | Medium | `INT-01F` (Anti Track) |
| `20261130120000_add_social_post_media` | `origin/api_fe_be` | `d21f7b11` | No | **HIGH** vs `20261201020000_add_social_post_media` on `feat/duo-social-audio` | `INT-01F` / `INT-01G` (Anti Track) |
| `20261129141544_add_messaging_realtime` | `origin/be_api_social`, `origin/feat/duo-social-audio` | `7cdcc435` | No | Low (deferred module) | Messenger / Socket.IO (Codex Track) |
| `20261129145212_add_duo_challenge_proof_storage` | `origin/be_api_social`, `origin/feat/duo-social-audio` | `7cdcc435` | No | Medium (align with `LOCAL_PRIVATE_V1` Media) | Duo Checkpoint (Anti Track) |
| `20261130095500_add_duo_meta_and_streak_lock` | `origin/be_api_social`, `origin/feat/duo-social-audio` | `7cdcc435` | No | Low | Duo Checkpoint (Anti Track) |
| `20261130143000_add_social_post_image_shape` | `origin/feat/duo-social-audio` | `57a72e35` | No | Medium (reconcile with `INT-01F`) | `INT-01F` / `INT-01G` |
| `20261201000000_add_duo_coin_wager` | `origin/feat/duo-social-audio` | `57a72e35` | No | **POLICY BLOCKED** (Non-wagering rule) | Requires owner policy decision |
| `20261201010000_add_duo_pending_wager` | `origin/feat/duo-social-audio` | `57a72e35` | No | **POLICY BLOCKED** (Non-wagering rule) | Requires owner policy decision |
| `20261201020000_add_social_post_media` | `origin/feat/duo-social-audio` | `57a72e35` | No | **HIGH** duplicate vs `api_fe_be` | `INT-01F` / `INT-01G` |
