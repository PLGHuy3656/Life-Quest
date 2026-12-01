# INT-01C — Xử lý phát hiện Media UAT

| Phát hiện | Xử lý trong INT-01C | Cách kiểm |
| --- | --- | --- |
| Avatar Friends hiện chữ cái | Adapter live giữ URL riêng tư từ API. Cards và danh sách Profile Friends dùng Shared Avatar. | A có ảnh, B là bạn bè của A. Mở cả hai bề mặt và kiểm ảnh giải mã được. |
| Composer thiếu avatar đã lưu | Composer đọc Profile live bằng cùng query với Header và Profile. | Thay ảnh, mở Bảng tin, F5 và đổi tài khoản. |
| Điều hướng Profile bạn bè | Mở INT-01F để hoàn thiện điều hướng và khả năng xem theo quyền. | Manual UAT INT-01C giới hạn ở ảnh và danh sách bạn bè. |
| Messenger mock | INT-00R.2d và INT-01J quản lý Messenger và Group Chat. | Xem contributor ledger. |
| Nút upload native | Task, Task con và Habit dùng nút chọn ảnh, xem trước, đổi, gỡ, lưu và thử lại bằng tiếng Việt. | Kiểm UI và backend riêng trên QA. |
| Lịch thiếu ảnh đã gửi | Lịch hành trình, chế độ Ngày của hôm nay, đọc ảnh riêng tư từ execution đã hoàn thành. | Kiểm tiêu đề đúng Task và ảnh tải thành công trong trình duyệt. Lịch sử theo ngày thuộc INT-01D và INT-01G. |

[Hướng dẫn UAT](INT01C_MANUAL_UAT_GUIDE.md) · [Hợp đồng Calendar Media](INT01C_CALENDAR_MEDIA_CONTRACT_HANDOFF.md)
