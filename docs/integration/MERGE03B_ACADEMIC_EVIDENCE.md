# MERGE-03B — Tư Liệu Học Thuật Cho Báo Cáo Đồ Án Tốt Nghiệp (Chương 5 & Chương 6)

> Tài liệu này tổng hợp chứng cứ kỹ thuật xác thực từ mã nguồn và kết quả kiểm thử thực tế cho **Chương 5 (Cài đặt hệ thống)** và **Chương 6 (Kiểm thử và đánh giá)**. Chỉ ghi nhận tính năng đã cài đặt và kiểm chứng; tách bạch rõ phần đã hoàn thành và phần còn để ngỏ (deferred).

## 1. Kiến Trúc & Module Đã Triển Khai (Chương 5)
- **Backend (`backend/src/modules/collaboration/` & `backend/src/common/events/`):**
  - `socialStreakService.js`: động cơ Chuỗi đồng hành tự động theo hội thoại (`Asia/Ho_Chi_Minh`, khóa advisory lock `pg_advisory_xact_lock`, đánh giá ngày đóng theo thứ tự thời gian & idempotent, đối soát định kỳ `reconcileAllSocialStreaks`).
  - `collaborationHubService.js` *(MERGE-03B-UAT-R1)*: cấp phát `participantQuestId` giao dịch & idempotent chỉ khi người nhận chấp nhận lời mời đồng hành / thách đấu / Quest nhóm (chỉ sao chép mẫu tiêu đề/loại/ưu tiên và lịch lặp, không rò rỉ ghi chú hay ảnh minh chứng riêng tư của người mời), tự động đồng bộ tiến độ từ `executionsService.completeExecution` sang Collaboration/Challenge/GroupQuest, và cung cấp `GET /api/v1/collaboration/hub` + `GET /api/v1/collaboration/shared-detail?messageId=<uuid>` kiểm soát ACL theo người xem.
  - `collaborationService.js`, `collaborationController.js`, `collaborationValidation.js`, `collaborationRoute.js` gắn tại `/api/v1/collaboration`.
  - `registerNotificationListeners.js` *(MERGE-03B-UAT-R1)*: lưu thông báo nghiệp vụ thực vào PostgreSQL (Notification V1) cho `ACTIVITY_SHARED`, `COLLAB_INVITED`, `COLLAB_RESPONDED`, `DUO_CREATED`, `CHALLENGE_INVITED`, `DUO_STARTED`, `CHALLENGE_COMPLETED`, `SOCIAL_STREAK_FORMED`, `SOCIAL_STREAK_LOST`.
  - `backend/src/common/utils/testClock.js`: cô lập hoàn toàn đồng hồ kiểm thử khỏi runtime production.
  - `backend/src/modules/media/mediaService.js` (`getSharedProofPhoto`): cấp quyền xem ảnh minh chứng động qua `LOCAL_PRIVATE_V1` không nhân bản byte.
- **Frontend (`front-end/src/features/messages/`, `front-end/src/features/collaboration/`, `front-end/src/features/work/`, `front-end/src/components/shell/`):**
  - `collaborationApi.ts`, `LiveSocialStreakBadge.tsx`, `MessengerActivityModal.tsx`, `LiveActivityCard.tsx`, `SharedActivityDetailModal.tsx` *(B-UAT-03)*, `LiveTaskShareModal.tsx` (hỗ trợ đủ `TASK`, `HABIT`, `QUEST`), `WorkCollaborationPanel.tsx` *(B-UAT-04/05)*, `IncomingMessageToast.tsx` *(B-UAT-06)*.
  - Tích hợp vào `MessagesPage.tsx` (hỗ trợ deep-link `/messages?conv=<id>`), `HabitDetailModal.tsx` *(B-UAT-01)*, `QuestDetailPage.tsx` *(B-UAT-02)*, `WorkPage.tsx`, `DesktopHeader.tsx` & `AppShell.tsx` *(B-UAT-08 huy hiệu chưa đọc toàn cục, tách biệt chuông thông báo)*.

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
| `GET` | `/api/v1/collaboration/hub` | Tổng hợp Đồng hành, Thách đấu Duo/Nhóm và Quest nhóm trong Work Hub kèm `participantQuestId` |
| `GET` | `/api/v1/collaboration/shared-detail?messageId=:id` | Trả về chi tiết hoạt động chia sẻ theo ACL phía máy chủ (thành viên, `joinedAt`, chưa thu hồi, không bị chặn) |
| `GET` | `/api/v1/collaboration/shared-goal/:goalId` | Trả về chi tiết Hành trình (`Goal`) + Chặng (`Milestone`) + thành viên + phần việc được cấp phép của người tham gia đã chấp nhận (`403` với người chưa chấp nhận hoặc người ngoài) |

