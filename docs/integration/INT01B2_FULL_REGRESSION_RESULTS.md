# INT-01B.2 — Kết quả hồi quy và cổng retest

## Môi trường và kết quả

Primary source xuất phát từ `6c80b532a48311a1c8bf40ad4d7782dbcd64bba3`. Develop đã ghi nhận PR #31 tại `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`. Source của INT-01B.2 giữ local. Cổng kỹ thuật hiện tại **PASS sau khi đối chiếu ca retry**.

| Kiểm tra | Kết quả thực thi | Exit |
|---|---|---|
| Backend lint, Prisma generate, Babel build | Chạy trên source đã đối chiếu, build 135 tệp | EXIT=0 / EXIT=0 |
| Backend integration | 22/22, gồm ownership, auth revoke, concurrency, proof guard, Calendar, Notification và ledger | EXIT=0 |
| Prisma | 13/13 migration ở DB QA, 0 drift | EXIT=0 / EXIT=0 / EXIT=0 / EXIT=0 |
| Frontend typecheck / lint / Vite production | Tái chạy sau cập nhật cuối | EXIT=0 / EXIT=0 / EXIT=0 |
| Vitest | Tests  166 passed (166) | EXIT=0 |
| Playwright live, lần chạy toàn suite | 19 passed (11.2m), 3 failed, 22 ca đăng ký | EXIT=1 |
| Playwright live, Auth/Profile | 2 passed (3.4m) | EXIT=0 |
| Playwright live, Friends/Feed | 4 passed (2.7m) | EXIT=0 |
| Playwright mocked | 47 passed (1.3m), 47 ca đăng ký | EXIT=0 |
| Cách ly | 5/5 từ chối đầu vào sai, một kiểm positive và 7 route boundary | 1 có chủ đích ở năm ca từ chối và 0 ở ca positive |
| Fox Gate I | 32/32 SHA-256 giữa build và tag, kiểm chỉ đọc | 0 |

Chạy live sử dụng Express build và PostgreSQL 18.7 của Compose `lifequest-int01b2-qa`, chạy trên tmpfs. Các DB có tên `int01b_*`. Kiểm nonce qua PostgreSQL và API trước khi ghi fixture. Browser live có proxy localhost QA. Browser mocked dùng build production và đích proxy đóng. Bản chạy toàn suite và các lần xác minh lại được ghi riêng để giữ đúng exit thực tế. Những ca kiểm lại tập trung vào timeout hydration dưới tải và cập nhật Feed sau comment. Comment đã có trong PostgreSQL QA trước khi giao diện đọc lại ở lần đầu.

## Kết quả theo UAT

| UAT | Mức | Trạng thái | Kết quả và điều kiện |
|---|---|---|---|
| 01 | P1 | PARTIALLY_FIXED | Ảnh cắt 320×320 đồng bộ Drawer/Profile/Header trong cùng tab. Gỡ ảnh trả về initials. Lưu lâu dài cần INT-00R.2c. |
| 02 | P0 | FIXED_AND_VERIFIED | Hai tab, nhiều reload, refresh đang chạy và HTTP 503. Backend hồi quy thu hồi khi logout và invalid refresh. |
| 03 | Hoãn | DEFERRED_BY_OWNER | Kiểm kê fixture. Giữ kế hoạch dọn sau các tích hợp phụ thuộc. |
| 04 | Hoãn | DEFERRED_BY_OWNER | Calendar Moments mẫu thuộc Memories/Media. |
| 05 | P1 | PARTIALLY_FIXED | Friends incoming và post có quyền mở đúng đích, 403/404 có fallback, badge vẫn đồng bộ. Reminder có resolver, producer chưa được xác minh. |
| 06 | P0 | FIXED_AND_VERIFIED | PATCH từng trường đã có UserProfile và API khớp. Drawer giữ draft khi lỗi. Dữ liệu vẫn đúng sau F5, đăng nhập lại và đổi tài khoản. |
| 07 | P1 | FIXED_AND_VERIFIED | Fox CTA mở Notification Center live và hiển thị notification persisted. |
| 08 | P2 | FIXED_AND_VERIFIED | Tạo Task thành công mở Work Hub, Task hiện trong danh sách. Khi 503 giữ draft và URL. |
| 09 | P0 | PARTIALLY_FIXED | Task thông thường dùng execution thật và giữ Done sau reload. Đã bỏ fake Done từ ảnh. Minh chứng REQUIRED cần INT-00R.2c. |
| 10 | P0 | FIXED_AND_VERIFIED | Task con và progress Epic 1/1 sau reload. Baseline/candidate API, dữ liệu legacy và ownership được đối chiếu. |
| 11 | P0 | FIXED_AND_VERIFIED | Browser check-in lưu, reload và Today/Calendar đồng bộ. Backend kiểm ngày, lịch lặp, trùng, proof lỗi. Chính sách thưởng lịch sử vẫn mở. |
| 12 | P1 | FIXED_AND_VERIFIED | MEDIUM 20 XP, 10 Coin, Level 1, mỗi ledger đúng một dòng. Browser kiểm lên Level 2 và đồng bộ Rail/Header/Profile. |
| 13 | Mới | NEW_REQUIREMENT_DESIGNED | UI hiện 3 tim cố định. Có thiết kế Backend, policy và test chấp nhận chờ duyệt. |

