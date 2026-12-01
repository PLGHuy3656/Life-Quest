# MERGE-03 — Hướng dẫn Owner Manual UAT (Primary `http://127.0.0.1:45531`)

> **Trạng thái:** Primary đã sẵn sàng cho Owner kiểm thử thủ công. Chưa xác nhận Owner UAT PASS cho đến khi Owner tự kiểm tra và phê duyệt.

## 1. Mở 2 Phiên Trình duyệt Cô lập trên Cùng Máy tính
- **Phiên 1 (Tài khoản A):** Cửa sổ Chrome/Edge thường tại `http://127.0.0.1:45531`.
- **Phiên 2 (Tài khoản B):** Cửa sổ Ẩn danh (Incognito / InPrivate) hoặc profile trình duyệt thứ hai tại `http://127.0.0.1:45531` (có thể tạo 2 tài khoản UAT mới hoặc dùng 2 tài khoản thử nghiệm riêng, không cần sửa tài khoản chính nếu không muốn).

## 2. Kịch bản Kiểm thử Friends & Private Social (`INT-01F`)
1. **Kết bạn & Friend Profile:** A gửi lời mời kết bạn cho B -> B chấp nhận -> nhấn vào tên A để mở `/profile/<id>` xác nhận chỉ hiển thị thông tin an toàn (tên, avatar, cấp độ, chuỗi; không lộ email/task/proof riêng tư).
2. **Bài viết Social (Text & Ảnh):** A đăng bài kèm ảnh (tối đa 4 ảnh) ở chế độ `FRIENDS` -> B xem thấy ảnh rõ nét, nhấn mở Lightbox phóng to; thử chế độ `PRIVATE` -> B không thấy.
3. **Like, Comment, Save & Share:** B thả tim, bình luận, nhấn **Lưu** -> chuyển sang tab **"Đã lưu"** thấy bài viết -> nhấn **Chia sẻ** tạo bài chia sẻ nhúng card bài gốc.
4. **Chia sẻ Proof có ủy quyền:** Hoàn thành 1 Task có ảnh Proof rồi chia sẻ bài viết từ Proof đó -> không cộng thêm XP/Coin.

## 3. Kịch bản Kiểm thử Messenger, Group Chat & Realtime (`INT-01J` + `INT-00R.2d`)
1. **Friends -> Messenger & Direct Chat:** Từ danh sách bạn bè mở nhắn tin với B -> gửi tin nhắn bằng cả **click chuột nút Gửi** (xác nhận Cáo Chibi không che nút) và **phím Enter** -> tin xuất hiện realtime bên B và cập nhật số chưa đọc / đã đọc.
2. **Typing Indicator & Gửi Ảnh Private:** B gõ chữ -> A thấy `Đang soạn tin nhắn…`. A đính kèm ảnh PNG/JPG gửi đi -> B nhận và xem được ảnh.
3. **Reload & Floating Chat:** F5 trình duyệt A -> lịch sử còn nguyên. Nhấn nút ghim **Bong bóng chat nổi**, chuyển về Trang chủ (`/`) -> nhấn bong bóng xác nhận đồng bộ lịch sử với `/messages`.
4. **Reconnect Recovery:** Ngắt mạng tạm thời (DevTools Network -> Offline) ở A -> B gửi 1 tin mới -> bật mạng lại ở A và mở `/messages` -> tin nhắn bị lỡ được khôi phục đầy đủ.
5. **Group Chat & Quản lý Nhóm:** A nhấn `+` tạo nhóm mới mời B -> B thấy banner lời mời và nhấn **Chấp nhận** -> A mở bảng Chi tiết nhóm để **Đổi tên nhóm**, phân quyền hoặc xóa thành viên.
6. **Unfriend & Block:** A hủy kết bạn hoặc chặn B -> mở lại hội thoại Direct thấy thông báo chỉ đọc (`Lịch sử chỉ được xem...`), khung nhập bị khóa nhưng lịch sử tin nhắn cũ vẫn giữ nguyên.

## 4. Hồi quy Cốt lõi MERGE-02
- Kiểm tra lại Trang chủ, Task/Quest/Habit, chụp/tải ảnh Proof (chặn trùng ảnh), Lịch hành trình và thanh Tim (`3/3`) vẫn hoạt động bình thường, dữ liệu cũ còn nguyên vẹn.
