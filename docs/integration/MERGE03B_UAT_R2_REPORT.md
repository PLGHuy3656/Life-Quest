# MERGE-03B-UAT-R2 — Báo Cáo Tái Cấu Trúc Đặt Đúng Miền Work Hub & Trải Nghiệm Chia Sẻ Bản Địa

- **Trạng thái:** `OWNER UAT ACCEPTED — MERGE-03B FINAL PUBLICATION APPROVED`
- **Quyết định Owner UAT:** Owner đã kiểm tra thủ công phiên bản `MERGE-03B-UAT-R2` bao gồm chỉnh sửa bố cục thẻ ngang full-width (`34a0c775988ccbbbf792fa67a194694b6d22b1ec`) và chấp nhận toàn bộ checkpoint để công bố lên `develop`.
- **Nhánh ứng viên:** `integration/merge03b-collaboration-streak` (`34a0c775988ccbbbf792fa67a194694b6d22b1ec`)
- **Workspace triển khai:** `D:\Development\LifeQuest_Worktrees\Merge03B`
- **Primary Live:** `http://127.0.0.1:45531` (Web), `http://127.0.0.1:45532/api/v1/health` (`lifequest-primary-backend:merge03b-uat-r2`), `http://127.0.0.1:45535/login` (pgAdmin)
- **Tác nhân thực thi duy nhất:** Antigravity (không push remote, không merge `develop`/`main`, NiFi giữ nguyên trạng thái dừng, chưa bắt đầu `INT-01G`).

---

## 1. Nguyên Nhân Gốc Của Việc Đặt Sai Miền Ở UAT-R1

1. Ở `MERGE-03B-UAT-R1`, toàn bộ 3 loại hoạt động cộng tác (Task Collaboration, Habit Collaboration + Duo/Group Challenge, và Goal-based Group Quest) đều được gom chung vào một bảng `WorkCollaborationPanel` gắn trên trang **Task** (`WorkPage.tsx`).
2. Khi người nhận chấp nhận Thách đấu hoặc Quest nhóm, Backend tạo bản ghi thực thi `participantQuestId` trên bảng `Quest`, khiến trang Task hiển thị nhầm các `participantQuestId` đó như nhiệm vụ cá nhân độc lập.
3. Trang **Habit** (`HabitsPage.tsx`) chưa đọc dữ liệu Thách đấu / Habit Collaboration từ `GET /api/v1/collaboration/hub`, còn trang **Quest** (`QuestsPage.tsx`) chỉ tải Goal do chính người dùng sở hữu (`useWorkGoalsQuery`) và `GET /api/v1/goals/:goalId` trả `403` cho thành viên đã chấp nhận tham gia.

---

## 2. Kiến Trúc Phân Miền Bản Địa Sau UAT-R2 (Giữ Nguyên 20 Canonical Migrations)

