# INT-00R.2 — Messenger và Socket.IO

**Rà mã nhánh Social, chưa chạy runtime.** `/api/v1/conversations` có GET list, POST direct/group, DELETE conversation nhóm, POST leave, GET/POST messages và POST read. Validator lịch sử hỗ trợ query phân trang. Repo dùng PostgreSQL, có models Conversation, ConversationMember, Message và MessageAttachment. Có clientTempId trong mô hình nhưng migration không ghi unique constraint tương ứng; chưa chứng minh dedup đồng thời.

Socket kiểm JWT khi handshake, auto-join conversation từ membership và kiểm membership ở `conversation:join`. `message:send` gọi service lưu trước khi emit. `typing:start` và `typing:stop` gọi emit theo conversation mà không kiểm membership tại handler. Source review chưa chứng minh thu hồi room hoặc ngắt socket khi rời nhóm, logout hoặc token hết hạn giữa phiên. Phần attachment phụ thuộc quyền Media.

Không mount Messenger hoặc nối Frontend. Khi TV1 xử lý typing authorization, revocation, session expiry và dedup, chạy kiểm thử PostgreSQL/Socket.IO ba tài khoản cho direct và group, read/paging/unread, leave/delete, reconnect, gửi/nhận của người ngoài, attachment và state sau logout. Không có kết quả runtime để mặc định các trường hợp này đạt.
