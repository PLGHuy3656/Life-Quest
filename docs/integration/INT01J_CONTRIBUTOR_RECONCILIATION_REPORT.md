# INT01J CONTRIBUTOR RECONCILIATION REPORT

Owner đã phê duyệt chính sách direct, block, group role và invitation. Đã tham chiếu be_api_social 632a034, VKhamNguyen. Schema nháp kế thừa Conversation, ConversationMember, Message, MessageAttachment và enum; thêm GroupInvitation, leftAt, dissolvedAt, unique clientTempId và thứ tự ổn định. Service direct TEXT là nháp chưa mount, chưa có route hoặc test PostgreSQL. Không xác nhận hoàn thành Messenger.

Draft service hiện có tạo group với invitation pending, accept/reject/cancel, leave, đổi tên, xóa thành viên, đổi role, chuyển owner và dissolve mềm. Read cursor draft kiểm conversation và membership window. Đây là source chưa được tích hợp hoặc kiểm thử database, cần rà race với thay đổi Friendship, bảo đảm revoke realtime và ACL trước khi mount. Client API contributor đã port, pagination giữ envelope. UI chưa dùng client.
