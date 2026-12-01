# INT-01B.2 — Đăng ký lỗi UAT-01

| UAT | Ưu tiên | Phản hồi và phạm vi xử lý |
|---|---|---|
| 01 | P1 | Ảnh data URL bị giới hạn trong drawer. Đồng bộ ảnh xem trước với Profile/Header hiện tại. Lưu và phân phối ảnh phụ thuộc INT-00R.2c. |
| 02 | P0 | Reload liên tiếp trong khi refresh. Giữ refresh token khi lỗi tạm thời và tiếp tục xác minh thu hồi hợp lệ. |
| 03 | Hoãn | Dữ liệu mẫu tổng thể. Giữ luồng preview được chủ dự án duyệt. |
| 04 | Hoãn | Calendar Moments mẫu trên tài khoản mới. Chờ tích hợp Memories và Media. |
| 05 | P1 | Đích Notification theo sự kiện và metadata. Bài viết được kiểm tra lại quyền ở Backend. |
| 06 | P0 | Profile drawer chỉ lưu tên hiển thị, danh hiệu, giới thiệu. Sửa query, fallback và hành vi với giá trị rỗng. |
| 07 | P1 | Fox notification CTA có đường dẫn tới Notification Center. |
| 08 | P2 | Quick Create phải chờ API và đi tới Work Hub Tasks. Lỗi giữ trang và giá trị đã nhập. |
| 09 | P0 | Task dùng trạng thái execution đã lưu. Nút nộp ảnh giả Done được bỏ ở live. Ảnh bằng chứng thực tế chờ INT-00R.2c. |
| 10 | P0 | Task con dùng cùng execution. Quest/Epic đọc mốc hoàn thành từ Task. |
| 11 | P0 | Habit phân biệt theo lịch và ngày occurrence, dùng múi giờ nghiệp vụ cho lịch mới. |
| 12 | P1 | Xác minh hệ quả XP/Coin/Level sau khi hoàn thành chính thức. |
| 13 | Mới | Thiết kế Heart Backend để chủ dự án duyệt. |

Kết luận xác minh từng lỗi và trạng thái phát hành nằm trong [kết quả hồi quy](INT01B2_FULL_REGRESSION_RESULTS.md).
