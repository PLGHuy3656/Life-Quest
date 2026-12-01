# INT-00R1 — Kế hoạch hợp nhất lịch sử migration

**MIGRATION_BLOCKED cho đồng bộ và triển khai.** Đã có chuỗi ứng viên qua kiểm tra SQL trên DB trắng. Cần xác minh lịch sử môi trường khác và duyệt bản SQL chuẩn trước khi ghi thay đổi vào repo.

| Nguồn | Xung đột và phụ thuộc |
| --- | --- |
| `develop`, integration HEAD | Cùng 13 migration. `20261125054500_add_auth_user_schedule_today` và `20261126093728_init_all_remaining_modules` trùng enum `ScheduleType`, `ExecutionStatus`, phần cột User và định nghĩa UserProfile, UserSettings, UserGamification, Session, QuestSchedule và QuestExecution, cùng index/FK. |
| Index và working tree integration | Bản 26/11 loại phần trùng và giữ các định nghĩa do 25/11 tạo. `User.role` còn trong 26/11. Kết hợp bản này với việc archive migration 25/11 sẽ làm mất phụ thuộc. |
| `origin/api_fe_be` | Chuyển nguyên migration 25/11 sang `migrations_archive`, giữ bản đầy đủ 26/11. Thêm `20261129100000_add_goal_priority` (Goal.priority), `20261129110000_add_milestone_dates_and_focus_target` (Milestone.startDate/dueDate, FocusSession.targetDurationSeconds), `20261130120000_add_social_post_media` (FK SocialPost CASCADE, Media RESTRICT, unique theo cặp và vị trí). |
| Friends/Social và Streaks/Duos/Challenges | Có các migration riêng 21/11 tạo Friends/Social/Mascot, sửa FK và thêm placement/tier. `20261121141600_fix_foreign_keys` bỏ rồi tạo lại FK cho MascotDialogue, PostComment, PostReaction. Nhánh Streaks còn thêm hai ID 23/11. Ghép các chuỗi này trực tiếp có nguy cơ trùng bảng và đổi hành vi FK. |
| Notifications/Jobs, AI, Mobile | Notifications dùng chuỗi kết thúc ở 26/11. AI và Mobile có tổ tiên backend cũ kết thúc ở 25/11. Không dùng các nhánh này làm nguồn lịch sử migration. |

## Metadata PostgreSQL đã đọc

Container `lifequest-int01a2-postgres-1`, database `lifequest`, PostgreSQL 18. Đã chạy `BEGIN READ ONLY`, xác nhận `transaction_read_only=on`, đọc `_prisma_migrations` rồi `ROLLBACK`. Có **11** bản ghi, đều finished, không rolled back và mỗi bản ghi có một bước. Chín migration đầu và hai ID 25/11, 26/11 khớp SHA-256 file working tree theo byte trên Windows. Chưa thấy hai migration 28/11 và ba migration sau đó trong metadata này.

- 25/11 · `0846e7b90e8032b9e9f679c1ce3e04f729c69b445f8c84f1aed841d43d5cff11`.
- 26/11 · `2687e4a0b3fd2811310b0b7a7180f3d18f10182f823692b52c45f667a625eb64`.
- Blob Git LF của bản 26/11 trong index có SHA-256 `a4801774c46544cb45a0bb18c08f055ab9199a31c396a764d95e7a6105afc9ba`. Bản đầy đủ trong HEAD có `90b77912621ce37ce38e7282d9de4d0fe9fce26db97be4a83c81358b7cd28163`. Đối chiếu theo cả nội dung và line endings trước khi quyết định checksum chuẩn.

## Lineage đề xuất

Giữ chín ID đầu, 25/11, delta 26/11 khớp môi trường quan sát, rồi hai bản 28/11. Sau đó xem xét ba migration cộng thêm của API theo thứ tự. Nếu môi trường khác từng áp dụng bản đầy đủ 26/11 hoặc archive 25/11, đối chiếu catalog và metadata trước khi chọn quy trình nâng cấp. Chỉ duyệt SQL sửa tiếp theo sau khi biết trạng thái từng môi trường. Việc thay lịch sử committed, đánh dấu migration hoặc triển khai DB dùng chung cần phê duyệt riêng.

Trên container `postgres:18` mới, tắt mạng, tmpfs, mount SQL chế độ chỉ đọc, đã chạy `psql -X -v ON_ERROR_STOP=1 -q --single-transaction -d int00r1 -f <migration.sql>` cho từng tệp. **13/13 đạt**, tạo 38 bảng public. Đây là kiểm tra SQL trên DB trắng. Kiểm tra Prisma tracking, seed và nâng cấp từ bản clone thật vẫn chưa chạy. Không tìm thấy cấu hình seed Prisma trong chuỗi đã rà soát.

Lần chạy disposable thứ hai dùng cùng 13 tệp và lần lượt đưa SQL của ba migration mới từ `git show origin/api_fe_be:backend/prisma/migrations/<id>/migration.sql` vào `psql`. **16/16 đạt** trên DB trắng. Bài kiểm tra này giữ cả ID 25/11 và delta 26/11. Nó xác minh thứ tự SQL đề xuất, chưa kiểm chứng nâng cấp dữ liệu thật hay metadata do Prisma tạo.

## Bổ sung ngày 30/11 — migration của `be_api_social`

So trực tiếp với develop, nhánh Social thêm `20261129141544_add_messaging_realtime`, `20261129145212_add_duo_challenge_proof_storage` và `20261130095500_add_duo_meta_and_streak_lock` cùng thay đổi Prisma schema. Hai SQL lịch sử 25/11 và 26/11 giống nguyên bản develop và còn trùng định nghĩa, do đó bản delta đã kiểm chứng ở integration vẫn là căn cứ ứng viên. Ba migration Social có ID khác ba migration API và chưa được thử cùng chuỗi 16/16. `MIGRATION_BLOCKED` tiếp tục áp dụng cho triển khai.
