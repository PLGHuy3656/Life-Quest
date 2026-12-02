# MERGE-01 / INT-00R.2b — Nâng cấp và khôi phục dữ liệu

PostgreSQL 18.7, Prisma 7.10.1. Tất cả thao tác ghi trên Compose PostgreSQL QA riêng. Chỉ dùng fixture tổng hợp. Dùng metadata demo để xác định thứ tự và checksum. Các bản dump custom-format được tạo cạnh snapshot, không chứa dữ liệu người dùng thật.

| Kịch bản | Kết quả |
| --- | --- |
| Fresh candidate | Prisma 13/13, drift 0. |
| Main-compatible 10 | Tạo đúng 10 migration từ Git LF, seed rồi nâng lên 13/13. Các bản ghi và checksum prefix giữ nguyên, drift 0. Đây cũng là tiền tố thành công trước migration 26/11 của develop. |
| Demo-compatible 11 | Tạo đúng 11 checksum bằng SQL CRLF, seed rồi nâng lên 13/13, drift 0. |
| Dump/restore trước upgrade | Dump custom 85.771 byte, phục hồi DB riêng qua pg_restore. Lịch sử 11 giữ nguyên trước khi migrate. Sau nâng cấp 13/13, drift 0. |
| Dump/restore candidate 13 | Dump custom 86.265 byte, phục hồi đúng lịch sử 13 và migrate deploy lại. Fixture giữ nguyên, drift 0. |
| Develop nguyên và bản ghi lỗi | Tái lập P3018/42710. Chuỗi candidate gặp P3009 khi DB còn migration 26/11 thất bại. Trên QA, đối chiếu catalog đúng tiền tố 10 và xác minh 0 bước DDL trước khi dùng Prisma resolve --rolled-back rồi deploy delta. Kết quả 13/13, drift 0 và fixture giữ nguyên. |
| Bản sao chứa dữ liệu demo thật | Chưa được cấp phép hoặc sao chép. Cần quyền riêng nếu DB owner yêu cầu đối soát theo dữ liệu thật. |

Đối chiếu JSON trước/sau bằng byte. Giữ 2 user, 1 profile, 1 settings row tắt notification, 1 session, Quest → Schedule → Execution và số dư 20 XP/10 Coin. Fixture mở rộng giữ 1 Friendship ACCEPTED, liên kết XP và Coin với execution, cả hai idempotency key, 1 notification đã đọc đúng timestamp và 1 notification chưa đọc với readAt null. Log SQL, checksum và JSON fixture tại `MERGE01_20261130/database-qa-run2`.

INT-00R.2b đã có bằng chứng cho các lineage tổng hợp đã đạt. Phương án cho trạng thái failed đúng như fixture đã được kiểm thử. Phê duyệt vận hành và xác nhận lineage thực vẫn mở. Không thay đổi volume demo hoặc production.

Kiểm thêm SQL LF tương ứng checkout Linux. Fresh LF áp dụng 13/13. Restore lịch sử 11 checksum CRLF rồi deploy từ LF lên 13/13, giữ checksum đã ghi và fixture, drift 0. Kết quả tại `database-qa-portability-final`.

Bản ghi lỗi có checksum của SQL develop gốc và 0 bước. Catalog trước/sau resolve giống nhau. Prisma giữ lại bản ghi lỗi đánh dấu rolled back và thêm một bản ghi thành công cho delta. Fixture profile/session/Quest/schedule/execution và số dư giữ nguyên. Bằng chứng tại `database-qa-develop-recovery`. [Tài liệu Prisma về migrate resolve](https://www.prisma.io/docs/cli/v7/migrate/resolve).

Hai dump tổng hợp đã kiểm restore được giữ riêng dưới `synthetic-postgres/demo-compatible-11.dump` và `synthetic-postgres/candidate-13.dump`, có manifest SHA-256 riêng.
