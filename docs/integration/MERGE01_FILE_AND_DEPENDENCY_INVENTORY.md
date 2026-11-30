# MERGE-01 — Inventory tệp và phụ thuộc

Preflight ghi riêng 78 mục staged, 30 unstaged và 371 untracked. Trong untracked, 153 tệp thuộc mã nguồn, cấu hình ví dụ, test và tài liệu đủ điều kiện sao lưu. 169 build output và 49 ảnh QA lịch sử được kiểm kê riêng. Các tệp ignored và dữ liệu DB thật nằm ngoài snapshot. Inventory theo từng đường dẫn và phân loại nằm trong `MERGE01_20261130/untracked-inventory.json`, `index-inventory.json`, `worktree-inventory.json` và `candidate-source-allowlist.txt`.

| Phần | Phụ thuộc được chọn |
| --- | --- |
| Auth và Profile | Rotation/session, HTTP client chống stale response, React Query scope theo danh tính, Users/settings, thống kê hiện có của Today, Goal, Gamification, Streak |
| Friends | Router/controller/service/repository, blocked list theo owner, API client và UI adapters. Điều hướng Profile và shared dialogs |
| Notification V1 | EventBus, REST, preferences, recurring polling và producer từ Friends/Poke/Feed, job Streak/Duo/Challenge đã được Owner duyệt |
| Productivity và Gameplay | Các hunk INT-01B.1 đã duyệt cho Task/Habit/Quest/Calendar và đồng bộ XP/Coin, phụ thuộc lịch và múi giờ, test giữ contract Quest-scoped có sẵn trong develop |
| Backend runtime | Build sinh Prisma Client, Babel, CORS allowlist, health, startup và graceful shutdown đã kiểm, Prisma 26/11 dạng delta |
| QA | Toàn bộ bộ test đã phát hiện, wrapper kiểm nonce HTTP/DB, browser global setup và asset lock. Compose PostgreSQL QA riêng trong thư mục bằng chứng |
| Tài liệu | Tám báo cáo và các trạng thái tích lũy được chọn, thiết kế Notification V2 giữ nguyên nội dung nguồn |

Deferred gồm Media binary/private gateway, Socket.IO, Messenger, AI Studio, Mobile, NiFi và cutover Docker. Không port compose demo, .env thật, dump, ảnh QA cũ, build output, dependencies hoặc Fox source asset vào diff ứng viên.

Đối chiếu 127 đường dẫn mã/test. Có 122 tệp trùng snapshot sau khi chuẩn hóa line ending. Năm tệp được hòa giải cho route Quest-scoped, gồm controller, router, validation, router chung và ca integration hiện có. /executions tiếp tục nhận questId theo body hoặc filter. /quests/:questId/executions lấy questId từ path và vẫn áp dụng xác thực/ownership. Tất cả đường dẫn nằm trong allowlist của snapshot.
