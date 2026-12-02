# INT-01C — Giao diện ảnh minh chứng

Chọn ảnh bằng nút tiếng Việt. Input gốc ẩn, chỉ để mở hộp thoại chọn tệp. Khi chọn JPEG, PNG hoặc WebP, tối đa 8 MiB, giao diện hiện tên và ảnh xem trước với nút Đổi ảnh và Gỡ ảnh. Đang tải có chỉ báo và khóa các thao tác gửi. Khi lỗi, giữ ảnh đang chọn và cho Thử lại. Thông báo lưu ảnh chỉ xuất hiện sau xác nhận thật từ Backend.

Task độc lập và Task con dùng chung Task Detail. Sau khi upload, Task đọc lại danh sách proof của execution. Chỉ khi có đường dẫn ảnh hợp lệ, nút Hoàn thành mới bật. Ảnh đã lưu hiện lại khi F5. Habit dùng chung phần chọn và gửi trong Habit Detail, giữ lịch bốn tuần, đường check-in và thông báo thưởng hiện có. Upload và completion đều chịu kiểm tra phía server.

Test live bao phủ tệp sai loại, thao tác đổi và gỡ, chỉ báo upload, lỗi 503 do QA chủ động mô phỏng, gửi lại thật, ảnh đã lưu sau F5 và khóa Hoàn thành trước lúc có proof. Backend chạy kiểm decode và kiểm quyền riêng trong suite tích hợp.
