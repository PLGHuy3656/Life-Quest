# INT-00R.2c — Giữ Habit Detail và lịch bốn tuần

Tái sử dụng HabitDetailModal, ba thẻ thống kê, badge, title, recurrence/reminder, nút gửi bạn bè, Fox pin và banner Goal. Luồng live mở đúng modal trên trang Habit thay vì chuyển sang Task Detail. Giữ grid bảy cột từ T2 đến CN. Cell hoàn thành xanh, lịch hẹn đã bỏ lỡ neutral, ngày không lên lịch và ngày mai có mức mờ riêng, hôm nay viền cam kể cả khi hoàn thành. Chỉ avatar/proof và check-in thật được đưa vào phạm vi của mốc này.

`GET /api/v1/schedules/:scheduleId/history` là contract theo chủ. Trả `scheduleId`, `today`, `timezone`, 28 ngày, `occurrenceId`, `executionId`, `completedAt`, `proofUrl` khi có ảnh hợp lệ, `weekCompleted` và `weekScheduled`. Status gồm COMPLETED, INCOMPLETE, MISSED, UNSCHEDULED và FUTURE. Đếm scheduled theo recurrence, các lịch legacy không có snapshot khi sửa lịch nên dựng từ rule hiện tại và đè bằng execution đã lưu.

Weekly count đã nối dữ liệu thật. Current/best streak mỗi Habit hiển thị dấu gạch trong modal live vì thiếu chuỗi lịch sử theo phiên bản lịch. Personal streak hiện có ở player stats vẫn đọc Backend. Trình xem proof/reward theo ngày, reconciliation thống kê toàn lịch sử và hành vi Send/Fox mở rộng để INT-01D xử lý. Lịch bốn tuần phân loại PARTIALLY_LIVE.
