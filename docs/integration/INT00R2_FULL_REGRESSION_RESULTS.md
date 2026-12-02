# INT-00R.2 — Kết quả regression

Windows PowerShell, Node 24.21.0, npm 11.19.0, Prisma 7.10.1, PostgreSQL 18. Backend build và Browser QA dùng bản sao tạm. HTTP chạy qua loopback và PostgreSQL mới dùng tmpfs. Bản đã test lấy từ working tree sau khi sửa Friends.

| Kiểm tra | Kết quả |
| --- | --- |
| Backend `npm.cmd run lint` | Đạt. |
| `prisma validate`, `prisma generate`, `babel ./src -d ./build/src --copy-files` | Đạt. Babel biên dịch 135 tệp. |
| `prisma migrate deploy/status/diff`, health | 13/13, status up to date, drift 0, API trả 200 và database connected. |
| Backend `node --test --test-reporter=spec` | 23 ca riêng biệt đều có lần đạt qua hai lượt, gồm 22 ca hiện có và 1 ca Friends với ba tài khoản. Lượt đầu sau cô lập phụ thuộc ghi 20/23 đạt; ba ca Auth/Quest bị ảnh hưởng bởi fixture đã có trên DB. Chạy `questMilestoneAndAuth.test.mjs` với DB trắng và secret test khớp cấu hình cho 4/4. |
| Frontend `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test -- --silent` | Đạt, 166/166 Vitest ở 36 tệp. |
| Vite build từ working tree | Đạt với output ngoài repo, có cảnh báo chunk lớn. Dùng assets đã có. |
| Mocked Playwright trên bản build mới | 45/47 đạt. Habit Duel thiếu feedback và Dashboard thiếu level badge trong harness hiện tại. Không sửa UI tại checkpoint. |
| Live Playwright | Chạy bản sao spec với URL loopback 45321 và thư mục ảnh tạm. Xem tổng kết bên dưới. |
| Fox V2 | 32/32 SHA-256 khớp Gate I asset lock, không phát sinh thay đổi asset. |
| Messenger, Socket.IO, Media, Duo, Memories, AI Studio mới | Chỉ rà nguồn, chưa chạy runtime. |

Probe Habit lịch sử đã quan sát XP tăng. Tên probe và trạng thái test xanh không phải bằng chứng đã đóng lỗi. Reward chống trùng cùng execution và các test Streak/Notifications hiện hữu có ca đạt, nhưng policy historical reward và regressions trình duyệt vẫn chặn phê duyệt.

## Sự cố cách ly của test cũ

Lần đầu API chưa lắng nghe, chỉ 3 ca không dùng HTTP đạt. Lần tiếp theo phát hiện hai test cũ vẫn gọi Compose demo trực tiếp dù đã đặt TEST_API_BASE_URL. Một lệnh UPDATE fixture nhắm ID quest tổng hợp ở DB cô lập đã được gửi tới demo. Truy vấn lại trong transaction chỉ đọc thấy **0** quest demo trùng bốn ID test trên DB cô lập. Subprocess notification nhắm user test không tồn tại ở demo đã báo lỗi. Chưa thấy bản ghi demo bị thay đổi qua các phép kiểm tra này. Lượt Playwright dùng config gốc cũng đã dừng khi phát hiện một số spec hardcode cổng demo; không dùng lượt này làm bằng chứng cô lập. Các lượt sau dùng bản sao test trỏ đúng DB disposable, không chỉnh test repo.
Live Playwright ghi nhận 3 ca đạt (Auth/Profile và hai ca Friends/Private Social), 16 ca chưa có kết quả khi dừng tại gate regression. Không phát hành ứng viên.
