# MERGE-01 / INT-00R.2b — Hòa giải migration

| Lineage | SQL, checksum và ảnh hưởng |
| --- | --- |
| Develop gốc | 13 thư mục. 26/11 tạo lại enum ScheduleType/ExecutionStatus, User columns, UserProfile/UserSettings/UserGamification/Session/QuestSchedule/QuestExecution, index và FK đã tạo 25/11. Prisma báo P3018/SQLSTATE 42710 tại ScheduleType. |
| Integration đã sửa | Giữ 25/11. Delta 26/11 bỏ statements trùng, giữ User.role và phần schema còn lại như reward, Friendship, Notification. Hai thay đổi 28/11 thêm currentXp, avatarUrl, theme, emailNotifications, deviceId. |
| Social mới | 9f29c56 bỏ hẳn 25/11, giữ 26/11 đầy đủ rồi thêm ba migration Messaging/Duo/Streak. Điều này đổi chuỗi của DB đã áp dụng 25/11. SQL và schema mở rộng giữ ngoài gate MERGE-01. |
| Demo 11 migration | 11 bản ghi finished trong audit metadata. Toàn bộ checksum CRLF trùng 11 tệp đầu của candidate theo byte. |
| Candidate 13 migration | Giữ đủ ID của chuỗi đã xác minh ở INT-01B.1, schema Prisma nguyên từ develop và SQL 26/11 dạng delta. |
| Main 10 migration | Chín ID đầu và 25/11 có SQL tương đương theo LF/CRLF. Các checksum lịch sử được giữ nguyên sau upgrade. |

Checksum CRLF quan sát trên demo của 25/11 là `0846e7b90e8032b9e9f679c1ce3e04f729c69b445f8c84f1aed841d43d5cff11` và 26/11 là `2687e4a0b3fd2811310b0b7a7180f3d18f10182f823692b52c45f667a625eb64`. Blob develop nguyên của 26/11 là `90b77912621ce37ce38e7282d9de4d0fe9fce26db97be4a83c81358b7cd28163`, khác SQL delta LF `a4801774c46544cb45a0bb18c08f055ab9199a31c396a764d95e7a6105afc9ba`. Ma trận hash từng file nằm trong `database-qa-run2/checksums.json`.

Đề xuất giữ chính xác SQL delta đã xác minh, theo chuỗi 25 → 26 → 28/11. Trước publication, kiểm mọi môi trường mục tiêu xem có bản 26/11 đầy đủ từng áp dụng hoặc bản ghi 26/11 lỗi. Nếu có lịch sử lệch, DB owner cần quyết định quy trình forward reconciliation theo catalog và bản sao được phép. Deploy trực tiếp gặp P3009 trên bản ghi lỗi tái lập. PostgreSQL catalog từ pg_dump --schema-only giống tiền tố 10 và bản ghi lỗi có 0 bước. Trên QA, Prisma resolve --rolled-back ghi thời điểm rollback của bản ghi failed, giữ checksum gốc rồi deploy 13/13. Không sửa schema thủ công hay sửa checksum. Chỉ dùng phương án này khi metadata và catalog môi trường đích khớp và DB owner đã duyệt. Xem [QA dữ liệu](MERGE01_DATABASE_UPGRADE_AND_RESTORE_QA.md).

Catalog candidate dùng để đối chiếu có 38 bảng public, 55 indexes, 53 foreign keys và 16 enums (không tính bảng theo dõi Prisma). Kiểm `prisma migrate diff --exit-code` xác minh cấu trúc khớp Prisma schema cho các lineage đã đạt.
