# UAT-01 — Runtime và lưu trữ

> Hướng dẫn lịch sử MERGE-01B. Project UAT cũ hiện đã dừng và volume được dùng bởi Primary. Dùng [UAT-01 chính thức](MERGE01C_OFFICIAL_UAT01.md) để khởi động, tuyệt đối không mở hai PostgreSQL cùng volume.

| Hạng mục | Địa chỉ và trạng thái |
| --- | --- |
| UAT Web | [Trang đăng nhập](http://127.0.0.1:45531/login), Nginx proxy `/api/v1` trên cùng origin |
| UAT Backend | [Health qua cổng Backend](http://127.0.0.1:45532/api/v1/health), loopback. Image `lifequest-uat01-backend:e83bf2b` là Backend MERGE-01. |
| UAT PostgreSQL | `lifequest_uat01`, service `postgres:5432` trong mạng `lifequest-uat01_uat01`. Không publish 5432 lên host. |
| UAT storage | Named volume `lifequest-uat01_uat01_pgdata` mount `/var/lib/postgresql`. Project `lifequest-uat01`. |
| Preview Baseline FE-19E | [Baseline UI](http://127.0.0.1:45533/), static, chỉ đọc |
| Preview contributor | [Contributor UI](http://127.0.0.1:45534/), static, chỉ đọc. Hai preview dùng project `lifequest-uireview-merge01b`. |
| Protected demo | Backend loopback 3000 và DB `lifequest` riêng. Project `lifequest-int01a2`. |

Cấu hình operator ở `D:/Development/LifeQuest_UAT01`. `.env.uat01` và `accounts.local.json` là tệp local chỉ cho UAT, ngoài Git. Chúng không dùng credential demo. Source Backend lấy từ Git snapshot. Frontend build với `VITE_DATA_MODE=live` và `VITE_API_BASE_URL=/api/v1`. Preview chỉ có frontend static, không forward API; CSP giới hạn connect theo origin. Người dùng có thể thấy tương tác mẫu chạy trong browser store. Không dùng preview để nghiệm thu persistence.

## Khởi động và dừng UAT

```powershell
$uat = 'D:/Development/LifeQuest_UAT01'
docker compose -p lifequest-uat01 --env-file "$uat/.env.uat01" -f "$uat/compose.yaml" config --quiet
docker compose -p lifequest-uat01 --env-file "$uat/.env.uat01" -f "$uat/compose.yaml" up -d --wait
docker compose -p lifequest-uat01 --env-file "$uat/.env.uat01" -f "$uat/compose.yaml" ps
Invoke-RestMethod 'http://127.0.0.1:45531/api/v1/health'
docker compose -p lifequest-uat01 --env-file "$uat/.env.uat01" -f "$uat/compose.yaml" stop
```

Lệnh `stop` giữ volume và tài khoản. Khi Resume dùng lại cùng project, volume và secret local. Nếu 45531 hoặc 45532 bị tiến trình khác chiếm, dừng để đối chiếu trước khi dùng lại. PostgreSQL luôn không có host port.

Bootstrap SQL tạo từ Prisma 13 migration trên container tmpfs riêng. Đã kiểm drift 0, 13 bản ghi Prisma và 0 dòng dữ liệu ứng dụng trong SQL. PostgreSQL entrypoint chỉ nạp SQL khi volume UAT hoàn toàn mới. Backend UAT chạy thẳng server và không tự gọi Prisma migrate khi start/restart. Điều này tách thao tác provision UAT đầu tiên khỏi cổng migration persistent của demo/staging/production. Không sử dụng file compose mặc định của repo để chạy UAT. Compose demo dùng startup migration khác.

## Khởi động và dừng preview

```powershell
$uat = 'D:/Development/LifeQuest_UAT01'
docker compose -p lifequest-uireview-merge01b -f "$uat/review.compose.yaml" up -d
docker compose -p lifequest-uireview-merge01b -f "$uat/review.compose.yaml" stop
```

Hai preview chạy từ bản build Frontend tại SHA cố định với API bị chặn. DB, Socket.IO, Media và AI Backend của contributor không khởi chạy. Không nhập thông tin đăng nhập thật trên preview.

Hồ sơ runtime này mô tả local UAT-01. Giữ riêng approval của demo, staging và production theo [cổng MERGE-01B](MERGE01B_FINAL_APPROVAL_CHECKLIST.md).

Audit sau restart xác minh PostgreSQL UAT có 13 checksum khớp canonical và 0 failed. 164 khối DDL chuẩn hóa trùng bootstrap, SHA-256 `0bdd4a615843b1aa976eeba27bb0605e30aec84847929a0cb60cc5b592e03d63`. `docker port` của UAT PostgreSQL không có binding ra host. Sáu tài khoản tổng hợp và hai quan hệ bảo toàn sau stop/start, trong đó hai tài khoản riêng cho Owner login lại thành công. UAT đang chạy để Owner vào nghiệm thu. [Hướng dẫn thủ công](MERGE01_UAT01_MANUAL_TEST_GUIDE.md)
