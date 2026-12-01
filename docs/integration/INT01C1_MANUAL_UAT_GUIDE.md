# INT-01C.1 — Hướng dẫn Manual UAT (Sau khi phê duyệt Migration & Cutover Primary)

> **Lưu ý cổng phê duyệt:** Hiện Primary (`http://127.0.0.1:45531` / `45532`) vẫn giữ nguyên 13 migrations chưa thay đổi dữ liệu owner theo đúng quy định Section 16 & 28. Sau khi chủ dự án duyệt áp dụng migration #14 + backfill + deploy image `lifequest-primary-backend:int01c1`, thực hiện 6 bước UAT sau:

1. **Task 1 — Nộp ảnh hợp lệ:** Tạo Task mới -> Bắt đầu -> Chọn Ảnh A -> Lưu ảnh -> Hoàn thành -> Xác nhận +XP/+Xu và `F5` vẫn chỉ hiện 1 ảnh minh chứng.
2. **Task 2 — Ảnh trùng tuyệt đối (Exact Duplicate):** Tạo Task thứ 2 -> Bắt đầu -> Chọn lại đúng Ảnh A (kể cả đổi tên tệp) -> Lưu ảnh -> Xác nhận hiển thị hộp đỏ **"Ảnh minh chứng đã được sử dụng"** kèm tên Task 1, nút Hoàn thành bị khóa, XP/Xu không đổi.
3. **Task 2 — Đổi sang ảnh mới:** Nhấn **"Chọn ảnh khác"** -> Chọn Ảnh B khác hẳn -> Xác nhận lỗi biến mất -> Lưu ảnh -> Hoàn thành thành công.
4. **Task 3 — Ảnh tương đồng (Similar Photo):** Tạo Task thứ 3 -> Upload bản resize/nén lại JPEG của Ảnh A -> Xác nhận hiển thị hộp cảnh báo vàng **"Ảnh minh chứng có vẻ tương đồng"** với 2 nút **"Chọn ảnh khác"** và **"Tiếp tục nếu đây là ảnh mới"**, nút Hoàn thành bị khóa cho tới khi xác nhận. Nhấn **"Tiếp tục nếu đây là ảnh mới"** -> Hoàn thành thành công.
5. **Habit Check-in — Ảnh trùng xuyên Task/Habit:** Mở một Thói quen hôm nay -> Check-in với Ảnh A -> Xác nhận bị từ chối với **"Ảnh minh chứng đã được sử dụng"**, thói quen vẫn chưa hoàn thành và XP/Xu không đổi.
6. **Không ảnh hưởng Avatar:** Vào Hồ sơ -> Chỉnh sửa -> Tải lại cùng Ảnh A làm Avatar -> Xác nhận vẫn lưu bình thường (chính sách chống trùng chỉ áp dụng cho proof nhận thưởng).
