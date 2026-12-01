# INT-00R.2c — Hồi quy và bàn giao

Kết luận **PASS WITH CONDITIONS**. Avatar và proof đã chạy trên Docker QA. Habit calendar và thống kê dài hạn còn phạm vi đã giao INT-01D. Trạng thái release ở Primary và Git độc lập.

## Kết quả thực thi

| Kiểm tra | Kết quả |
|---|---|
| Backend integration bản cuối | 24/24 · exit 0 |
| Vitest lượt chạy cùng các suite khác | 165/166, một ca timeout · exit 1 |
| Vitest chạy lại toàn bộ với 2 worker | Tests  166 passed (166) · exit 0 |
| Playwright mocked | 47 passed (2.1m) · exit 0 |
| Playwright live lượt đầu | TimeoutError: The operation was aborted due to timeout · exit 1 |
| Playwright live lượt toàn bộ sau timeout setup | 1 failed / 21 passed (11.7m) · exit 1 |
| Playwright live, lượt toàn bộ với fixture đã sửa | 2 failed / 20 passed (11.3m) · exit 1 |
| Playwright live, lượt toàn bộ cuối | 22 passed (9.7m) · exit 0 |
| Prisma | 13/13, fresh và upgrade, drift 0. Không đổi schema. |
| Fox Gate I | 32/32 SHA-256. |
| Asset/build | Babel và Prisma generate 141 tệp, FE lint/typecheck/Vite production build exit 0. |
| Isolation | 5 đích sai bị từ chối, nonce API và DB dương tính. |
| Persistence | SHA-256 3/3 sau restart, recreate và restore. |

Lượt live đầu timeout ở nonce proxy trước khi chạy ca. Lượt full riêng tăng thời hạn nonce thành 20 giây trong staging QA. Hai fixture dương tính cũ còn thiếu bước gửi ảnh, nên đã bổ sung upload bytes và giữ nguyên các kiểm tra kết quả, ownership và reward. Host Vitest với 2 worker đặt timeout 60 giây và giữ assertions. Ứng viên compile dùng source hiện hành. Báo cáo giữ từng exit code và log tách riêng. Backend bổ sung xử lý giữ file khi kết quả COMMIT chưa xác nhận, sau đó chạy lại 24 test và thử rollback metadata trên image cuối.

## Các gate tính năng

| Gate | Trạng thái |
|---|---|
| Avatar, crop, replace, remove | LIVE_VERIFIED trên QA và có smoke trên Primary. Backend xác minh bytes quá restart/recreate/restore, và lỗi giữ avatar cũ. |
| Mandatory Task photo, gồm Quest/Epic | LIVE_VERIFIED trên QA và có smoke trên Primary. Server bắt buộc ảnh đã lưu ở đúng execution cho cả Task legacy có flag NONE. |
| Mandatory Habit photo | LIVE_VERIFIED trên QA và có smoke trên Primary. Đúng lịch/ngày, không thưởng trùng, hợp đồng lịch trả đúng execution và ảnh. |
| Habit Detail và lịch bốn tuần | PARTIALLY_LIVE. Layout gốc, 28 ngày và tuần nối dữ liệu. Current/best toàn lịch sử, xem ảnh/reward theo ngày chờ INT-01D. |
| XP/Coin/Level | Backend 24/24. Reward và ledger một lần. |
| Media ACL và storage | Docker QA đã qua quyền, file giả quá limit, file lưu và restore. |
| Migration | Tái dùng 13 migration. Cổng phê duyệt migration mới không phát sinh. |
| Publication Git | LOCAL_ONLY. HEAD `6c80b532a48311a1c8bf40ad4d7782dbcd64bba3`, develop `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`. Ancestry contributor vẫn riêng. |

## Runtime thực tế

Primary đã qua smoke với Backend `sha256:86568c17ebbfbd8a58ea956ff83e7e08514c2915bded1656aa216c28869b3262`, Web entrypoint `/assets/index-Dr4wqIZ_.js` và index SHA-256 `AC6409F8FD3B70178A6F828B9F61912304C9D63FB3626F42C1D6DD2842C28D6D`. Backend có volume `lifequest-primary_media_data` tại `/app/storage/media`. Docker Desktop báo mountpoint `/var/lib/docker/volumes/lifequest-primary_media_data/_data`. PostgreSQL và pgAdmin vẫn dùng container và volume cũ. Snapshot digest chỉ đọc của bảy bảng UAT khớp trước/sau.

- [Web](http://127.0.0.1:45531/login)
- [Backend Health](http://127.0.0.1:45532/api/v1/health)
- [pgAdmin](http://127.0.0.1:45535/login)
- PostgreSQL nội bộ `postgres:5432/lifequest_uat01` và volume `lifequest-uat01_uat01_pgdata`. Primary dùng Nginx, Express, Prisma, PostgreSQL, pgAdmin, Sharp, React, Zustand và TanStack Query.

Bằng chứng lưu ở `D:/Development/LifeQuest_Backups/INT00R2C_20261201`, gồm source snapshot, log suite, kiểm SQL, hash và backup synthetic. [Hướng dẫn manual UAT](INT00R2C_MANUAL_UAT_GUIDE.md) và [kiểm backup/restore](INT00R2C_MIGRATION_AND_RESTORE_QA.md).

Sau deploy, Chromium đã render login, kiểm chuyển hướng auth guard và API cùng origin. Qua proxy Primary, GET ảnh khi chưa xác thực trả 401 và route uploads legacy trả 404. QA đã dừng và volume bằng chứng được giữ. Các thử nghiệm upload/restore chỉ ghi dữ liệu cô lập. Bước kiểm ảnh trên Primary thuộc manual retest của chủ dự án.
