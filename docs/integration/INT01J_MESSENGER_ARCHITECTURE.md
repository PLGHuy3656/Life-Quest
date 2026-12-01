# INT01J MESSENGER ARCHITECTURE

PostgreSQL là authority, Socket.IO gửi sự kiện sau commit và REST cursor phục hồi. Domain cần một mô hình Conversation/ConversationMember/Message/MessageAttachment, không merge nguyên branch contributor. Policy dự thảo tại backend/src/modules/messenger-policy chưa được mount hoặc gắn persistence; requireConversationAccess deny nếu adapter không xác nhận relationshipAllowed. Không xem policy giả lập là backend Messenger live.
