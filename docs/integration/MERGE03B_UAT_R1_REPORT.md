# MERGE-03B-UAT-R1 — Báo Cáo Khắc Phục UAT, Kiểm Thử & Triển Khai Primary

- **Trạng thái:** `MERGE-03B-UAT-R1 PASS` — *(Bố cục Work Hub sau đó đã được tái cấu trúc phân miền bản địa sang Task / Habit / Quest trong `MERGE03B_UAT_R2_REPORT.md`)*
- **Nhánh ứng viên:** `integration/merge03b-collaboration-streak`
- **Workspace triển khai:** `D:\Development\LifeQuest_Worktrees\Merge03B`
- **Primary Live:** `http://127.0.0.1:45531` (Web), `http://127.0.0.1:45532/api/v1/health` (API — `lifequest-primary-backend:merge03b-uat-r1`), `http://127.0.0.1:45535/login` (pgAdmin)
- **Tác nhân thực thi duy nhất:** Antigravity (không đẩy remote, không merge `develop`/`main`, không bật NiFi, chưa bắt đầu `INT-01G`).

---

## 1. Hoàn Thiện 8 Hạng Mục Owner UAT (B-UAT-01 .. B-UAT-08)

| Mã UAT | Nguyên nhân gốc | Khắc phục đã triển khai & kiểm chứng |
|---|---|---|
| **B-UAT-01** | `HabitDetailModal.tsx` còn giữ thông báo cũ `"Gửi thói quen cho bạn bè đang chờ Backend Social / Habit API."` và truyền `schedule.id` thay vì `quest.id`. | Thay bằng nút `Chia sẻ / Đồng hành` mở `LiveTaskShareModal` (`resourceKind="HABIT"`, truyền `selectedLiveSchedule.quest.id`), hỗ trợ chia sẻ Habit, chia sẻ lượt hoàn thành kèm minh chứng giữ Chuỗi và mời đồng hành. |
| **B-UAT-02** | `QuestDetailPage.tsx` chưa có điểm vào chia sẻ Quest (Backend `Goal`). | Bổ sung nút `Chia sẻ / Đồng hành` (`quest-detail-share-btn`) trên đầu trang Chi tiết Hành trình, mở `LiveTaskShareModal` (`resourceKind="QUEST"`) để chia sẻ Quest hoặc mời Quest nhóm. |
| **B-UAT-03** | Thẻ hoạt động chia sẻ trong Messenger không bấm được để xem chi tiết. | Nâng cấp `LiveActivityCard.tsx` với nút `Xem chi tiết ↗` (`activity-card-open-detail`) mở `SharedActivityDetailModal.tsx` gọi `GET /api/v1/collaboration/shared-detail?messageId=<uuid>` kiểm soát ACL phía máy chủ (thành viên, `joinedAt`, chưa thu hồi, không bị chặn). |
| **B-UAT-04** | Chấp nhận lời mời đồng hành không cấp phát nhiệm vụ trong Work Hub của người nhận và hoàn thành không tự đồng bộ. | Thêm Migration #20 (`participantQuestId`), `collaborationHubService.ensureParticipantQuestTx` (giao dịch & idempotent chỉ khi chấp nhận, chỉ sao chép tiêu đề/loại/ưu tiên & lịch lặp, không rò rỉ dữ liệu riêng tư), `WorkCollaborationPanel.tsx` trên `/work` với nút `Thực hiện ngay`, và tự động đồng bộ tiến độ từ `executionsService.completeExecution`. |
| **B-UAT-05** | Thách đấu Duo/Nhóm (0 Xu) chưa có vòng đời tham gia đầy đủ trên Work Hub. | Hiển thị đầy đủ Thách đấu đang chờ/đang diễn ra/đã hoàn tất trên `WorkCollaborationPanel.tsx` (0 Xu, thời gian còn lại, bảng xếp hạng, chấp nhận/từ chối, `Thực hiện ngay` tới `participantQuestId`, tổng kết khi đủ điều kiện `CHALLENGE_NOT_ENDED`). |
| **B-UAT-06** | Không có thông báo nổi thời gian thực khi nhận tin nhắn mới ở ngoài `/messages`. | Tạo `IncomingMessageToast.tsx` gắn toàn cục trong `AppShell.tsx`, lắng nghe tăng `unreadCount` theo thời gian thực qua Socket.IO, khử trùng lặp, không báo người gửi hoặc hội thoại đang mở, bấm vào mở đúng `/messages?conv=<id>` và tự tải lịch sử. |
| **B-UAT-07** | Không lưu thông báo nghiệp vụ khi chia sẻ hoạt động / mời đồng hành / thách đấu / chuỗi xã hội. | Mở rộng `registerNotificationListeners.js` (Notification V1 — PostgreSQL) cho 9 sự kiện: `ACTIVITY_SHARED`, `COLLAB_INVITED`, `COLLAB_RESPONDED`, `DUO_CREATED`, `CHALLENGE_INVITED`, `DUO_STARTED`, `CHALLENGE_COMPLETED`, `SOCIAL_STREAK_FORMED`, `SOCIAL_STREAK_LOST`. |
| **B-UAT-08** | Thiếu huy hiệu số tin nhắn chưa đọc toàn cục trên thanh điều hướng. | Bổ sung huy hiệu chưa đọc từ Backend trên `DesktopHeader.tsx` (`header-messenger-unread-badge`) và điều hướng tablet/mobile trong `AppShell.tsx`, ẩn khi `0`, hiển thị `99+` khi vượt 99, tách biệt hoàn toàn với chuông Thông báo và tự đồng bộ khi đọc/reload/reconnect. |

---

## 2. Xác Minh Migration #20 & Bảo Toàn Dữ Liệu Primary

