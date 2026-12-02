# INT00R2D SOCKET AUTH AUDIT

Access token baseline không có session ID, middleware REST chỉ kiểm chữ ký và expiry. Refresh token có sessionId và repository kiểm revoke/expiry. Thay đổi local bổ sung sid khi login và refresh. Token cũ tiếp tục dùng REST, socket yêu cầu refresh/login để có sid. Không sửa authenticate.js.
