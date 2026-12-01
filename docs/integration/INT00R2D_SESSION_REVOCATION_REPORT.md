# INT00R2D SESSION REVOCATION REPORT

Socket kiểm session khi kết nối, trước packet và trước server delivery, ngắt khi token hết hạn, rà session mỗi 5 giây. Logout revoke DB khiến lần delivery kế tiếp bị từ chối. Client refresh REST rồi reconnect với token mới. Multi-instance cần cơ chế thu hồi và đồng bộ authorization được kiểm chứng.
