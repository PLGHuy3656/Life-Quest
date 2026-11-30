# LifeQuest — Trạng thái runtime INT-01B.1

Docker Engine 29.5.2 và Compose v5.1.4 có sẵn. Các project NiFi/monitoring dừng thuộc repo khác, nằm ngoài LifeQuest. Dự án LifeQuest đang chạy là `lifequest-int01a2`.

| Môi trường | Trạng thái và đối tượng |
| --- | --- |
| A. Demo được bảo vệ | RUNNING. Backend `lifequest-int01a2-backend-1` healthy, bind `127.0.0.1:3000`. PostgreSQL 18 `lifequest-int01a2-postgres-1` healthy, internal 5432, không publish. Network `lifequest-int01a2_default`. Named volume `lifequest-int01a2_lifequest_int01a2_pgdata` mount `/var/lib/postgresql`. DB `lifequest` xác nhận bằng transaction chỉ đọc trong container. Backend không có media mount. Không suy ra source SHA của image demo từ HEAD hiện tại. |
| B. Ứng viên integration | NOT_DEPLOYED, Git LOCAL_ONLY. Mã ở `D:/Development/LifeQuest_Integration/backend` và `front-end`. Vite dùng `VITE_API_BASE_URL=/api/v1` và proxy `VITE_DEV_PROXY_TARGET`. Cấu hình dev thông thường có fallback demo, vì vậy khởi chạy ứng viên phải chỉ định target mới. Playwright live ghi đè cả hai giá trị và kiểm proof. |
| C. QA disposable | PostgreSQL `lifequest-int01b1-2cf675a1` tmpfs, DB `int01b_2cf675a1` ở loopback `58495`; Backend wrapper `45412`; Vite live `5175`; preview mocked `4177`. Không có volume demo hoặc folder Media nối vào QA. Runtime cuối ở [regression](INT01B1_FULL_REGRESSION_RESULTS.md). |

`D:/Development/LifeQuest_Repo` là worktree lên develop, chỉ dùng tham chiếu. Không thấy `D:/Development/LifeQuest_Assets` trên máy ở lần kiểm tra. Gate I đọc asset lock và payload đã đồng bộ dưới `front-end/public/models`, cùng source Git `mascot`.

## Khởi chạy an toàn cho lần QA mới

Dùng PowerShell ở integration root. Tạo container tên mới, không chạy Compose mặc định. Ví dụ tạo PostgreSQL disposable với loopback và thư mục dữ liệu tạm:

```powershell
$qaId = [guid]::NewGuid().ToString('N').Substring(0,8)
$qaDb = "int01b_$qaId"
$qaContainer = "lifequest-qa-$qaId"
docker run --rm -d --name $qaContainer --tmpfs /var/lib/postgresql --publish 127.0.0.1::5432 -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=$qaDb postgres:18
docker port $qaContainer 5432/tcp
```

Tạo marker theo [hướng dẫn cách ly INT-01B](INT01B_TEST_ENVIRONMENT_ISOLATION.md). Đặt `DATABASE_URL` vào DB vừa tạo, `LQ_TEST_API` vào cổng loopback cao chưa dùng, `LQ_TEST_NONCE` và JWT secrets dùng một lần. Kiểm DB identity trước khi migrate. Tại bản sao Backend tạm với dependency đã cài:

```powershell
node node_modules/prisma/build/index.js migrate deploy --config prisma7.config.ts
npm.cmd run build
node tests/support/disposableServer.mjs
```

Tại `front-end`, cùng bộ biến môi trường, chạy `npm.cmd run test:e2e:live` để Playwright tự khởi Vite và xác nhận proxy. Nếu chỉ xem local, dùng hai dòng env dưới đây trước khi chạy trực tiếp Vite, không gọi bước đồng bộ asset:

```powershell
$env:VITE_API_BASE_URL='/api/v1'
$env:VITE_DATA_MODE='live'
$env:VITE_DEV_PROXY_TARGET=([uri]$env:LQ_TEST_API).GetLeftPart([UriPartial]::Authority)
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5175 --strictPort
```

Backend compose demo tự chạy migrate khi tạo lại. Không dùng nó để kiểm ứng viên. Demo thủ công hoãn tới phê duyệt và chưa có xác nhận demo hiện thời của ứng viên.

