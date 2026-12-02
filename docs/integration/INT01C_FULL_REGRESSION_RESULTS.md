# INT-01C — Kết quả hồi quy và Primary

| Hạng mục | Kết quả |
| --- | --- |
| Backend tích hợp | 24/24. Kiểm route, Auth, ownership, proof, giao dịch XP/Coin và các job hiện có. |
| Vitest | 166/166, 36 tệp. |
| Playwright mocked | 47/47. |
| Playwright live | **22/22** trong một lượt toàn suite (7.2m), một worker, 0 retry. |
| Prisma QA | 13 migration hiện có, status/validate đạt, schema drift 0. |
| Build và lint | Backend và Web build đạt. Lint hai đầu và typecheck Web đạt. |
| Fox Gate I | 32/32 SHA-256 so tag, trên ứng viên và Primary. |
| Primary | Web và API cùng origin, API trực tiếp, pgAdmin trả HTTP 200. Smoke Chromium kiểm đăng nhập và auth guard. |

Playwright live dùng Backend đã build, PostgreSQL 18 disposable, ảnh QA riêng và Vite proxy có xác thực nonce; các probe âm từ chối sai database, port demo và nonce. Lượt rà soát đầu có 18/22 do bước UI assertion cần cập nhật ở Friends, Epic và lỗi ảnh đã Việt hóa, cùng một lần transport ECONNRESET. Kết quả chấp nhận ở hàng trên lấy từ một lượt toàn bộ sau sửa, không gộp rerun từng ca. Sau đó dùng build Web và image Backend đã đối chiếu cho Primary.

| Dấu vết Primary | Giá trị |
| --- | --- |
| Project | `lifequest-primary` |
| Backend | `lifequest-primary-backend:int01c` / `sha256:831f9d287a9a3f527b0095d934f00ec56ab8ad0689d1d72666fb8da60433b903` |
| Web | `/assets/index-BCfsYa6Z.js`, SHA-256 HTML `9AA3FE2ED46D26C770EB124DD9E6099D4671365E01AF7E870286004C01A0D27F` |
| PostgreSQL | `lifequest_uat01`, 13 migrations đã áp dụng, volume `lifequest-uat01_uat01_pgdata` |
| Media | `lifequest-primary_media_data:/app/storage/media`, checksum tệp trước/sau trùng |
| pgAdmin | `lifequest-primary_pgadmin_config`, server cấu hình `postgres:5432/lifequest_uat01`. |
| Dữ liệu | Digest SQL trước/sau trùng trên 12 bảng đã kiểm, gồm hồ sơ, Task, execution, lịch, Quest, Epic, quan hệ, proof/Media và giao dịch thưởng. Container PostgreSQL và pgAdmin cùng ID. |

Giữ bằng chứng QA, snapshot có 358 mục hash, bản rollback và SHA-256 ứng viên trong `D:/Development/LifeQuest_Backups/INT01C_20261201`. Log chính là `live-acceptance/playwright-live.log` và `deploy-primary.log`. [Hướng dẫn manual UAT](INT01C_MANUAL_UAT_GUIDE.md)
