# INT-01I — Bàn Giao Hợp Đồng Sự Kiện Nghiệp Vụ (Domain Event Handoff)

Tất cả 11 sự kiện mới đã được khai báo chuẩn trong `backend/src/common/events/eventTypes.js` và chỉ phát **sau khi PostgreSQL transaction commit thành công** (không làm hỏng request nếu listener gặp lỗi), sẵn sàng kết nối Transactional Outbox / Apache NiFi / Notification V2 ở chặng sau:

| Event Type | Nguồn phát | Mục đích tiêu thụ (Notification / NiFi tương lai) |
|---|---|---|
| `ACTIVITY_SHARED` | `collaborationService.shareActivityToConversation` | Thông báo chia sẻ Task / Habit / Quest / Completed Activity |
| `COLLAB_INVITED` | `collaborationService.createCollaboration` | Thông báo lời mời đồng hành mới |
| `COLLAB_RESPONDED` | `collaborationService.respondCollaboration` | Thông báo chấp nhận/từ chối lời mời đồng hành |
| `DUO_CREATED` | `collaborationService.createConversationChallenge` | Thông báo lời mời Thách đấu Duo/Nhóm (0 Xu) |
| `DUO_STARTED` | `collaborationService.respondChallenge` | Thông báo thách đấu chính thức bắt đầu (`ACTIVE`) |
| `GROUP_QUEST_COMPLETED` | `collaborationService.recordGroupQuestContribution` | Ghi nhận đóng góp/hoàn thành Quest nhóm |
| `SOCIAL_STREAK_CONTRIBUTION` | `socialStreakService.recordCompletedActivityShareTx` | Ghi nhận đóng góp Chuỗi đồng hành trong ngày |
| `SOCIAL_STREAK_FORMED` | `socialStreakService.recordCompletedActivityShareTx` | Chuỗi đồng hành vừa đạt 3/3 ngày và chuyển sang `ACTIVE` |
| `SOCIAL_STREAK_EXTENDED` | `socialStreakService.recordCompletedActivityShareTx` | Chuỗi đồng hành `ACTIVE` tăng thêm 1 ngày |
| `SOCIAL_STREAK_LOST` | `socialStreakService.evaluateClosedDaysTx` | Chuỗi đồng hành bị gián đoạn sau ngày đã đóng |
| `CHALLENGE_COMPLETED` | `collaborationService.finalizeChallenge` | Tổng kết kết quả thách đấu (`WIN`/`TIE`/`INCOMPLETE`) |