## WHAT LIFEQUEST HAS NOW — HIỆN TẠI LIFEQUEST ĐÃ CÓ GÌ

[Xem trạng thái tích lũy](LIFEQUEST_CURRENT_SYSTEM_STATUS.md).

### Biến và marker disposable

Sau khi container báo sẵn sàng, chạy các lệnh sau với biến ở ví dụ trên. Chọn cổng Backend trống trong dải 40000–65535. Secret tạo riêng trong shell, không ghi vào repo.

```powershell
$qaPort = (docker port $qaContainer 5432/tcp).Split(':')[-1]
$env:LQ_TEST_NONCE = [guid]::NewGuid().ToString('N')
$env:LQ_TEST_API = 'http://127.0.0.1:45412/api/v1'
$env:DATABASE_URL = "postgresql://postgres@127.0.0.1:${qaPort}/$qaDb"
$env:JWT_ACCESS_SECRET = [guid]::NewGuid().ToString('N')
$env:JWT_REFRESH_SECRET = [guid]::NewGuid().ToString('N')
$env:CORS_ORIGINS = 'http://localhost:5173,http://127.0.0.1:5175'
$env:BUILD_MODE = 'production'
$q = "CREATE SCHEMA test_guard; CREATE TABLE test_guard.identity (nonce text PRIMARY KEY); INSERT INTO test_guard.identity VALUES ('$env:LQ_TEST_NONCE');"
$q | docker exec -i $qaContainer psql -U postgres -d $qaDb -X -q -v ON_ERROR_STOP=1
if ($LASTEXITCODE) { throw 'Disposable marker failed' }
node --input-type=module -e "const {openVerifiedTestDatabase}=await import('./tests/support/liveIsolation.mjs'); const client=await openVerifiedTestDatabase(); await client.end()"
if ($LASTEXITCODE) { throw 'Disposable identity verification failed' }
```

Lệnh Node cuối chạy ở thư mục Backend tạm và phải đạt trước migrate. Bản sao tạm chỉ cần `src`, `prisma`, `tests`, `package.json`, `.babelrc`, `prisma7.config.ts` và dependency window hiện hành. Dừng API wrapper trước, sau đó `docker stop $qaContainer`. Kiểm tên trùng demo trước khi thực thi lệnh operator.

### Metadata đã xác nhận từ demo

Backend dùng NODE_ENV và BUILD_MODE production, PORT 3000, CRON_TIMEZONE Asia/Ho_Chi_Minh và đích DB postgres:5432/lifequest. Chỉ in metadata allowlist. Docker network là bridge với internal=false; PostgreSQL vẫn không publish host port. Named volume dùng driver local, Docker Linux mountpoint /var/lib/docker/volumes/lifequest-int01a2_lifequest_int01a2_pgdata/_data. Không có mount uploads trên backend demo.

Audit `BEGIN READ ONLY` trên demo ghi nhận 11 migration finished và 0 unfinished không rollback. QA ứng viên áp dụng 13 tệp và drift 0 trên DB mới. Hai con số thuộc hai DB khác nhau. Chưa thử nâng cấp dữ liệu demo và chưa chứng minh bản dump/restore.

## Trạng thái kết thúc checkpoint

QA STOPPED sau lượt live 20/20. Wrapper API đã dừng và container PostgreSQL QA đã thoát. Ứng viên INT-01B.1 NOT_DEPLOYED. Hai container demo INT-01A.2 vẫn RUNNING và healthy sau khi QA dừng.

## Bổ sung MERGE-01

Demo Backend và PostgreSQL healthy. QA PostgreSQL 18.7 chạy qua Compose project `lifequest-merge01-qa` ở cổng loopback 61945, API wrapper 45423, Vite live 5175, preview mocked 4173. DB QA dùng tmpfs. Không có LifeQuest NiFi runtime. Tên stack, network và volume demo kiểm riêng bằng metadata. Xem [QA nâng cấp](MERGE01_DATABASE_UPGRADE_AND_RESTORE_QA.md).

QA API wrapper và Compose PostgreSQL **STOPPED** sau Playwright live 20/20. Ứng viên **NOT_DEPLOYED**. Hai container demo vẫn healthy sau khi QA dừng.
