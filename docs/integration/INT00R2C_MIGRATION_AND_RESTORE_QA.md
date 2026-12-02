# INT-00R.2c — Migration, backup và restore

Không thêm migration. Dùng `Media`, `QuestProof` và `UserProfile.avatarUrl` trong lineage 13 hiện có. Fresh DB áp dụng 13 migration. DB upgrade dùng image INT-01B.2 để tạo user, Profile, Task hoàn tất và reward, thông báo, quan hệ bạn bè trước khi chuyển image. Ứng viên báo không có pending migration và drift 0. Hồ sơ, quan hệ và execution hoàn thành trước khi có proof còn đọc được. Bản ghi và ledger trước/sau upgrade đã đối chiếu.

Trong Compose QA cô lập, mỗi ảnh được tải lại để tính SHA-256. Avatar, Task Proof và Habit Proof khớp 3/3 sau restart, 3/3 sau recreate Backend với cùng volume, và 3/3 sau restore PostgreSQL và archive Media vào hai đích mới. Đối chiếu cả ba cặp ledger gồm execution cũ, Task con và Habit. Restore còn kiểm gỡ avatar không ảnh hưởng hai proof.

Bộ synthetic backup `synthetic-media-qa.dump` PostgreSQL custom format và `synthetic-media-qa.tgz` nằm ngoài Git trong `D:/Development/LifeQuest_Backups/INT00R2C_20261201`. Ghi lại checksum hai file, image digest, danh sách migration và cấu hình redacted cùng đợt backup. Khi backup thật, tạm dừng ghi từ Backend, giữ PostgreSQL chạy, dùng `pg_dump -Fc`, archive volume read-only, kiểm checksum cả hai rồi mở ghi. Khi restore, tạo DB và media volume khác, khôi phục cùng đôi artifact, khởi động Backend cô lập, kiểm ACL, trạng thái và checksum trước khi dùng. Checkpoint này thử restore với dữ liệu synthetic.

## Checksum bộ synthetic cuối

- synthetic-media-qa.dump · SHA-256 0348de1e01bd7e90c5001c412984e26b2c446423da15b10d0a19a118a47ba24f
- synthetic-media-qa.tgz · SHA-256 9a532116d329fe0e584989a5518e1e7192e6f1bc008b07d231b8324c87280ae2
