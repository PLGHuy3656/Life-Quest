# INT-01B.2 — Đề xuất Heart Backend

`PlayerStatsRail` hiển thị hằng số `DEFAULT_HEARTS = 3`. Đây là mặc định giao diện. Schema đã rà soát chưa có số dư Heart hoặc ledger phạt. Streak, lịch, execution và job định kỳ hiện có thể cung cấp mẫu tính ngày và cách lập lịch. Số tim khởi tạo Backend cần chủ dự án duyệt, với 3 là giá trị tham chiếu từ UI.

Mỗi ngày địa phương đã đóng dùng Asia/Ho_Chi_Minh. Tập bắt buộc gồm duy nhất từng occurrence theo lịch Task/Habit đủ điều kiện tại ngày đó. Task con được tính qua cùng occurrence, một lần. Việc lập/xóa lịch giữa ngày, hạn chốt completion và quyền sửa lịch quá khứ cần chốt với chủ dự án. Chụp các dữ kiện dùng để đánh giá trước thay đổi lịch về sau. Trường hợp có lịch đủ điều kiện nhưng thiếu ít nhất một completion làm tăng chuỗi vi phạm. Hoàn thành đủ xóa chuỗi. Hai ngày liên tiếp thiếu sẽ trừ một Heart rồi reset bộ đếm. Ngày rỗng được đề xuất ngắt chuỗi. Khi số dư đã bằng 0, ghi đánh giá và reset bộ đếm, số dư vẫn bằng 0.

## Dữ liệu, API và job đề xuất

- `HeartAccount(userId, balance, violationCount, lastEvaluatedDate, activatedAt, policyVersion)`.
- `HeartDailyEvaluation(userId, localDate, policyVersion, requiredCount, completedCount, outcome)`, unique theo người dùng và ngày.
- `HeartLedger(userId, evaluationId, delta, balanceAfter, reason, createdAt)`, unique theo evaluation.
- Đọc số dư, timestamp và lịch sử phân trang qua API chỉ cho chủ tài khoản. Đọc chung số dư tin cậy từ gamification summary khi tích hợp Header/Rail.
- Worker chạy sau nửa đêm, khóa từng HeartAccount, xử lý tuần tự ngày đã đóng từ cursor tới hôm qua, ghi evaluation/ledger/số dư trong một transaction. Retry sau restart đọc lại cursor và dùng unique constraint. Bắt đầu từ ngày áp dụng đầu tiên đã duyệt. Thưởng XP/Coin tiếp tục theo policy riêng.

## Ca chấp nhận

| Kịch bản | Kết quả đề xuất |
|---|---|
| Hai ngày liên tiếp thiếu, số dư 3 | Trừ một tim, số dư 2, bộ đếm về 0. |
| Bốn ngày thiếu liên tiếp | Hai lần trừ, mỗi cặp có ledger riêng. |
| Thiếu → hoàn tất → thiếu | Chưa trừ, bộ đếm cuối là 1. |
| Thiếu → ngày rỗng → thiếu | Chưa trừ theo chính sách ngày rỗng đề xuất. |
| Task con và Task gọi chung occurrence | Đếm một lần. Fixture, preview và execution ngoài phạm vi bị loại khỏi đánh giá. |
| Hai worker đánh giá cùng ngày | Duy nhất một evaluation và tối đa một khoản trừ. |
| Sập trước commit, chạy lại sau hai ngày | Áp dụng tuần tự một lần mỗi ngày đã đóng. |
| Số dư 0 và đủ điều kiện phạt | Số dư 0, có bản ghi đánh giá. |
| Ngày trước kích hoạt hoặc ngày đang diễn ra | Chưa được đánh giá. |
| 23:59:59 và 00:00:00 ở UTC+7 | Hai ngày địa phương khác nhau. |
| Tài khoản khác đọc ledger | Từ chối theo ownership. |

Checkpoint Habit/Gamification tiếp theo triển khai sau khi duyệt số dư ban đầu, quy tắc ngày rỗng, điều kiện lịch và chốt occurrence. Mốc này chỉ chuẩn bị thiết kế.

Schema QuestSchedule hiện có recurrence và trạng thái active. Thiết kế cần chốt cách đánh dấu occurrence bắt buộc, mặc định cho lịch mới, lựa chọn cho lịch hiện có, và quy tắc khi một lịch bị hủy sau thời điểm bắt buộc. Lưu phiên bản policy cùng kết quả để audit được thay đổi. Các ca chấp nhận trước triển khai phải chạy trên DB cô lập.
