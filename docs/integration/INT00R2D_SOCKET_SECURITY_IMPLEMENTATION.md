# INT00R2D SOCKET SECURITY IMPLEMENTATION

Socket.IO 4.8.3 được bootstrap khi REALTIME_ENABLED=true. Handshake verify HS256, UUID sub/sid, exp và session active của đúng user. Room user do server chọn. Conversation mặc định deny khi chưa có adapter membership. Chưa đăng ký handler message/typing. Delivery helper kiểm session và membership từng socket. Origin allowlist và giới hạn payload 16 KiB. Notification V1 chưa nối realtime.
