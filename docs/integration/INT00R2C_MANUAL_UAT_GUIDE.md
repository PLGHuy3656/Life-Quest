# INT-00R.2c — Retest Private Media

Kiểm tra trạng thái runtime trong [kết quả hồi quy](INT00R2C_FULL_REGRESSION_RESULTS.md) trước khi mở [LifeQuest Primary](http://127.0.0.1:45531/login). Dùng tài khoản thử do chủ dự án chọn.

1. Profile. Chọn ảnh JPEG/PNG/WebP, thay vị trí crop và lưu. So Header, Profile và ảnh Friend/Feed khi quyền cho phép. F5, đăng xuất/đăng nhập lại. Thử ảnh lỗi, thay ảnh và gỡ ảnh.
2. Task thường. Tạo, Bắt đầu, kiểm nút Hoàn thành bị khóa. Chọn ảnh, kiểm preview, gửi và đợi xác nhận. Hoàn thành, F5, đối chiếu Today/Calendar và XP/Coin.
3. Quest/Epic. Hoàn thành Task con bằng ảnh của chính execution. Quay lại xem tiến độ Epic/Quest và reward một lần.
4. Habit. Mở Habit Detail, xem 28 ô, chọn ảnh và check-in. Thử file lỗi trước rồi gửi lại ảnh hợp lệ. F5, mở Chi tiết và kiểm ô hôm nay, tỷ lệ tuần và streak cá nhân. Check-in lại cùng ngày phải bị chặn.
5. Quyền. Với hai tài khoản thử, kiểm avatar bạn bè theo quyền Profile, thử lại sau block. Ảnh proof của tài khoản kia phải được từ chối. Ghi UAT ID, URL, thời điểm và kết quả.

Nhắc lịch Notification, thống kê Habit toàn lịch sử, date-detail và các đích ngoài Media hiện tại tiếp tục theo roadmap.

Trạng thái bàn giao. Primary chạy INT-00R.2c, manual Media retest chờ chủ dự án.
