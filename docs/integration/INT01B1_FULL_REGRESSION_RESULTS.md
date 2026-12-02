# INT-01B.1 — Kết quả regression

## Backend và migration

Windows PowerShell, Node 24.21.0/npm 11.19.0, PostgreSQL 18 tmpfs. DB `int01b_2cf675a1` bind 127.0.0.1:58495. API test wrapper 127.0.0.1:45412, Vite live 5175. DB proof bằng marker, HTTP nonce và proxy check từ harness hiện có. Kiểm dương đạt, 5/5 kiểm âm đã từ chối thiếu URL, cổng demo, tên DB demo, nonce sai ở HTTP và nonce sai ở DB. Demo chỉ được kiểm metadata bằng truy vấn audit chỉ đọc, không dùng làm test target.

- Prisma validate, migrate deploy/status và migrate diff đều exit 0. 13/13 migration và không drift trong schema public.
- Backend lint từ working tree đạt exit 0. Lint lần đầu trên bản sao tạm thiếu ESLint config, exit 2 do harness; đã chạy lại trong thư mục Backend đúng.
- Build Backend tạm đạt exit 0, tạo Prisma client và Babel 135 tệp.
- `node --test --test-concurrency=1 --test-reporter=spec tests/integration/*.test.mjs` đạt 22, lỗi 0, bỏ qua 0, bị chặn 0, exit 0. Probe backfill vẫn thấy XP tăng, giữ issue policy mở. Test chống trùng cùng execution/ledger và Notification dedupe hiện hữu đạt.

## Notification live tập trung

Sau sửa UI/app, ca A–C và F đạt. Ca D–E ở lượt đầu bị match cả nút tab settings và bell; scope bell trong banner rồi chạy lại đạt. Ca A–C cho A đối chiếu badge cập nhật trước reload, mở lại Center, đọc một, điều hướng hợp lệ khi post synthetic đã bị xóa, mark-all-read và truyền trạng thái qua reload. Truy vấn chỉ đọc disposable xác nhận 4/4 hàng của fixture có readAt. Ca D–E xác minh khi tắt preferences backend không tạo Poke notification mới, owner A/B tách biệt, A→B→A giữ trạng thái, cross-account POST read trả 404. Ca F mô phỏng đứt đường truyền, mở lỗi, Retry tới API thật và kiểm UUID bị thiếu trả 404 đúng code. Không sử dụng fixture response giả cho live.

## Frontend

Chạy theo thứ tự backend suites, tsc/lint/Vitest/Vite build, mocked Playwright 1 worker với output tạm, live Playwright 1 worker trên source cuối. Fox Gate I SHA-256 đạt 32/32. Kết quả bản cuối.

| Kiểm tra Frontend | Kết quả | Exit |
| --- | --- | --- |
| TypeScript, ESLint, Vite production build | Đạt cả ba | 0 |
| Vitest | 166/166, 36 tệp | 0 |
| Mocked Playwright | 47/47 | 0 |
| Live Playwright | 20/20, không retry hoặc skip ở lượt cuối | 0 |
| Fox Gate I | 32/32 SHA-256 | 0 |

Lượt live cuối chạy 4,8 phút. Ba ca Notification V1 và ca Friends với ba tài khoản đạt trong cùng lượt. Lint Frontend từng báo dependency của callback Retry; sửa tham chiếu refetch ổn định và lint bản cuối đạt. Backend có cảnh báo deprecation từ pg khi chạy wrapper, các suite vẫn đạt.

## Cổng chấp nhận

**PASS WITH CONDITIONS.** Notification V1 và Profile/Friends đạt live trên stack cô lập. QA đã dừng, ứng viên chưa deploy, demo cũ vẫn healthy. MERGE01 là kế hoạch local và còn điều kiện về ứng viên sạch, kiểm upgrade bảo toàn dữ liệu và Owner phê duyệt. Full-stack release còn bị chặn.

## WHAT LIFEQUEST HAS NOW — HIỆN TẠI LIFEQUEST ĐÃ CÓ GÌ

[Xem trạng thái tích lũy](LIFEQUEST_CURRENT_SYSTEM_STATUS.md).
