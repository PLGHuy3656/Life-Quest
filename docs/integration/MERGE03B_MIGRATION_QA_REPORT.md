# MERGE-03B — Báo Cáo Giải Quyết Chênh Lệch Migration & Kiểm Chứng 0-Drift

## 1. Giải Trình Chênh Lệch `11 -> 19` Ở Báo Cáo INT-01I
- Trong giai đoạn INT-01I, container Primary (`lifequest-primary-postgres-1`, DB `lifequest_uat01`, 18 migrations) đang ở trạng thái dừng (`Exited (255)`), nên lệnh sao lưu chỉ-đọc đã vô tình đọc từ container cũ `lifequest-int01a2-postgres-1` (DB `lifequest`, 11 migrations).
- **Đã khắc phục triệt để trong MERGE-03B:** Khởi động `lifequest-primary-postgres-1` ở chế độ chỉ-đọc, xác nhận trực tiếp `PRIMARY_CURRENT_MIGRATIONS=18` trên `lifequest_uat01`, sao lưu chỉ-đọc sang PostgreSQL QA cô lập (`lifequest-codex-qa-postgres-1`) và chạy đầy đủ cả hai đường dẫn bắt buộc.

## 2. Kết Quả Kiểm Chứng Hai Đường Dẫn Bắt Buộc
- **Đường dẫn A — Fresh Database (`0 -> 19`):**
  - `prisma migrate deploy`: áp dụng tuần tự 19/19 migration thành công.
  - `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code`: **`No difference detected.` (`exit 0`, 0 drift)**.
- **Đường dẫn B — Populated MERGE-03 Primary Clone (`lifequest_uat01`, `18 -> 19`):**
  - Trước nâng cấp: `18` migrations; chỉ áp dụng duy nhất migration additive #19 (`20261202100000_int01i_activity_sharing_social_streak_collab`).
  - Sau nâng cấp: `19` migrations; `prisma migrate diff --exit-code`: **`No difference detected.` (`exit 0`, 0 drift)**.
- Toàn bộ 18 migration chuẩn từ MERGE-03 được bảo toàn nguyên vẹn từng byte.

## 3. Danh Sách 19 Migration & Checksum SHA-256 Thực Tế
| # | Tên Migration | Checksum SHA-256 |
|---|---|---|
| 1 | `20261030210412_create_user` | `7e54fbffbee6d9a261a9b42b54676b464d8096531f99f8083e6d95ce0784fe99` |
| 2 | `20261102090731_create_goal` | `e5f2803d5ab17945b31d797f053572bfdd2ddd1cd82463a1a2b3315c2fda8cec` |
| 3 | `20261110120806_create_milestone` | `a330ccd0d5c46fec61e0e842fc3447b2de06ee4b6d318c468462a5053087c27c` |
| 4 | `20261112132846_add_milestone_deleted_at` | `22daaa114c5bc8bdd91a7236754fef0b2428f98cf3276bb7a1ddaae674b17154` |
| 5 | `20261113042238_create_quest` | `f9fe0e834e0748132957ba2f96c08f431c4f6ad6ad4298dd38702deebef03af8` |
| 6 | `20261113062230_add_quest_deleted_at` | `f162c989a773c0842a483ef51bbe40dced16c4a9657096cb1a4b5165229e6b3b` |
| 7 | `20261113064132_add_delete_at_quest` | `b914e8406efdf0475718430a3082b9ca0d58b88864d2878bb4e153bb3cd8e546` |
| 8 | `20261113111525_add_quest_is_pinned` | `47adc76f9266f4234366d43b3398d06e5921fff01fc8c59c3355c8a2e06f1472` |
| 9 | `20261115085330_add_quest_fields` | `936236a54df2f4fe6f0c1f33dc5613aeefba8d806cbcbb57d2df659682427a26` |
| 10 | `20261125054500_add_auth_user_schedule_today` | `0846e7b90e8032b9e9f679c1ce3e04f729c69b445f8c84f1aed841d43d5cff11` |
| 11 | `20261126093728_init_all_remaining_modules` | `2687e4a0b3fd2811310b0b7a7180f3d18f10182f823692b52c45f667a625eb64` |
| 12 | `20261128115514_add_auth_profile_settings_fields` | `82486363f267a9532db075bce183908d0eac66f60b7c247b62a9f86141dee008` |
| 13 | `20261128120741_add_session_metadata` | `99f5e496e18e057325f99f44c7d220314ef91818baebed16dbd5ebde3f12611e` |
| 14 | `20261201150000_add_proof_integrity_and_consumption` | `ca0bd000aaed4acdf92bf08a680a4f5a9ed896edb2cbecd701cd24f7bb62f11f` |
| 15 | `20261201163000_add_heart_system_and_daily_evaluation` | `35cc58b3b9700655c57813032c4a36f4928b20e9d54101b482fbe3e4edb5c01d` |
| 16 | `20261201190000_int01f_social_post_media_and_saved_posts` | `338c445f4fa5a0e1e3070d3c5358d3ae88f6afbc336225a9750e9cc7661743e4` |
| 17 | `20261201190000_int01j_messenger` | `8cce4249e4f990b45399a8e6d0f0e193c2d9010b59e6c4da65b19be1eed936c7` |
| 18 | `20261201223000_merge03_uat_r1_messenger_recall_share_search` | `8f8daced2699fccc7cfc1275e82d9bb8de88634e3a70d35d09454e8b817555eb` |
| 19 | `20261202100000_int01i_activity_sharing_social_streak_collab` | `58a596f5a220b2ee71e0c9ae4d63f68679a30306147107b1bcec24c88e9bfa82` |
