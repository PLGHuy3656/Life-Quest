# LifeQuest — Chính sách migration local sau MERGE-01C

Nhóm dùng database trên từng máy. Staging và production **NOT_APPLICABLE**. Git merge không cấp quyền migrate database của người khác. Không dùng Compose demo làm lối vào UAT hoặc migration.

| Lịch sử DB local | Điều kiện và đường xử lý |
| --- | --- |
| DB mới | Provision DB mới mang tên riêng. Xác minh identity trước khi dùng canonical Prisma deploy 13 migration, giữ 25/11 và delta 26/11. |
| 10 migration tương thích | Khớp tên, thứ tự, nội dung/checksum hợp lệ và catalog của tiền tố main. Backup đã kiểm restore, cùng DB owner duyệt. Sau đó áp dụng ba migration còn thiếu qua Prisma. |
| 11 migration tương thích | Khớp tiền tố 11 với delta 26/11 và catalog. Khi được DB owner duyệt, áp dụng hai migration 28/11. Demo hiện có lineage này nhưng chưa có phép nâng cấp. |
| 13 migration tương thích | Đối chiếu đủ tiền tố và catalog, không có thay đổi để apply. Dùng migrate status và catalog audit khi cần. |
| 26/11 failed như QA | Prisma phục hồi chỉ phù hợp khi DB đúng tiền tố 10, bản ghi failed đúng checksum gốc, 0 bước, không rolled back, catalog khớp và không có DDL partial hoặc lỗi khác. Backup kiểm restore và DB owner phải duyệt quy trình riêng trước resolve. |
| Khác hoặc không rõ | Dừng. Không sửa checksum hay đánh dấu applied/rolled back để vượt lỗi khác. Cần phân tích catalog và lịch sử riêng. |

Trong session psql đã kết nối đúng DB local, đọc metadata trước khi dùng Prisma. Không dán URL kết nối, dữ liệu thật hoặc mật khẩu vào PR.

```sql
BEGIN READ ONLY;
SELECT current_database(), current_user, current_setting('server_version');
SELECT migration_name, checksum, applied_steps_count,
       finished_at IS NOT NULL AS finished,
       rolled_back_at IS NOT NULL AS rolled_back
FROM "_prisma_migrations"
ORDER BY started_at;
COMMIT;
```

Trước khi áp dụng trên DB do mình quản lý, tạo dump custom ở thư mục bảo mật ngoài Git. Phục hồi thử vào DB mới tên khác bằng `pg_restore --exit-on-error` và đối chiếu schema, migration records, baseline counts và quan hệ. Ví dụ PowerShell dưới đây giả định `$sourceDbUrl` và `$restoreDbUrl` được nạp riêng từ local secret manager và đã được xác minh. Không dùng lại URL production/demo. Tránh `--clean` trên DB đã có dữ liệu.

```powershell
pg_dump --format=custom --no-owner --no-acl --file "$backupFile" --dbname "$sourceDbUrl"
if ($LASTEXITCODE) { throw 'Dump failed' }
pg_restore --list "$backupFile"
pg_restore --exit-on-error --no-owner --no-acl --dbname "$restoreDbUrl" "$backupFile"
if ($LASTEXITCODE) { throw 'Restore rehearsal failed' }
```

Trên DB đã được chính chủ duyệt và có `DATABASE_URL` trỏ đúng, chạy từ Backend ứng viên `npm run prisma:migrate:deploy` và kiểm `npx prisma migrate status --config prisma7.config.ts`. Với history failed chỉ dùng runbook đã review riêng theo [bằng chứng recover QA](MERGE01_DATABASE_UPGRADE_AND_RESTORE_QA.md). Đối chiếu LF/CRLF với [ma trận checksum cũ](D:/Development/LifeQuest_Backups/MERGE01_20261130/database-qa-run2/checksums.json) và giữ checksum đã ghi.
