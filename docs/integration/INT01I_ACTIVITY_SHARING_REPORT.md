# INT-01I.1 — Báo Cáo Chia Sẻ Hoạt Động (Activity Sharing)

## 1. Phạm Vi Đã Triển Khai
- **Backend API:**
  - `GET /api/v1/collaboration/shareable`: liệt kê các hoạt động thuộc quyền sở hữu của người gửi (`tasks`, `habits`, `quests`, `completedActivities`), phân biệt rõ ràng `streakEligible` (hoàn thành trong ngày nghiệp vụ hiện tại theo `Asia/Ho_Chi_Minh`) và các hoạt động không đủ điều kiện giữ Chuỗi.
  - `POST /api/v1/collaboration/share`: chia sẻ `TASK`, `HABIT`, `QUEST`, hoặc `COMPLETED_EXECUTION` vào hội thoại trực tiếp/nhóm hợp lệ.
  - `GET /api/v1/media/proofs/:mediaId?messageId=<uuid>`: tái sử dụng lưu trữ `LOCAL_PRIVATE_V1` hiện có **không nhân bản byte ảnh**, cấp quyền xem động cho thành viên đang hoạt động trong hội thoại (tôn trọng mốc `joinedAt` của nhóm và thu hồi lập tức khi tin nhắn bị `recall` hoặc nhóm giải tán).
- **Frontend UI:**
  - `MessengerActivityModal.tsx` (tab **Giữ Chuỗi** & **Chia sẻ**) trong Messenger trực tiếp.
  - `LiveTaskShareModal.tsx` trên `TaskDetailPage.tsx` (đã loại bỏ hoàn toàn nhãn `"Mô phỏng cục bộ"` và lỗi `"Không tìm thấy Chuỗi đồng hành cho hội thoại này."`).
  - `LiveActivityCard.tsx` hiển thị thẻ có cấu trúc trong `ChatTimeline.tsx` kèm ảnh minh chứng riêng tư tải qua `usePrivatePhoto`.

## 2. Bảo Vệ Nghiệp Vụ & Bảo Mật
- **0 thưởng phụ:** Chia sẻ hoạt động không cộng thêm XP, Xu hoặc thay đổi Trái tim.
- **Không tự tạo Task cho người nhận:** Chia sẻ chỉ tạo tham chiếu có cấu trúc trong tin nhắn, không tự chèn `Quest` vào tài khoản người nhận.
- **Thu hồi & Quyền truy cập:** Người ngoài hội thoại bị từ chối (`404`); thu hồi tin nhắn lập tức vô hiệu hóa quyền đọc ảnh minh chứng chia sẻ (`404`).
