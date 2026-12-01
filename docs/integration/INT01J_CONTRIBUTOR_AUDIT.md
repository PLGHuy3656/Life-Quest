# INT01J CONTRIBUTOR AUDIT

Đối chiếu be_api_social 632a0343ae570e856f6fe8c60bb050a5c829e630 và commit 7cdcc43512e417b2e5a262852233359d76f67534 của VKhamNguyen. Conversation directKey unique, ConversationMember unique conversation/user, Message có clientTempId và attachment. sendMessage lưu DB trước emit. Rủi ro cần reconcile gồm thiếu unique clientTempId, order chỉ theo createdAt, read cursor chưa kiểm cùng conversation, group delete xóa history, attachment chưa chứng minh ACL, typing không kiểm membership và session revoke chưa được kiểm. Source không được port nguyên trạng.
