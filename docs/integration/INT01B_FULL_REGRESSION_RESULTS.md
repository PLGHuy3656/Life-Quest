# INT-01B — Regression

Windows, Node v24.21.0, npm 11.19.0, Prisma 7.10.1, PostgreSQL 18 dùng tmpfs. Backend build ở thư mục tạm và có 13 migration đã áp dụng. Cấu hình chạy live dùng API `45411`, PostgreSQL `57446`, proxy Playwright `5175`. Không dùng kết quả live INT-00R.2 làm số liệu cho checkpoint này.

| Suite | Đạt | Lỗi | Bỏ qua | Bị chặn |
| --- | ---: | ---: | ---: | ---: |
| Node Backend integration, `node --test --test-concurrency=1 --test-reporter=spec tests/integration/*.test.mjs` | 22 | 0 | 0 | 0 |
| Frontend `npm.cmd test -- --silent` | 166 | 0 | 0 | 0 |
| Mocked Playwright, bản build mới, 1 worker | 47 | 0 | 0 | 0 |
| Fox Gate I, SHA-256 từng asset | 32 | 0 | 0 | 0 |

Frontend typecheck/lint và Vite build đạt. Bundle dùng output tạm và asset có sẵn, còn cảnh báo chunk size. Backend build đạt, gồm Prisma generate và 135 tệp Babel. Playwright chạy sequential với 1 worker. Lượt khởi động cấu hình live đầu gặp `backend/jsconfig.json` có sẵn rỗng do Playwright đi xuyên vào helper DB. Đã chuyển kiểm DB sang Node subprocess dùng cùng helper và giữ nguyên config backend cũ. Discovery sau sửa nhận 20 test trong 7 tệp. Live là lượt riêng sau mocked.

## Hai ca mocked trước đây

- Habit Duel là lỗi ứng dụng. Effect reset feedback phụ thuộc callback `onClose` đổi theo render. Submit làm render lại và xóa feedback. Tách reset theo dialog/habit khỏi listener Escape, không đổi quy tắc Duel. Assertion hiện hữu chạy lại nguyên.
- Dashboard là thiếu fixture đăng nhập. Badge có điều kiện tài khoản đăng nhập. Test kiểm không hiện với guest, vẫn kiểm sheet mở/đóng bằng Escape, rồi login bằng response API stub và kiểm badge hiện với tài khoản đã xác thực. Không hạ điều kiện của assertion badge.

Backend probe vẫn quan sát XP tăng ở check-in lịch sử. Status PASS của probe chỉ ghi nhận hành vi. Xem [vấn đề chính sách](INT01B_HISTORICAL_HABIT_REWARD_ISSUE.md).

## Live Playwright — kết quả cuối

`node node_modules/@playwright/test/cli.js test --config playwright.live.config.ts --output <temp>/live-complete` chạy hết **20 ca** tuần tự. **17 đạt, 3 lỗi, 0 bỏ qua, 0 bị chặn**. Exit 1. Lỗi đều trong `notifications.live.spec.ts` INT-02D:

- A/B/C và F dừng trước kiểm nội dung khi tìm `notification-bell-btn`. Giao diện hiện dùng `header-notifications-bell-btn`.
- D/E dừng ở `notification-unread-badge`. Snapshot có nút thông báo với badge 1; selector thực tế là `header-notifications-badge`.
- Ba ca chưa chạy tới phần assertion còn lại về inbox, mark-all-read và phục hồi lỗi. Không thay đổi behavior Notification hay bỏ assertion để báo xanh. Backend Notification regression và live Friends có luồng Notification thực tế vẫn đạt ở phạm vi đã chạy.

Ca focused Friends chạy riêng đạt 1/1 và chạy lại đạt trong bộ 20. Auth/Profile đạt ở bộ 20, gồm lưu displayName/title/bio, reload để restore, cập nhật settings và đổi account. SQL kiểm kết thúc luồng Friends tìm được quan hệ DECLINED, không còn blockedAt/acceptedAt. Prisma status up to date với 13 migration, drift exit 0. Không dùng kết quả của lần thử bị guard font chặn hoặc lỗi load jsconfig làm kết quả cuối.

**Cổng INT-01B: LIVE_VERIFIED cho Profile và Friends.** Release toàn stack vẫn BLOCKED. Demo thủ công chưa nghiệm thu.