| Miền Work Hub / Messenger | Nội dung hiển thị bản địa | Ghi chú bảo toàn miền & ACL |
|---|---|---|
| **Task (`/work` — `WorkPage.tsx`)** | Personal Tasks + Accepted Task Collaborations (gắn huy hiệu `Đồng hành · <tên bạn> · X lượt chung` ngay trên `TaskCardRow`) + lời mời Task chờ duyệt (`work-task-pending-collabs`) | Đã gỡ hoàn toàn `WorkCollaborationPanel` khỏi trang Task; loại trừ `excludedFromPersonalTasksQuestIds` (Challenge & GroupQuest `participantQuestId`) và Habit-only collaboration để **không bao giờ** rò rỉ Thách đấu hay Quest nhóm sang trang Task. |
| **Habit (`/work/habits` — `HabitsPage.tsx` + `HabitCollaborationAndChallengesSection.tsx`)** | Personal Habits + Accepted/Pending Habit Collaborations + **Duo Challenge (0 Xu)** + **Group Challenge (0 Xu)** + bộ lọc `Tất cả`, `Cá nhân`, `Đồng hành`, `Thách đấu` | Mỗi thẻ Thách đấu hiển thị tên, loại Duo/Nhóm (`0 Xu`), ngày bắt đầu/kết thúc, thời gian còn lại, trạng thái, bảng xếp hạng tiến độ cá nhân & đối thủ/nhóm, nút `Thực hiện ngay`, và `Chi tiết` (`habit-challenge-detail-modal`). Không tự bịa lịch lặp cho Challenge chưa có lịch lặp. |
| **Quest (`/work/quests` — `QuestsPage.tsx` + `QuestDetailPage.tsx` + `SharedQuestParticipantDetailView.tsx`)** | Personal Quests + Accepted 1:1 Quest Collaboration (`Đồng hành Quest`) + Accepted Cooperative Group Quest (`Quest nhóm hợp tác`) + lời mời Quest chờ duyệt (`Chấp nhận / Từ chối` ngay trên thẻ) | Dùng chung cấu trúc `QuestJourneyCard` bản địa (ảnh bìa `QuestCoverArt`, số chặng, thành viên, tiến độ chung, không dùng mock preview ở chế độ live). Bấm thẻ mở `/work/quests/:goalId` qua `GET /api/v1/collaboration/shared-goal/:goalId`: người tham gia đã chấp nhận xem tổng quan, chặng, thành viên, tiến độ chung và thực thi phần việc của chính mình — **tuyệt đối ẩn nút Sửa/Xóa/Lưu trữ/Thêm chặng của chủ sở hữu** và trả `403` với người ngoài hoặc lời mời chưa chấp nhận. |
| **Calendar (`/calendar`)** | Các hoạt động đã chấp nhận có lịch lặp thực tế (ví dụ Habit Collaboration lặp hằng ngày 21:00) hiển thị tự nhiên theo đúng luật lặp hiện hữu | Không tạo lịch giả, không lộ dữ liệu riêng tư của người mời. |
| **Messenger (`/messages`)** | Lời mời, thẻ hoạt động chia sẻ, Chuỗi đồng hành tự động, điều hướng thẳng về chi tiết bản địa được cấp quyền (`/work/tasks/:id`, `/work/habits?filter=challenges`, `/work/quests/:goalId`) | Giữ nguyên toàn bộ tính năng UAT-R1 (Social Streak, Toast tin nhắn đến, Notification V1, huy hiệu chưa đọc toàn cục, thu hồi & tìm kiếm). |

---

## 3. Thay Đổi API & Lược Đồ (0 Migration Mới)

- **Schema / Migrations:** **0 thay đổi lược đồ** — bảo toàn nguyên vẹn byte-identical cả **20 canonical migrations**.
- **Backend API mở rộng:**
  - `GET /api/v1/collaboration/hub`: bổ sung `hasRecurringSchedule`, `sourceQuestId`, `conversationType`, metadata `Goal` (`description`, `goalStatus`, `startDate`, `dueDate`, `milestoneCount`, `ownerDisplayName`, `ownerUsername`) cho `groupQuests`, và `excludedFromPersonalTasksQuestIds`.
  - `POST /api/v1/collaboration/group-quests`: hỗ trợ cả hội thoại `DIRECT` (1:1 `Đồng hành Quest`) và `GROUP` (`Quest nhóm hợp tác`), vẫn giữ nguyên khóa giao dịch & kiểm tra quyền bạn bè/thành viên.
  - `GET /api/v1/collaboration/shared-goal/:goalId`: điểm cuối mới kiểm soát ACL chặt chẽ (chỉ trả dữ liệu cho chủ `Goal` hoặc thành viên `GroupQuest` đã `ACCEPTED`; trả `403 GOAL_ACCESS_DENIED` cho người chưa chấp nhận hoặc người ngoài).

---

## 4. Kết Quả Kiểm Thử Tự Động & Bảo Mật (`0 retries`)

