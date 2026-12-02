# MERGE-01 — Kết quả regression

Kết quả chạy mới trên mã ứng viên. Log lưu tại `D:/Development/LifeQuest_Backups/MERGE01_20261130/regression`. Kế thừa test INT-01B.1, giữ nguyên assertions và tăng coverage tương thích route Quest-scoped trong ca Backend có sẵn.

## Kết quả đã ghi nhận trên ứng viên

| Gate | Kết quả |
| --- | --- |
| Backend lint, Prisma generate/validate, build Babel | Exit 0. Compile 135 tệp. |
| Node Backend integration | 22/22, fail/skipped 0. Kiểm Auth/session, ownership Profile/Friends, block/unblock, Notification, EventBus/cron, Productivity/Gamification/Streak và Social văn bản. |
| QA isolation | Kiểm dương đạt. 5/5 đích sai hoặc nonce sai bị chặn. |
| Route boundaries | Private /users/me, /friends và /notifications từ chối khách 401. /media, /uploads, /messages và /socket.io trả 404 trên ứng viên. |
| Frontend typecheck, lint, Vite production build | Exit 0. Cảnh báo kích thước chunk đã ghi log. |
| Vitest | 166/166, 36 tệp, exit 0. |
| Fox Gate I | 32/32 SHA-256, chép cache LFS theo hash từ payload đã xác minh. Mã nguồn và lock không đổi. |

Probe Habit backfill vẫn tăng 30→40 XP trên fixture, ghi nhận issue policy còn mở. Dùng build sạch và verify route giữ hợp đồng từ develop. Log Backend ở `regression-final`, Frontend unit/build ở `regression`. Lượt đầu công cụ log bị lỗi mã hóa dấu check trên Windows. Sau khi sửa luồng log và dùng DB rỗng mới, Backend chạy đủ. Lượt Playwright đầu sau đó dừng trước ca đầu tiên do timeout ở bước proxy identity. Lượt tiếp theo dùng phiên QA riêng.

| Playwright | Kết quả cuối |
| --- | --- |
| Live | 20/20, gồm 3 ca Notification V1 và Friends 3 tài khoản. Exit 0. |
| Mocked | 47/47, gồm viewport matrix. Exit 0. |

Lượt chạy cuối hẹn live và mocked tuần tự. Proxy identity qua Vite đạt trước khi bắt đầu live, không skip. Một lượt mocked trước đó chưa chạy do Windows từ chối tên log có dấu hai chấm. Log cuối và 46 ảnh live nằm trong `regression-browser`. Mocked Playwright tự ghi ảnh vào đường dẫn fixture trước khi ảnh được chuyển vào thư mục bằng chứng. Ảnh QA không nằm trong commit ứng viên.
