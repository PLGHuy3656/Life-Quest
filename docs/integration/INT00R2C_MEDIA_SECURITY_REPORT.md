# INT-00R.2c — Báo cáo quyền truy cập ảnh

| API | Điều kiện |
|---|---|
| PUT/DELETE `/api/v1/media/avatar` | Chủ phiên lấy từ JWT. Upload gửi raw body JPEG/PNG/WebP. DELETE chỉ ngắt tham chiếu Profile. |
| PUT `/api/v1/media/executions/:executionId/proof` | Chủ execution đang làm, Task đang hoạt động, Habit đúng ngày/lịch, bytes hợp lệ. |
| GET `/api/v1/media/:mediaId` | Avatar đang được Profile tham chiếu và chủ tài khoản còn active. Người xem khác phải qua Public/Friends và block hai chiều. Proof chỉ cho chủ, có relation PRIVATE đúng execution. |
| GET `/api/v1/executions/:id/proofs` | Chủ execution, chỉ trả pointer cho ảnh managed đã xác minh file. |
| POST JSON `/api/v1/executions/:id/proofs` | Từ chối, yêu cầu gửi bytes qua đúng execution. Không nhận external URL, mediaId dùng lại hay đường dẫn từ client. |

Tên tệp do server sinh, kiểm allowlist prefix, UUID và extension trước khi truy cập storage. API trả `Cache-Control: private, no-store` và `nosniff`. Frontend fetch bằng header Authorization, kiểm path allowlist và response MIME, gắn blob URL tạm trong tab rồi thu hồi khi rời màn hay đổi phiên. Media upload và profile pointers gắn với account thực. Ảnh proof managed bị chặn chia sẻ và xóa qua route legacy. Chưa có luồng Social attachment.

QA Docker đã kiểm unauthenticated, cross-account, accepted friend, block hai chiều trên luồng đọc của bạn bị block, avatar cũ sau thay/gỡ, file giả, MIME lệch, body quá 8 MiB, đường dẫn không hợp lệ, static route không mở, ghi storage thất bại và giữ avatar cũ. Proof của execution A bị từ chối dùng cho execution B. Sự cố dung lượng hoặc DB không phản hồi cần bảo trì. Ảnh đã đọc trước khi quyền thay đổi có thể còn hiển thị trong tab đến khi component cập nhật hoặc bị hủy.

Kiểm thử lỗi transaction metadata trên image Docker cuối dùng fixture Profile bị thiếu. Upload trả 503, số tệp trên root và số Media của fixture không đổi. Nếu callback transaction đã hoàn tất nhưng kết quả commit chưa xác nhận, hệ thống giữ file để đối soát.
