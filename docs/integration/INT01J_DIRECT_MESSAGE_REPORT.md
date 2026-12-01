# INT01J DIRECT MESSAGE REPORT

Chưa có route hay PostgreSQL persistence cho direct message. Policy branch-local chỉ kiểm payload, yêu cầu clientRequestId, từ chối trường senderId và deny khi không có membership hoặc relationshipAllowed. Rule non-friend/unfriend/block đang chờ hợp đồng owner và Antigravity.

## Contributor-first cập nhật

Owner đã duyệt policy. `messagesService.js` có draft directKey, kiểm accepted friendship, text transaction, idempotency và keyset history. Service chưa mount, chưa chạy PostgreSQL, chưa hoàn chỉnh xử lý race với unfriend/block; không xem là chức năng live.
