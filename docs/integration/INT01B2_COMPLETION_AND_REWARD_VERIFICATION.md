# INT-01B.2 — Completion và Reward

Chuỗi live bắt đầu từ Task Detail hoặc Habit check-in, qua `POST /executions` và `POST /executions/:id/complete`. Controller xác thực rồi service kiểm tra chủ sở hữu, trạng thái và proof. Transaction khóa luồng cập nhật, claim execution, lưu mốc Task ngoài lịch lặp và dùng policy hiện hành để cập nhật UserGamification, XpTransaction, CoinTransaction. Quest trên giao diện là Goal, Epic là Milestone và Task là Quest. Repository chiếu mốc từ execution đã lưu cho Task legacy, giữ dữ liệu lịch lặp tách biệt. Tính tiến độ Epic/Quest dùng Task list đã invalidate sau completion.

Ảnh trong Task được preview local. Nút có thể giả báo Done được bỏ ở live. Proof REQUIRED tiếp tục đi qua guard Backend và cần Media riêng tư trong INT-00R.2c. Habit tính completion theo ngày occurrence và schedule. Lịch Habit mới dùng Asia/Ho_Chi_Minh. Chính sách thưởng cho occurrence lịch sử vẫn là khoảng trống trong roadmap hiện tại.

Các test giữ xác minh mức mặc định LOW 10 XP/5 Coin, MEDIUM 20/10 và HIGH 30/15, ngưỡng Level 2, concurrent completion, quyền sở hữu, proof guard và ledger. Browser kiểm tra đường dẫn Task con → execution → reload → Epic 1/1, và Task/Habit/Reward ở các spec đã có. Kết quả và exit code nằm trong [báo cáo hồi quy](INT01B2_FULL_REGRESSION_RESULTS.md).

So sánh hai image thật trên hai DB QA riêng. Image `6c80b53` trả execution COMPLETED nhưng đọc Task con thấy `completedAt=null`. Image `int01b2` trả timestamp giống PostgreSQL. Query read-only cho Task MEDIUM trả `20|10|1|1|1|t` theo tổng XP, số dư Coin, Level, số dòng XP, số dòng Coin và dấu so khớp timestamp. Chỉ trên fixture QA, khi đặt cột legacy của Task về null, GET detail/list phục hồi timestamp từ execution hiện hữu.
