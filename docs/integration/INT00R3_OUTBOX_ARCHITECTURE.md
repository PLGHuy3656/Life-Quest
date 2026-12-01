# INT-00R.3 — Thiết kế transactional outbox

Thiết kế này chưa có migration. Trong cùng PostgreSQL transaction, domain mutation ghi outbox eventId, type/version, payload đã giới hạn, recipient, idempotencyKey, occurredAt và availableAt. Worker claim bằng row lock `FOR UPDATE SKIP LOCKED`, cập nhật leaseOwner, leaseExpiresAt và attemptCount trong transaction ngắn. Lease hết hạn được claim lại. Chỉ ACK sau xác nhận có thể kiểm chứng từ consumer.

Nếu consumer đã commit notification nhưng ACK thất lạc, worker gửi lại cùng eventId. Unique constraint theo event occurrence, recipient, channel và receipt transaction khiến lần gửi lại không tạo bản ghi thứ hai. Notification và readAt tiếp tục ở PostgreSQL; NiFi không ghi thẳng domain tables.

Backoff có jitter, giới hạn attempts và thời gian sống. Lỗi 429/5xx/timeout retry, payload sai hoặc không được phép được phân loại permanent và chuyển DLQ. Lưu metadata an toàn, thời gian, code, eventId và attempt, hạn chế dữ liệu cá nhân. Replay có kiểm soát giữ eventId/key và kiểm lại quyền. Chính sách thời hạn retention, kích thước batch, timeout và max attempts cần owner duyệt tại INT-01E.
