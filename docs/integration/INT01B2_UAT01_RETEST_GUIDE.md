# INT-01B.2 — Hướng dẫn retest cho chủ dự án

Primary Web `http://127.0.0.1:45531`, Backend `http://127.0.0.1:45532`, pgAdmin `http://127.0.0.1:45535`. Kiểm tra báo cáo hồi quy để xác nhận build thực tế tại thời điểm bàn giao. Dùng dữ liệu thử do chủ dự án chọn.

1. Đăng nhập, mở /profile, bấm F5 liên tiếp rồi kiểm tra cùng tài khoản. Thử mở hai tab và đăng nhập trong từng tab. Kiểm tra đăng xuất bình thường.
2. Trong Profile chỉnh tên, danh hiệu và giới thiệu. Lưu, reload, đăng xuất/đăng nhập rồi đối chiếu. Chọn ảnh từ máy, lưu và đối chiếu Profile/Header trong cùng tab. Gỡ ảnh và kiểm tra initials. Ảnh xem trước hết hiệu lực sau reload.
3. Tạo Task không yêu cầu proof bằng Fox trên Dashboard. Sau khi tạo, Work Hub Tasks mở và hiển thị mục mới. Mở Task, bấm Bắt đầu → Hoàn thành, reload; đối chiếu XP/Coin trên Header/Rail/Profile.
4. Tạo một Quest có Epic và Task con. Hoàn thành bằng execution từ Task Detail, quay lại Quest và reload. Kiểm tra tiến độ đúng số Task con.
5. Vào Habits, check-in một lịch của ngày hiện tại theo giờ Việt Nam, reload, đối chiếu trạng thái và Today/Calendar. Cùng occurrence chỉ check-in một lần.
6. Gửi yêu cầu kết bạn giữa hai tài khoản thử. Bell mở Friends incoming, Fox mở Notification Center. Bấm thông báo tương tác post đang có quyền xem. Khi bài đã xóa hoặc hết quyền, xác nhận fallback và unread count. Không dùng dữ liệu thật của người khác để thử.
7. Proof bắt buộc và lưu avatar lâu dài phụ thuộc Private Media. Calendar Moments mẫu vẫn ở giai đoạn hoãn. Heart đang ở bước duyệt thiết kế.

Ghi mỗi phản hồi với UAT ID, giờ, URL, tài khoản thử và bước tái hiện. Dừng ở quyết định retest của chủ dự án.
