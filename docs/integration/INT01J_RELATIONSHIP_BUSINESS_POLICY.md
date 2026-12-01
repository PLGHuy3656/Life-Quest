# INT01J RELATIONSHIP BUSINESS POLICY

Owner duyệt chỉ accepted friends tạo direct hoặc gửi tin mới. Unfriend/block giữ lịch sử và ảnh lịch sử đã được phép, cấm gửi mới, typing, presence. Unblock không tự phục hồi gửi, phải là bạn lại. Block không xóa group chung, cấm hành động riêng giữa cặp bị chặn. Adapter đọc friendsRepository.findRelationshipBetween, cần kiểm concurrency với unfriend/block tại transaction. Group messages vẫn theo membership.