## Primary và bàn giao

Primary đã đổi sang `lifequest-primary-backend:int01b2` với image ID `sha256:a20d0f04622045049a0296bf358da966ee04f2f85b466de5ecfcf372404477c8`. Frontend phục vụ `/assets/index-p7Cgw9Rv.js`, index SHA-256 `B9A55432EDF708BBF1F7CE8E5FE1BF3DEFA813AD7C6C7B876521E8333D83F71C`.
Docker chỉ recreate Backend và reload Nginx. Health trực tiếp và qua Web proxy, truy cập Web và pgAdmin đều HTTP 200. PostgreSQL, pgAdmin và Demo giữ ID container đã đối chiếu.

Web `http://127.0.0.1:45531`, API `http://127.0.0.1:45532/api/v1/health`, pgAdmin `http://127.0.0.1:45535`. SQL chỉ đọc xác nhận `lifequest_uat01`, PostgreSQL 18.7, 13 migration và named volume `lifequest-uat01_uat01_pgdata`. pgAdmin giữ `lifequest-primary_pgadmin_config`. Primary dùng Nginx 1.31.10, Node 24.22.3, Express 5.3.0, Prisma 7.10.1, React 18.3.1, Zustand 5.1.0, TanStack Query 5.108.2 và Vite 5.4.21. QA data tách biệt với dữ liệu chủ dự án và demo. Candidate giữ ranh giới Media, Messenger, Socket.IO, NiFi, FCM/APNs và AI.

P0 đã có bằng chứng cho Auth, Profile và luồng Task/Quest/Habit có proof policy hỗ trợ. P1 đã có bằng chứng XP/Coin/Level, Notification V1 và Fox CTA. Avatar lâu dài, upload proof và producer reminder vẫn là phụ thuộc. Heart đã thiết kế. Owner retest đang chờ. Bản sửa đã chạy trên Primary.

Bằng chứng tại `D:/Development/LifeQuest_Backups/INT01B2_20261130` gồm baseline browser, baseline API, candidate SQL/API, log các suite, danh mục source cuối và checksum. Xem [hướng dẫn retest](INT01B2_UAT01_RETEST_GUIDE.md).

Primary browser smoke đạt trên build mới. Trang login render, route Settings có auth guard chuyển đúng về login và /api/v1/health trả 200 qua origin Web. Không đăng nhập bằng tài khoản chủ dự án khi smoke. Kiểm tra SQL read-only đối chiếu trước/sau giữ 8 User, 4 Quest, 0 QuestExecution, 8 UserProfile, 3 Friendship và 2 SocialPost. Mốc deploy đầu quay về build cũ do PowerShell xem progress stderr của Compose là lỗi. Lượt sau xử lý đúng exit code, deployment và smoke đều đạt. QA API wrapper và Compose PostgreSQL QA đã dừng. Index Git khớp bản preflight byte-for-byte trên 1.099 mục.
