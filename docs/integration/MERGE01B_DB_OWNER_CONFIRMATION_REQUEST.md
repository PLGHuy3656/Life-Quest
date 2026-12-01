# MERGE-01B — Nhờ TV1 xác nhận database đích

Bản nháp gửi TV1 / DB owner, chưa gửi.

TV1 giúp xác nhận các DB LifeQuest có thể bị tác động khi push nhánh MERGE-01, mở hoặc cập nhật PR, và merge vào develop hoặc main. Với demo local mình đã kiểm chỉ đọc. Demo đang chạy PostgreSQL 18.7, có 11 migration hoàn tất, 0 lỗi và schema public khớp bản tổng hợp đã thử nâng cấp. Mình cần TV1 xác nhận inventory và quyết định rollout cho từng môi trường thực.

Vui lòng phản hồi một dòng cho mỗi DB.

| Môi trường / mục đích và owner | PostgreSQL / migration | Catalog và lưu trữ | Backup & restore | Automation và quyết định |
| --- | --- | --- | --- | --- |
| Ví dụ demo, staging/develop, main/production hoặc xác nhận không tồn tại | Phiên bản, danh sách ordered migration_name và checksum, trạng thái finished/rolled_back và số bước đã áp dụng | Kết quả đối chiếu schema, volume hoặc dịch vụ lưu trữ | Backup gần nhất và lần restore đã kiểm | Event Git nào có thể chạy deploy/migrate, ai phê duyệt, duyệt hoặc giữ chặn |

Chỉ cần metadata đã lọc. Giữ riêng URL kết nối, mật khẩu, bản dump thực và thông tin người dùng. Nếu thấy migration 26/11 failed, vui lòng gửi checksum, số bước, trạng thái rollback và kết quả so catalog. Quy trình phục hồi trong QA chỉ áp dụng cho đúng trạng thái đã tái hiện. Nếu chưa xác nhận một DB hoặc trigger, đánh dấu **UNKNOWN** để giữ chặn môi trường đó.

[Ma trận lineage](MERGE01B_TARGET_DATABASE_LINEAGE.md) · [Tác động CI/CD](MERGE01B_CICD_DEPLOYMENT_RISK.md)
