# INT01J MESSENGER ARCHITECTURE

PostgreSQL là authority, Socket.IO gửi sự kiện sau commit và REST cursor phục hồi. Domain cần một mô hình Conversation/ConversationMember/Message/MessageAttachment, không merge nguyên branch contributor. Policy dự thảo tại backend/src/modules/messenger-policy chưa được mount hoặc gắn persistence; requireConversationAccess deny nếu adapter không xác nhận relationshipAllowed. Không xem policy giả lập là backend Messenger live.

## Cập nhật triển khai (chưa nghiệm thu)

API `/api/v1/conversations` được mount chỉ khi `MESSENGER_ENABLED=true`: danh sách, direct, group, lịch sử, gửi, read, rời nhóm, invitation, quản lý nhóm và giải tán. Service giao dịch dùng advisory lock theo hội thoại; direct send và invitation dùng cùng khóa `friendship:<sorted pair>` với block và unfriend. Đây là thiết kế cần kiểm thử cạnh tranh trên PostgreSQL, chưa phải bằng chứng race đã được giải quyết. Cursor và lịch sử nhóm có ranh giới joinedAt. `REALTIME_ENABLED` và `MESSENGER_ENABLED` đều mặc định tắt; socket dùng session sid, adapter membership và phát tín hiệu thay đổi sau commit. Chưa hoàn thiện typing, toàn bộ thông báo membership, reconnect UI hoặc kiểm thử tích hợp.

Media tin nhắn dùng LOCAL_PRIVATE_V1, namespace `messages/`, upload và đọc qua `/api/v1/media/messages`, kiểm tra owner khi gắn và membership/joinedAt khi đọc. Chưa có bằng chứng kiểm thử ACL hoặc concurrent revocation trên DB thật; không bật cờ trên môi trường dùng chung. Cần review phối hợp thay đổi Media/Friends và đối soát migration Social. Bốn kiểm thử realtime/policy/validator hiện có đạt; không coi đó là kiểm thử tích hợp API, Media, migration hay toàn bộ regression.

## Vertical slice tiếp nối

Danh sách hội thoại kiểm tra membership lại dưới conversation lock; đọc ảnh kiểm tra attachment và membership dưới cùng khóa trước khi đọc. Quan hệ dùng friendship lock chung với unfriend/block. Chưa xác nhận transaction ordering, atomicity, ACL hoặc khả năng scale bằng PostgreSQL thật. API bổ sung GET danh sách lời mời đang chờ trong nhóm. Read chỉ phát sự kiện khi cursor đổi; socket phát typing với session/membership check và rate limit. User-room chỉ gửi tín hiệu inbox không chứa nội dung. Tích hợp frontend và Socket.IO là source-level; không kết luận runtime PASS.

Đã generate Prisma client từ schema nhánh và import app với `MESSENGER_ENABLED=true`; HTTP cục bộ không xác thực tới `GET /api/v1/conversations` trả 401, không kết nối database. Đây không phải kiểm thử quyền người dùng đã đăng nhập hoặc persistence.
