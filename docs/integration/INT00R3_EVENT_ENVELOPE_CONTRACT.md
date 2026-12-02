# INT-00R.3 — Hợp đồng event dự thảo

Đây là hợp đồng cho INT-01E, chưa nối producer và chưa thay Notification V1. Envelope JSON v1 giới hạn 16 KiB UTF-8. Các trường bắt buộc gồm `eventId` UUID ổn định, `eventType` theo allowlist, `schemaVersion` số nguyên 1, `occurredAt` RFC 3339 UTC, `actorId` UUID hoặc null cho system, `audience.recipientUserIds` danh sách UUID, `audience.excludeActor` boolean, `resource.type`, `resource.id` UUID, `idempotencyKey` và `privacy.visibility`, `privacy.redactContentInPush`, `payload`.

Reject JSON sai, field lạ, quá kích thước, UUID hoặc version sai trước khi route. Mỗi loại event có schema payload và giới hạn số recipient riêng được duyệt trước khi kích hoạt. Event mới hoặc field thay đổi ý nghĩa cần version mới. Không đưa bytes Media, token, email, nội dung chat hoặc đường dẫn ảnh riêng vào event. Log eventId, loại, trạng thái và số lần thử, không log payload hoặc credential.

Backend xác định recipient từ nghiệp vụ, kiểm lại ownership, block, membership, privacy và preferences tại thời điểm materialize. Idempotency key gắn occurrence, recipient và channel, không chỉ user/type. Giữ eventId và key qua mọi lần thử. Consumer lưu receipt cùng transaction tạo notification. Duplicate trả xác nhận thành công mà không tạo thêm row. Vận chuyển at-least-once, không cam kết exactly-once.

## Handoff Friends và Social

V1 đang dùng `friend.request`, `friend.accepted`, `social.reaction`, `social.comment`. V1 payload lần lượt dùng requesterId/receiverId/friendshipId, requesterId/receiverId/friendshipId, postId/postOwnerId/actorId/reactionType, postId/postOwnerId/actorId/commentId. Với V2 ánh xạ sang tên DOMAIN.ACTION đã thống nhất tại PARALLEL-00, giữ adapter rõ ràng cho V1. Friend request cần request generation vì friendshipId có thể tái sử dụng. Reaction cần occurrence/version cho unlike rồi like lại. Comment dùng commentId. Không buộc producer Track Social chờ NiFi.
