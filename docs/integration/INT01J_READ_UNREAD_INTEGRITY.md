# INT01J READ UNREAD INTEGRITY

Đề xuất persisted cursor trên member, khóa update đơn điệu theo (createdAt,id), kiểm message thuộc cùng conversation và recipient membership trong transaction. Sender không tự tăng unread. Chưa có implementation hoặc test DB, read receipt contributor hiện thiếu xác minh cross-conversation.
