# MERGE-03B — Báo Cáo Preflight & Sao Lưu Primary Trước Cutover

## 1. Preflight Hạ Tầng & Workspace
- **RAM trống / tổng:** `3.32 GB / 13.81 GB`; **Ổ đĩa trống:** `D: 57.17 GB`, `C: 74.10 GB`.
- **Worktree ứng viên sạch:** `D:\Development\LifeQuest_Worktrees\Merge03B` trên nhánh `integration/merge03b-collaboration-streak` từ `origin/develop` (`d6f136d69bba770719d7735a37763d811b3a13a5`).
- **Tài nguyên bảo toàn:** Giữ nguyên nhánh gốc `integration/social-collaboration` (`e56a0e9a`), giữ nguyên toàn bộ tệp chưa commit trong `D:\Development\LifeQuest_Integration`, giữ NiFi dừng (`lifequest-anti-nifi-*` exited), và dừng `lifequest-codex-qa-postgres-1` trước khi vận hành Primary.

## 2. Sao Lưu Primary Đã Xác Minh (`D:\Development\LifeQuest_Backups\MERGE03B_PRIMARY_PRE_CUTOVER`)
- **PostgreSQL dump:** `lifequest_uat01_pre_cutover.dump` (custom format `-Fc`), đã xác minh khả năng đọc bằng `pg_restore --list` (**347 entries**, lưu tại `pg_restore_list_verify.txt`).
- **Media archive & checksums:** `media_data_pre_cutover.tar.gz` + `media_checksums_pre.sha256` (**41 tệp** từ volume `lifequest-primary_media_data`).
- **Số liệu trước cutover (`data_counts_pre.txt`):** `User=34`, `Goal=4`, `Milestone=2`, `Quest=28`, `QuestExecution=23`, `QuestProof=17`, `Media=41`, `Friendship=10`, `SocialPost=15`, `SocialPostMedia=2`, `SavedPost=2`, `Conversation=2`, `ConversationMember=3`, `Message=5`, `MessageAttachment=1`, `_prisma_migrations=18`.
- **Ứng dụng cũ:** Lưu thông tin image `lifequest-primary-backend:merge03-uat-r1` (`existing_image_info.txt`), bản nén `frontend_dist_pre_cutover.zip`, bản sao `docker-compose.primary.yml` và kế hoạch rollback `ROLLBACK_PLAN.md`.