- **Migration #20:** `backend/prisma/migrations/20261202120000_merge03b_uat_r1_participant_quests/migration.sql` (chỉ bổ sung cột nullable `participantQuestId` + chỉ mục trên `ChallengeMember`, `ActivityCollaborationParticipant`, `GroupQuestParticipant`; giữ nguyên byte-identical 19 migration trước).
- **Kiểm tra 0-Drift:**
  - DB sạch `0 -> 20`: `prisma migrate diff` exit `0` (`No difference detected.`).
  - Bản sao Primary `19 -> 20`: `prisma migrate diff` exit `0` (`No difference detected.`).
- **Sao lưu mới trước cutover Primary:** `D:\Development\LifeQuest_Backups\MERGE03B_UAT_R1_PRE_CUTOVER`
  - `lifequest_uat01_pre_uatr1.dump`: `196,097` bytes, `pg_restore --list` xác nhận `394` mục TOC hợp lệ.
  - `media_pre_uatr1.tar.gz` + `media_pre_sha256.txt`: `43` tệp media thực tế.
  - Đầy đủ `pre_cutover_row_counts.txt`, `docker-compose.primary.yml`, `frontend_dist_pre.zip`, `backend_image_pre.txt`, `ROLLBACK_PLAN.md`.
- **Kết quả Cutover Primary (`lifequest_uat01`):**
  - `_prisma_migrations`: `19 -> 20`.
  - **So sánh 58 bảng (`pre` vs `post`):** Chỉ duy nhất `_prisma_migrations` đổi `19 -> 20`; toàn bộ **57 bảng dữ liệu nghiệp vụ khớp 100%** (bao gồm các bản ghi Owner mới tạo khi test MERGE-03B: `User=34`, `Quest=28`, `QuestExecution=25`, `Media=43`, `Message=10`, `Notification=26`, `ActivityCollaboration=1`, `Challenge=1`, `ConversationStreak=1`).
  - **So sánh SHA-256 Media:** `MEDIA_SHA256_DIFF_COUNT=0` (43/43 tệp khớp byte-for-byte).
  - **Kiểm tra Endpoint & Bảo mật Runtime:**
    - `http://127.0.0.1:45531/` -> `200 OK`
    - `http://127.0.0.1:45532/api/v1/health` -> `200 OK` (`database: connected`)
    - `http://127.0.0.1:45535/login` -> `200 OK`
    - `http://127.0.0.1:45531/socket.io/?EIO=4&transport=polling` -> `200 OK` (handshake Socket.IO hợp lệ)
    - `NODE_ENV=production` (không tồn tại `ALLOW_TEST_CLOCK` hay `LQ_ALLOW_TEST_CLOCK`).
    - `lifequest-anti-nifi-*` đang dừng; `lifequest-codex-qa-postgres-1` đã dừng sau QA.

---

## 3. Ma Trận Kết Quả Kiểm Thử Tự Động (Zero Retries)

| Hạng mục kiểm thử | Kết quả | Ghi chú |
|---|---|---|
| Backend `npm run lint` | **PASS** (`0` warnings) | `--max-warnings 0` |
| Backend `npm run build` | **PASS** (`160` files, Prisma `7.10.1`) | Clean Babel + Prisma Client |
| Backend Policy & Socket Security | **4/4 PASS** | Identity, rooms, revocation, validation |
| Backend `int01iAcceptance.test.mjs` | **4/4 PASS** | 22/22 Social Streak + test-clock + daily reconciliation |
| Backend `int01jAcceptance.test.mjs` | **7/7 PASS** | `MEASURED_PASSIVE_SESSION_REVOCATION_DELAY_MS=3917ms` |
| Backend Full Integration (12 files) | **33/33 PASS** | Auth, Rewards, Proofs, Habits, Social, Notifications |
| Frontend `typecheck` & `lint` | **PASS** (`0` errors, `0` warnings) | `tsc -b --noEmit` + ESLint |
| Frontend `build` & Fox Gate I | **PASS** (`32/32` assets verified) | `GATE_I_FINAL_SHA256SUMS.txt` |
| Frontend Vitest Unit/Component | **172/172 PASS** (`39/39` files) | Đã phát hiện & vá guard `WorkCollaborationPanel` |
| Frontend Playwright Mocked E2E | **47/47 PASS** (`0 retries`) | Desktop, Tablet, Mobile responsive matrix |
| Frontend Playwright Live E2E | **28/28 PASS** (`0 retries`, 11.3m) | Một lần chạy liên tục gồm `merge03b-uat-r1.live.spec.ts` |

---

## 4. Ảnh Minh Chứng Đã Kiểm Tra Trực Quan

- `docs/integration/screenshots/merge03b_uat_r1/01-habit-detail-live-share.png`
- `docs/integration/screenshots/merge03b_uat_r1/02-quest-detail-live-share.png`
- `docs/integration/screenshots/merge03b_uat_r1/03-bob-unread-badge-and-toast.png`
- `docs/integration/screenshots/merge03b_uat_r1/04-clickable-shared-card-detail.png`
- `docs/integration/screenshots/merge03b_uat_r1/05-work-hub-collab-challenge-progress.png`

---

## 5. Hiệu Chính Danh Tính 4 Thành Viên (Section 19)

Đã hiệu chính trong `docs/integration/MERGE03B_NORMAL_MERGE_AND_ANCESTRY.md` và `MERGE03B_ACADEMIC_EVIDENCE.md`:
- **TV1:** Huynh Van Kha (Backend)
- **TV2:** LGH206 (Mobile)
- **TV3:** VKhamNguyen (Social & AI)
- **TV4 (Owner):** Foxber3656 / Phạm Lê Gia Huy (Frontend, Mascot & Integration)
