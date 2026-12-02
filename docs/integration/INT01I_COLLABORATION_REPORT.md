# INT-01I.3 — Báo Cáo Lời Mời Đồng Hành (Collaboration Invitations)

## 1. Kiến Trúc & API
- **Bảng dữ liệu mới:** `ActivityCollaboration` và `ActivityCollaborationParticipant` (Migration #19).
- **Endpoints (`/api/v1/collaboration/invitations`):**
  - `POST /invitations`: tạo lời mời đồng hành cho Task/Habit thuộc người mời, phát thẻ `COLLABORATION` trong hội thoại.
  - `POST /invitations/:collaborationId/respond`: người được mời chấp nhận (`ACCEPTED`) hoặc từ chối (`REJECTED`) rõ ràng.
  - `POST /invitations/:collaborationId/cancel`: chủ sở hữu hủy lời mời đang mở (`CANCELED`).
  - `POST /invitations/:collaborationId/complete`: thành viên đã chấp nhận ghi nhận lượt hoàn thành bằng `executionId` đã xác thực của chính mình.

## 2. Bảo Đảm Quyền Sở Hữu & Quan Hệ
- Chỉ người được mời mới được phản hồi; người ngoài bị chặn `403 FORBIDDEN`.
- Xác thực lại tình trạng bạn bè (`ACCEPTED`) và tư cách thành viên hội thoại trong transaction có khóa advisory lock.
- Mỗi thành viên sở hữu và tự ghi nhận lượt hoàn thành riêng (`completedCount`), không tự động sửa Task/Habit của người khác.
