# INT-01I — Hướng Dẫn Kiểm Thử Thủ Công (Owner Manual UAT Guide)

## 1. Chuẩn Bị (2 Tài Khoản Bạn Bè)
1. Đăng nhập Tài khoản A và Tài khoản B (đã là bạn bè và có hội thoại trực tiếp trên `/messages`).
2. Mỗi tài khoản hoàn thành ít nhất 1 Task hôm nay (có đính kèm ảnh minh chứng).

## 2. Các Kịch Bản Kiểm Tra Chính
1. **Chia sẻ hoạt động hoàn thành & Chuỗi đồng hành tự động:**
   - Ở `/messages` (Tài khoản A), nhấn **Hoạt động** -> tab **Giữ Chuỗi** -> chọn Task vừa hoàn thành hôm nay (tích đính kèm ảnh minh chứng) -> gửi.
   - Kiểm tra: thẻ hoạt động hiển thị ảnh minh chứng, huy hiệu tiêu đề hiển thị `Chuỗi 0/3`, XP/Xu không tăng thêm.
   - Ở Tài khoản B: thấy ảnh minh chứng của A, mở **Hoạt động** -> chia sẻ Task hoàn thành hôm nay của B -> kiểm tra huy hiệu nhảy lên `Chuỗi 1/3`, mở bảng **Chi tiết hội thoại** thấy `2/2 thành viên` và thanh tiến độ xanh lá.
2. **Chia sẻ trực tiếp từ Trang chi tiết Task:**
   - Vào `/work/tasks/:id` của Task đã hoàn thành -> nhấn **Chia sẻ vào Messenger** -> xác nhận không còn nhãn `"Mô phỏng cục bộ"` hay lỗi thiếu Chuỗi.
3. **Lời mời đồng hành & Thách đấu Duo (0 Xu):**
   - Tài khoản A mở **Hoạt động** -> gửi 1 lời mời **Đồng hành** và 1 **Thách đấu Duo** (xác nhận có nhãn *"Không đặt cược Xu"*).
   - Tài khoản B nhấn **Chấp nhận** trực tiếp trên từng thẻ trong khung chat -> xác nhận trạng thái cập nhật thật và số dư Xu không đổi.
4. **Bong bóng chat nổi & Thu hồi:**
   - Nhấn nút ghim **Bong bóng chat nổi**, quay về `/` -> mở bong bóng chat -> xác nhận huy hiệu Chuỗi và thẻ hoạt động đồng bộ hoàn toàn.
   - Thử **Thu hồi** tin nhắn chia sẻ hoàn thành trong cùng ngày -> xác nhận đóng góp Chuỗi được rút lại và ảnh minh chứng không còn truy cập được.
