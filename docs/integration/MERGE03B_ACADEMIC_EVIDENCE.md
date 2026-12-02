# MERGE-03B — Tư Liệu Học Thuật Cho Báo Cáo Đồ Án Tốt Nghiệp (Chương 5 & Chương 6)

> Tài liệu này tổng hợp chứng cứ kỹ thuật xác thực từ mã nguồn và kết quả kiểm thử thực tế cho **Chương 5 (Cài đặt hệ thống)** và **Chương 6 (Kiểm thử và đánh giá)**. Chỉ ghi nhận tính năng đã cài đặt và kiểm chứng; tách bạch rõ phần đã hoàn thành và phần còn để ngỏ (deferred).

## 1. Kiến Trúc & Module Đã Triển Khai (Chương 5)
- **Backend (`backend/src/modules/collaboration/`):**
  - `socialStreakService.js`: động cơ Chuỗi đồng hành tự động theo hội thoại (`Asia/Ho_Chi_Minh`, khóa advisory lock `pg_advisory_xact_lock`, đánh giá ngày đóng theo thứ tự thời gian & idempotent, đối soát định kỳ `reconcileAllSocialStreaks`).
  - `collaborationService.js`, `collaborationController.js`, `collaborationValidation.js`, `collaborationRoute.js` gắn tại `/api/v1/collaboration`.
  - `backend/src/common/utils/testClock.js`: cô lập hoàn toàn đồng hồ kiểm thử khỏi runtime production.
  - `backend/src/modules/media/mediaService.js` (`getSharedProofPhoto`): cấp quyền xem ảnh minh chứng động qua `LOCAL_PRIVATE_V1` không nhân bản byte.
- **Frontend (`front-end/src/features/messages/` & `front-end/src/features/collaboration/`):**
  - `collaborationApi.ts`, `LiveSocialStreakBadge.tsx` (`LiveSocialStreakBadge`, `LiveSocialStreakPanel`), `MessengerActivityModal.tsx`, `LiveActivityCard.tsx`, `LiveTaskShareModal.tsx`.
  - Tích hợp vào `MessagesPage.tsx`, `ChatTimeline.tsx`, `LiveConversationDetailsPanel.tsx`, `FloatingChatWindow.tsx`, `TaskDetailPage.tsx`.

## 2. Danh Mục API Chính Thức
| Method | Endpoint | Chức năng |
|---|---|---|
| `GET` | `/api/v1/collaboration/shareable` | Liệt kê Task, Habit, Quest và hoạt động hoàn thành (phân loại `streakEligible`) |
| `POST` | `/api/v1/collaboration/share` | Chia sẻ hoạt động / hoàn thành kèm tùy chọn `includeProof` |
| `GET` | `/api/v1/collaboration/conversations/:conversationId/streak` | Truy vấn & đối soát trạng thái Chuỗi đồng hành hiện tại |
| `POST` | `/api/v1/collaboration/invitations` (+ `/:id/respond`, `/:id/cancel`, `/:id/complete`) | Vòng đời Lời mời đồng hành Task/Habit |
| `POST` | `/api/v1/collaboration/challenges` (+ `/:id/respond`, `/:id/progress`, `/:id/finalize`, `/:id/cancel`) | Vòng đời Thách đấu Duo/Nhóm không đặt cược Xu |
| `POST` | `/api/v1/collaboration/group-quests` (+ `/:id/respond`, `/:id/progress`) | Vòng đời Quest nhóm hợp tác gắn `Goal` |
| `GET` | `/api/v1/media/proofs/:mediaId?messageId=:messageId` | Truy xuất ảnh minh chứng chia sẻ có xác thực thành viên & trạng thái thu hồi |

## 3. Lược Đồ Cơ Sở Dữ Liệu (Migration #19 — Additive)
- Mở rộng `Message` (`activityRefType`, `activityRefId`) và `Challenge` (`conversationId`, `mode`, `sourceQuestId`, `targetCount`, `winnerUserId`, `outcome`).
- 8 thực thể mới: `ConversationStreak`, `ConversationStreakDay`, `ConversationStreakContribution` (ràng buộc duy nhất `(conversationId, userId, businessDay)`), `ChallengeProgressLog` (idempotency `(challengeId, userId, executionId)`), `ActivityCollaboration`, `ActivityCollaborationParticipant`, `GroupQuest`, `GroupQuestParticipant`.

## 4. Thuật Toán, Giao Dịch & Cơ Chế An Toàn
- **Chuỗi đồng hành tự động:** Hình thành sau 3 ngày nghiệp vụ liên tiếp (`0/3 -> 1/3 -> 2/3 -> ACTIVE 3`). Ngưỡng ngày Direct `2/2`, Group `max(2, ceil(N/2))` theo snapshot thành viên hoạt động trong ngày (loại trừ `PENDING`).
- **Đồng thời & Idempotency:** Sử dụng `pg_advisory_xact_lock` theo hội thoại/cặp bạn bè + khóa unique ở tầng PostgreSQL (`conv_streak_contrib_conv_user_day_key`, `ChallengeProgressLog`) đảm bảo không trùng đóng góp hoặc cộng đúp điểm khi nhiều request đến song song.
- **Bảo mật:** Phân quyền động theo người xem; chặn giả mạo `x-test-now` ở production; chặn `finalizeChallenge` trước `endAt`; 0 cược Xu, 0 thưởng phụ khi chia sẻ.

## 5. Hình Ảnh Minh Họa Đề Xuất (Chương 5 & 6)
- *Hình 5.x1:* `docs/integration/screenshots/int01i/01-messenger-activity-modal.png` — Giao diện chọn hoạt động hoàn thành đủ điều kiện giữ Chuỗi trong Messenger.
- *Hình 5.x2:* `docs/integration/screenshots/int01i/02-direct-streak-shared-proof.png` — Thẻ hoạt động chia sẻ kèm ảnh minh chứng riêng tư, Lời mời đồng hành và Thách đấu Duo (0 Xu).
- *Hình 5.x3:* `docs/integration/screenshots/int01i/03-bob-collab-challenge-details-streak.png` — Cập nhật Chuỗi đồng hành `1/3` (`2/2 thành viên`) trên thanh tiêu đề và bảng Chi tiết hội thoại.
- *Hình 5.x4:* `docs/integration/screenshots/int01i/04-floating-chat-streak-cards.png` — Đồng bộ huy hiệu Chuỗi và thẻ hoạt động trên Bong bóng chat nổi.
- *Hình 5.x5:* `docs/integration/screenshots/int01i/05-task-detail-live-share.png` — Modal chia sẻ trực tiếp vào Messenger từ trang Chi tiết nhiệm vụ.

## 6. Tóm Tắt Kiểm Thử & Giới Hạn Hệ Thống (Chương 6)
- **Đã triển khai & kiểm chứng tự động:** Migration `0 -> 19` và `18 -> 19` (`0` drift), Backend `48/48` (gồm 22/22 kịch bản Social Streak + bộ test-clock tiêu cực + daily reconciliation), Vitest `172/172`, Fox Gate I `32/32`, Playwright Mocked `47/47`, Playwright Live `27/27` (`0 retries`).
- **Phạm vi còn để ngỏ (không tuyên bố đã hoàn thành production):** Transactional Outbox & tích hợp Apache NiFi production (chỉ mới dừng ở PoC độc lập & hợp đồng `eventTypes.js`), Shop thanh toán thật, AI Studio, Mobile app (TV2), các nhánh Mascot mở rộng sau Gate I (TV4), và cơ chế phân công Task chéo giữa các thành viên trong Group Quest.
