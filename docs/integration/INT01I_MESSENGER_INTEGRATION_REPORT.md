# INT-01I.6 — Báo Cáo Tích Hợp Messenger & Giao Diện Warm Companion

## 1. Thành Phần Giao Diện Đã Tích Hợp
- **Thanh tiêu đề Messenger (`MessagesPage.tsx`):**
  - Huy hiệu Chuỗi đồng hành trực tiếp (`LiveSocialStreakBadge`: `Chuỗi 0/3`, `1/3`, `2/3`, `🔥 Chuỗi N ngày`, `Mất chuỗi`).
  - Nút **Hoạt động** mở `MessengerActivityModal` với 4 tab (Direct) / 5 tab (Group): `Giữ Chuỗi`, `Chia sẻ`, `Đồng hành`, `Thách đấu Duo/Nhóm`, `Quest nhóm`.
- **Dòng thời gian tin nhắn (`ChatTimeline.tsx` + `LiveActivityCard.tsx`):**
  - Render động toàn bộ 7 loại thẻ hoạt động (`TASK`, `HABIT`, `QUEST`, `COMPLETED_EXECUTION` kèm ảnh minh chứng riêng tư, `COLLABORATION`, `CHALLENGE`, `GROUP_QUEST`) với nút hành động thật (Chấp nhận / Từ chối / Hủy) và trạng thái an toàn khi nội dung không còn khả dụng.
  - Bảo toàn đầy đủ tính năng thu hồi tin nhắn (`recall`) và tìm kiếm tin nhắn (`search`).
- **Bảng chi tiết hội thoại (`LiveConversationDetailsPanel.tsx`):**
  - Tích hợp `LiveSocialStreakPanel` hiển thị trạng thái chuỗi, thanh tiến độ hôm nay (`X/Y thành viên`), kỷ lục `longestStreak` và nút chia sẻ nhanh.
- **Bong bóng chat nổi (`FloatingChatWindow.tsx`):**
  - Đồng bộ huy hiệu `LiveSocialStreakBadge` nhỏ gọn và thẻ hoạt động có thể thao tác trực tiếp.
- **Trang chi tiết nhiệm vụ (`TaskDetailPage.tsx` + `LiveTaskShareModal.tsx`):**
  - Bật lại nút **Chia sẻ vào Messenger** trực tiếp nối PostgreSQL (chia sẻ hoàn thành giữ Chuỗi hoặc chia sẻ Task/Habit), không còn nhãn `"Mô phỏng cục bộ"`.

## 2. Ảnh Chụp Màn Hình Thực Tế (Đã Kiểm Tra Thị Giác)
- `docs/integration/screenshots/int01i/01-messenger-activity-modal.png`
- `docs/integration/screenshots/int01i/02-direct-streak-shared-proof.png`
- `docs/integration/screenshots/int01i/03-bob-collab-challenge-details-streak.png`
- `docs/integration/screenshots/int01i/04-floating-chat-streak-cards.png`
- `docs/integration/screenshots/int01i/05-task-detail-live-share.png`
