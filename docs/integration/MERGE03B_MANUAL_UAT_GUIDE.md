# MERGE-03B — Hướng Dẫn Owner UAT Trên Primary (`http://127.0.0.1:45531`)

> **Lưu ý về Chuỗi 3 ngày:** Trên Primary, đồng hồ kiểm thử (`x-test-now`) bị **tắt hoàn toàn** ở runtime production để đảm bảo bảo mật. Thuật toán hình thành Chuỗi 3 ngày liên tiếp (`0/3 -> 1/3 -> 2/3 -> ACTIVE 3 -> 4`, mất chuỗi sau ngày đóng, tái hình thành) đã được kiểm chứng đầy đủ 22/22 kịch bản bằng đồng hồ cô lập trong môi trường QA (`int01iAcceptance.test.mjs`). Owner không cần chờ 3 ngày dương lịch để duyệt thuật toán.

## Danh Sách 12 Luồng Kiểm Tra Thủ Công (A–L)
- **A. Chia sẻ Task chưa hoàn thành:** Mở `/messages` -> chọn bạn bè -> nhấn **Hoạt động** -> tab **Chia sẻ** -> chọn Task chưa xong -> gửi. Xác nhận thẻ hiển thị trong chat và Chuỗi vẫn `0/3` (không tính đóng góp).
- **B. Chia sẻ Task đã hoàn thành kèm ảnh minh chứng:** Hoàn thành 1 Task hôm nay có ảnh minh chứng -> từ `/work/tasks/:id` nhấn **Chia sẻ vào Messenger** (không có nhãn `"Mô phỏng cục bộ"`) hoặc từ nút **Hoạt động** -> tab **Giữ Chuỗi** -> tích đính kèm ảnh -> gửi. Xác nhận bạn bè thấy ảnh minh chứng, XP/Xu không tăng thêm.
- **C. Chia sẻ Habit và Quest:** Trong **Hoạt động** -> tab **Chia sẻ**, chuyển sang `Habit` và `Quest` để gửi thẻ cấu trúc vào hội thoại.
- **D. Đóng góp Chuỗi đầu tiên (không cần Chuỗi sẵn):** Sau bước B (chỉ 1 người chia sẻ), xác nhận huy hiệu tiêu đề hiển thị `Chuỗi 0/3`, bảng Chi tiết hiển thị `1/2 thành viên`.
- **E. Cả 2 người cùng đóng góp trong ngày:** Tài khoản B hoàn thành và chia sẻ hoạt động hôm nay -> xác nhận huy hiệu nhảy lên `Chuỗi 1/3`, bảng Chi tiết hiển thị `2/2 thành viên` và thanh tiến độ xanh lá.
- **F. Chia sẻ trùng trong cùng ngày:** Tài khoản A chia sẻ thêm 1 hoạt động hoàn thành thứ 2 trong ngày -> xác nhận số thành viên hôm nay vẫn giữ `2/2`, không tăng đúp.
- **G. Lời mời đồng hành (Chấp nhận / Từ chối):** Tài khoản A gửi lời mời ở tab **Đồng hành** -> Tài khoản B nhấn **Chấp nhận** (hoặc **Từ chối**) trực tiếp trên thẻ -> xác nhận trạng thái và số người tham gia (`2/2`) cập nhật thật sau F5.
- **H. Thách đấu Duo không đặt cược Xu:** Tài khoản A tạo ở tab **Thách đấu Duo** (có nhãn *"Không đặt cược Xu"*) -> Tài khoản B nhấn **Chấp nhận** -> xác nhận thẻ chuyển `Đang diễn ra`, `Tham gia: 2/2`, số dư Xu của cả 2 không đổi.
- **I. Thách đấu Nhóm (Group Challenge):** Trong hội thoại nhóm, tạo **Thách đấu nhóm** -> thành viên nhấn **Chấp nhận** -> xác nhận 0 cược Xu.
- **J. Quest Nhóm hợp tác (Group Quest):** Trong hội thoại nhóm, mở tab **Quest nhóm** -> chọn 1 Goal và thành viên -> gửi -> thành viên nhấn **Tham gia Quest** -> kiểm tra số người hợp tác và tổng đóng góp.
- **K. Đồng bộ Messenger & Bong bóng chat nổi:** Ghim hội thoại ra Bong bóng chat nổi, quay về `/` -> mở bong bóng -> xác nhận huy hiệu Chuỗi và thẻ hoạt động khớp 100%.
- **L. Hồi quy Social Post Share, Recall & Search:** Chia sẻ 1 bài viết có ảnh vào Messenger, thử tìm kiếm tin nhắn trong bảng Chi tiết, thử **Thu hồi** tin nhắn chia sẻ hoạt động trong ngày -> xác nhận đóng góp bị rút lại và ảnh minh chứng không còn xem được.