- **Xác minh `xp-coin-sync.live.spec.ts`:** Chỉ bổ sung 1 dòng chờ `data-source="LIVE"` sau `page.goto('/')` để tránh race condition khi hydrate refresh token; không thay đổi hay làm yếu bất kỳ assertion thưởng XP/Coin nào.
- **Backend:** `lint` (`0` warnings), `build` (`160` files, Prisma `7.10.1`), Policy/Socket **`4/4`**, `int01iAcceptance` **`4/4`**, `int01jAcceptance` **`7/7`**, Full Integration **`33/33`** -> **`48/48` PASS**.
- **Frontend:** `typecheck` (`0` errors), `lint` (`0` warnings), `build` + Fox Gate I **`32/32`**, Vitest **`172/172`** (`39/39` files), Playwright Mocked **`47/47`**, Playwright Live **`29/29`** (`13.0m`, một lần chạy liên tục, `0 retries`, gồm `merge03b-uat-r1.live.spec.ts` và `merge03b-uat-r2.live.spec.ts`).

---

## 5. 8 Ảnh Nghiệm Thu Trình Duyệt Thực Tế (`docs/integration/screenshots/merge03b_uat_r2/`)

1. `01-task-page-task-collaboration.png` — Trang Task với Task đồng hành bản địa (không có Challenge / Group Quest).
2. `02-habit-page-personal-and-duo-challenge.png` — Trang Habit với thói quen cá nhân, thói quen đồng hành & Thách đấu Duo.
3. `03-habit-page-group-challenge.png` — Trang Habit (bộ lọc `Thách đấu`) hiển thị Thách đấu Nhóm & Duo (0 Xu).
4. `04-challenge-detail-and-progress.png` — Modal Chi tiết thách đấu kèm bảng xếp hạng & tiến độ thực tế `1/3 lượt (33%)`.
5. `05-quest-page-personal-and-shared-quests.png` — Trang Quest với thẻ bản địa cho Hành trình cá nhân, Đồng hành Quest và Quest nhóm hợp tác.
6. `06-quest-detail-accepted-participant.png` — Chi tiết Hành trình ở chế độ thành viên đã chấp nhận (chỉ đọc Goal/Chặng, nút `Thực hiện ngay`).
7. `07-group-quest-detail.png` — Chi tiết Quest nhóm hợp tác (3 thành viên, trạng thái & chặng thực tế).
8. `08-calendar-scheduled-participant-activities.png` — Lịch hiển thị hoạt động đồng hành có lịch lặp thực tế.

---

## 6. Triển Khai Primary & Bảo Toàn Dữ Liệu

- **Sao lưu mới trước cutover:** `D:\Development\LifeQuest_Backups\MERGE03B_UAT_R2_PRE_CUTOVER` (`198,660` bytes dump, `397` mục TOC `pg_restore --list`, `43` tệp media, `ROLLBACK_PLAN.md`).
- **Kết quả xác minh sau cutover:**
  - `http://127.0.0.1:45531/` (`200 OK`), `http://127.0.0.1:45532/api/v1/health` (`200 OK`, `lifequest-primary-backend:merge03b-uat-r2`), `http://127.0.0.1:45535/login` (`200 OK`), `http://127.0.0.1:45531/socket.io/?EIO=4&transport=polling` (`200 OK`).
  - `NODE_ENV=production`, không tồn tại biến test-clock.
  - `POST_CUTOVER_MIGRATIONS=20`, `ROW_COUNT_DIFF_COUNT=0` (58/58 bảng khớp tuyệt đối), `MEDIA_SHA256_DIFF_COUNT=0` (43/43 tệp media khớp byte-for-byte).
  - NiFi & QA Postgres đều đang dừng.

---

## 7. Hạn Chế Còn Để Ngỏ (Chưa Thuộc Phạm Vi UAT-R2)

- Phân công từng Task/Chặng chéo giữa nhiều thành viên trong cùng một `GroupQuest` chưa thuộc phạm vi phiên bản hiện tại (mỗi thành viên chỉ thực thi bản ghi `participantQuestId` được cấp phép cho chính mình, hiển thị ghi chú minh bạch trên giao diện).
- Shop thanh toán thật, AI Studio (TV3), Mobile app (TV2), Notification V2 / Apache NiFi production pipeline vẫn ở trạng thái hoãn theo kế hoạch.
