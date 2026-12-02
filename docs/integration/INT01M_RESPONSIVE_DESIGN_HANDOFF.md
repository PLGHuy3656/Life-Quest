# Tham chiếu thiết kế Responsive Web sau duyệt

Nguồn hình ảnh là [19 ảnh gốc TV2](evidence/INT01M/original). Profile/Settings, Calendar, Work, Messages, Wardrobe và Fox Room đều có ảnh. Album, Checkout, Wallet và Notifications thiếu màn hình tương đương. Shop có tab Cửa hàng trong Wardrobe; cần đối chiếu các luồng Web đã được chấp nhận.

| Mẫu TV2 | Cách áp dụng khi làm React Web |
| --- | --- |
| Dock kem nổi: Trang chủ, Tin nhắn, Lịch, Công việc. Nút tạo giữa dock trừ Dashboard | Dùng route Web và giữ thứ tự/cách chọn tab ở chiều rộng phone. |
| TopBar avatar Fox, tên và XP; Dashboard dùng header riêng trong Fox Room | Map vào header Web rút gọn. Dùng XP thật trả từ Backend. |
| Work có Task, Habit, Đại nhiệm vụ, Đã xong; thẻ có badge mềm | Tái tạo cách phân cấp trong các feature React Web hiện có, giữ mapping Backend Quest/Goal/Milestone. |
| Lịch tháng/tuần, badge số hoạt động, sheet theo ngày | Dùng nguồn lịch Web, chuyển tương tác ngày sang sheet cuộn được. |
| Create sheet, Chat, Fox Snap | Sheet bo góc trên 28 px, nội dung dọc, kiểm tra back/focus/keyboard. Gắn lịch sử chat và quyền ảnh vào component Web tương ứng. |
| Wardrobe 3D, danh mục phụ kiện, chế độ thử | Dùng ảnh/tài sản tương thích từ `public/assets/fox` và `public/models`; tích hợp renderer Fox chính thức khi có. |

Token gốc trong `src/styles/variables.css`: nền #F5F3EE, mặt thẻ #FFFFFF, navy #16324A, cam #F26B3A, xanh #168C78, vàng #F6C85F và đỏ #C84032. Plus Jakarta Sans 400–800, radius 8/12/18/24 px, thẻ đệm thường 14–16 px, dock cao 66 px cách cạnh 12 px và chừa safe area. Icon Lucide đi cùng minh họa Fox. Có thể dùng lại token, icon và tài sản tương thích. Điều hướng state, fixture và component gắn riêng với mô phỏng phải được chuyển sang route và state nghiệp vụ Web. Handoff đang chờ chủ dự án duyệt.

## Trạng thái bàn giao

Tạm dừng Responsive Web và tablet. Tài liệu và ảnh được giữ làm tham chiếu thiết kế cho giai đoạn sau. Web hiện tại là sản phẩm bàn giao chính. Các ví dụ chuyển đổi bên trên là phương án tương lai, đang chờ quyết định mở lại phạm vi. [Báo cáo đóng băng](INT01M_MOBILE_DEVELOPMENT_FREEZE_REPORT.md)
