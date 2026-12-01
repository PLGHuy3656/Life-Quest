# INT-00R.2c — Avatar bền vững

Drawer giữ bộ chọn và xem trước. Ảnh tĩnh được cắt vuông, chọn vị trí đầu, giữa hoặc cuối ảnh. Backend chuẩn hóa 320×320, giữ hình tròn bằng object-fit cover trong Profile và Header. Profile viewer, Live Friends panel và Feed post tái sử dụng API đọc có phân quyền và initials fallback. Query Profile/Header dùng lại nguồn `users/me`. Avatar URL chỉ là pointer nội bộ.

QA Docker đã kiểm thay ảnh và SHA-256 khác, lỗi MIME/file/ghi đĩa giữ avatar trước, gỡ xong pointer rỗng và ảnh cũ không tải. Avatar giữ checksum sau restart, dựng lại container và restore. QA sau restore đăng nhập mới rồi tải bytes. Browser test kiểm crop và sự đồng bộ qua reload. Kết quả theo lượt trong [hồi quy](INT00R2C_FULL_REGRESSION_RESULTS.md).