## 3. Lược Đồ Cơ Sở Dữ Liệu (Migration #19 & #20 — Additive)
- **Migration #19 (`20261202000000_int01i_collaboration_social_streak`):** Mở rộng `Message` (`activityRefType`, `activityRefId`) và `Challenge` (`conversationId`, `mode`, `sourceQuestId`, `targetCount`, `winnerUserId`, `outcome`); thêm 8 bảng mới (`ConversationStreak`, `ConversationStreakDay`, `ConversationStreakContribution`, `ChallengeProgressLog`, `ActivityCollaboration`, `ActivityCollaborationParticipant`, `GroupQuest`, `GroupQuestParticipant`).
- **Migration #20 (`20261202120000_merge03b_uat_r1_participant_quests`):** Bổ sung cột tùy chọn `participantQuestId` + chỉ mục tương ứng trên `ChallengeMember`, `ActivityCollaborationParticipant`, và `GroupQuestParticipant` để gắn bản sao nhiệm vụ thực thi độc lập của từng thành viên chấp nhận tham gia.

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
- *Hình 5.x6:* `docs/integration/screenshots/merge03b_uat_r1/01-habit-detail-live-share.png` — Chia sẻ & mời đồng hành trực tiếp từ chi tiết Habit (`B-UAT-01`).
- *Hình 5.x7:* `docs/integration/screenshots/merge03b_uat_r1/02-quest-detail-live-share.png` — Chia sẻ & mời Quest nhóm trực tiếp từ chi tiết Hành trình (`B-UAT-02`).
- *Hình 5.x8:* `docs/integration/screenshots/merge03b_uat_r1/03-bob-unread-badge-and-toast.png` — Huy hiệu tin nhắn chưa đọc toàn cục tách biệt chuông thông báo và toast tin nhắn đến thời gian thực (`B-UAT-06`, `B-UAT-08`).
- *Hình 5.x9:* `docs/integration/screenshots/merge03b_uat_r1/04-clickable-shared-card-detail.png` — Mở chi tiết hoạt động chia sẻ có xác thực quyền phía máy chủ (`B-UAT-03`).
- *Hình 5.x10:* `docs/integration/screenshots/merge03b_uat_r1/05-work-hub-collab-challenge-progress.png` — Vòng đời Đồng hành & Thách đấu Duo (0 Xu) và đồng bộ tiến độ.
- *Hình 5.x11 – 5.x18 (MERGE-03B-UAT-R2 — Phân miền bản địa Work Hub):* `docs/integration/screenshots/merge03b_uat_r2/01-task-page-task-collaboration.png` .. `08-calendar-scheduled-participant-activities.png` — Chứng minh phân miền đúng: Task đồng hành trên trang Task, Thách đấu Duo/Nhóm (0 Xu) & Habit đồng hành trên trang Habit, Đồng hành Quest & Quest nhóm hợp tác bản địa trên trang Quest + Chi tiết thành viên chỉ đọc, và lịch lặp trên Calendar.

## 6. Tóm Tắt Kiểm Thử, Nghiệm Thu Owner & Giới Hạn Hệ Thống (Chương 6 & Chương 7)
- **Kiểm chứng tự động trên commit ứng viên cuối (`34a0c775988ccbbbf792fa67a194694b6d22b1ec`):**
  - Bảo toàn **20 canonical migrations** (`0 -> 20` và `19 -> 20`, `0` drift).
  - **Backend (`48/48` PASS):** Policy/Socket `4/4`, INT-01I `4/4` (gồm `22/22` kịch bản Social Streak + test-clock tiêu cực + daily reconciliation), INT-01J `7/7`, Backend Integration `33/33` (nguồn Backend không thay đổi ở commit bố cục `34a0c775`).
  - **Frontend (chạy đầy đủ trên `34a0c775`):** `typecheck` (`0` errors), `lint` (`0` warnings), `build` + Fox Gate I `32/32`, Vitest **`172/172`** (`39/39` files), Playwright Mocked **`47/47`** (`0 retries`), Playwright Live **`29/29`** (`10.1m`, một lần chạy liên tục `0 retries`).
- **Nghiệm thu thủ công của Owner (tách biệt với kiểm thử tự động):** Owner đã đánh giá trực tiếp trên môi trường Primary (`http://127.0.0.1:45531`), trải qua 2 vòng chỉnh sửa UAT (`UAT-R1` hoàn thiện luồng chia sẻ/Work Hub/thông báo/huy hiệu chưa đọc; `UAT-R2` phân miền bản địa Task/Habit/Quest + thẻ ngang full-width) và **chính thức chấp nhận tổng thể checkpoint MERGE-03B**.
- **Phạm vi còn để ngỏ (không tuyên bố đã hoàn thành production):**
  - Phân công từng Task/Chặng chéo giữa nhiều thành viên trong cùng một Group Quest (hiện mỗi thành viên thực thi bản ghi `participantQuestId` được cấp phép cho chính mình).
  - Tích hợp hiệu ứng Mascot cho Social Streak (`INT-01K`).
  - Transactional Outbox, luồng Apache NiFi production & Notification V2 (`INT-01E`; hiện chỉ dừng ở PoC độc lập & hợp đồng `eventTypes.js`).
  - Đặt cược Xu & âm thanh chime chưa được duyệt (giữ tắt).
  - Shop thanh toán thật, AI Studio (TV3 — VKhamNguyen), ứng dụng Mobile (TV2 — LGH206), và các nhánh Mascot mở rộng sau Gate I (TV4 — Foxber3656 / Phạm Lê Gia Huy).
