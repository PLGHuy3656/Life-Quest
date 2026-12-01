# INT-01B.2 — Profile, Avatar và điều hướng

PATCH /users/me lưu `displayName`, `title` và `bio`. Drawer live khóa sửa username, giữ được danh hiệu tùy chỉnh hiện có và cho phép lưu danh hiệu rỗng. Query refresh dùng key theo tài khoản. Save ngăn submit lặp trong lúc chờ và bỏ kết quả của session đã thay đổi. Những lựa chọn cho avatar/cover/huy hiệu từ dự thảo UI chưa có hỗ trợ đồng bộ qua PATCH.

Xử lý file ảnh sẵn có cắt vuông thành data URL. Profile và Header dùng cùng bản xem trước trong bộ nhớ theo ID và thế hệ session. Màn hình người xem khác, Friends, Feed và Notification vẫn dùng fallback của dữ liệu Backend. Reload hoặc chuyển phiên làm mất bản xem trước. INT-00R.2c chịu trách nhiệm quota, quyền đọc và ảnh persist.

Notification friend.request mở /friends/requests, friend.accepted mở /friends, poke mở /work. Tương tác bài viết đặt post ID dạng UUID vào query và đọc qua /posts/:id với quyền của session hiện hành. Nếu không thể đọc, hiển thị trạng thái an toàn trong Feed. Task/Habit/Quest reminder có resolver cho các route được phép. Phần nhắc lịch này còn thiếu producer live đã xác minh. Fox mở /notifications. Quick Create Task đi tới /work/tasks sau thành công, giữ input khi lỗi và giữ hành vi Habit/Quest hiện tại.

Drawer so sánh với snapshot lúc mở, nên thay tên riêng vẫn giữ phần giới thiệu cũ. Giới hạn live cho giới thiệu là 500 ký tự theo Backend. Khi PATCH lỗi, drawer tiếp tục mở, hiển thị lỗi và giữ draft. Việc lưu riêng ảnh không cần PATCH dữ liệu Profile. Trang post đích kiểm lại quyền trước khi hiện card và loại bản cache cùng ID khỏi Feed khi mở link đích.
