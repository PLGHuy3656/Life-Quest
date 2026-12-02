# LifeQuest Notification V2 — Hợp đồng Socket.IO

Nguồn `be_api_social@06d3caa`, `backend/src/realtime/socketServer.js` và `modules/notifications/notificationsService.js`. Socket.IO server/client khai báo ^4.8.4. Nhánh dùng handshake JWT, `user:<id>` và `conv:<id>`, emit `notification:new` sau create. Event Messenger thực tế gồm `conversation:new`, `conversation:deleted`, `conversation:member_left`, `message:new`, `read_receipt:updated`, `typing:updated`. Không dùng unread tin nhắn làm unread Notification.

**Điều kiện reuse:** Một server chung. Middleware xác minh token, user active, session chưa revoke và expiration, join room Notification theo identity server. Không có client event subscribe arbitrary user room. Bind socket với session/device và disconnect khi logout, đổi account hoặc hết hạn. Nếu enable recovery đặt `skipMiddlewares:false` và kiểm lại room/authorization ở reconnect. Sửa guard typing Messenger và chứng minh leave/revoke trước khi reuse transport ở production. Dùng [Socket.IO server options](https://socket.io/docs/v4/server-options) cho cấu hình recovery.

| Event server | Payload tối thiểu đề xuất | Thời điểm |
| --- | --- | --- |
| `notification:new` (đang có trên nhánh) | notificationId, revision, unreadCount | sau khi persist, không dùng raw row ngoài phiên bản chuyển tiếp |
| `notification:read` (đề xuất) | notificationId, readAt, revision, unreadCount | sau commit REST mark read |
| `notification:read-all` (đề xuất) | readThrough/cursor, revision, unreadCount | sau commit REST bulk |
| `notification:sync-needed` (đề xuất) | revision, reason allowlist | drift hoặc sau stream reset |

Một revision đơn điệu theo recipient trong cùng transaction hoặc epoch+sequence ưu tiên thiết kế distributable. Cũ hơn revision hiện tại thì bỏ qua; gap hoặc reconnect thì GET list/unread hiện tại. Notification vẫn lưu trong PostgreSQL. Kênh live chỉ là invalidation, không đảm bảo nhận đủ. REST đảm bảo refetch khi mất kết nối; khi socket chết, giữ foreground poll 45 giây. Ack push và realtime không làm đổi readAt.

Web giữ bell, badge, inbox, notification cards và settings. TanStack Query cache tách user; listener nằm ở session lifecycle và remove khi logout; bỏ event muộn từ generation session cũ. Invalidates đúng query key. Toast tùy chọn theo notificationId; không toast các row hydrate từ lịch sử. Link nội bộ allowlist, vẫn bị route guard và quyền API chi phối. Kiểm ba tài khoản và hai thiết bị/tab cho deny room, duplicate delivery, reconnect, logout, token expiry và đồng bộ readAll.
