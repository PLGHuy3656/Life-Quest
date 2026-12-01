# INT00R2D MESSENGER CONTRIBUTOR AUDIT

origin/be_api_social 632a0343ae570e856f6fe8c60bb050a5c829e630 của VKhamNguyen có routes conversations, models Conversation/ConversationMember/Message/MessageAttachment, message service và Socket.IO. Typing handler không kiểm membership, JWT không bind session. Migration 20261129141544_add_messaging_realtime tạo bốn bảng, clientTempId chưa có unique constraint. Cần kiểm attachment ACL và concurrency.
