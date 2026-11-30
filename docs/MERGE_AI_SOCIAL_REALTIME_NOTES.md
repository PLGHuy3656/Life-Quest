# Ghi chú PR #29: AI Pipeline, Luồng Nghiệp vụ, Backend Contract & Hướng dẫn Chạy

> **Nhánh:** `feature/ai-and-smart-engagement` → **`main`** (`origin/main`)  
> **Mục tiêu:** Đưa vào phần AI Pipeline độc lập + Docker 2 bước với **~0% conflict**, đồng thời cung cấp đầy đủ đặc tả luồng nghiệp vụ & Backend Contract để nhóm nối vào sau khi `develop → main` hoàn tất.

---

## 1. Phạm vi PR #29 & Lý do tách nhánh an toàn

| Nhóm | Thành phần | Trạng thái & Lý do |
| :--- | :--- | :--- |
| **Đẩy ngay vào PR #29 (`main`)** | - `ai-pipeline/` (đầy đủ engines, routes, fixtures, `Dockerfile`, **10/10 test suites — 50/50 tests PASS**)<br>- Lớp Frontend AI client độc lập (`types/ai.ts`, `aiPipelineApi.ts`, `aiLocalFallback.ts`, `aiNotificationBus.ts`, `dailyWakeupState.ts`, proxy `/ai-api` trong `front-end/vite.config.ts`)<br>- Docker 2 bước (`docker-compose.yml`, `ai-pipeline/Dockerfile`, `backend/Dockerfile`, `.env.docker.example`, `.gitignore`)<br>- File tài liệu duy nhất này (`docs/MERGE_AI_SOCIAL_REALTIME_NOTES.md`) | **~0% conflict** với `develop` (`FE13–FE19E` và 20 module backend). `origin/main` chưa có migration `20261126093728_init_all_remaining_modules`, nên tách riêng phần phụ thuộc DB mới giúp PR #29 merge sạch ngay. |
| **Chờ PR #2 (sau khi nhóm merge `develop → main`)** | - Backend mới & mở rộng: `media`, `messages`, `ai-social`, `realtime/socketServer.js`, `jobs/*`, `rewardFormula.js`, `dailyDefaultsSeed.js`, `executions`/`schedules`/`quests`/`duos`/`social`/`streaks`, 3 migration (`20261129*`, `20261130*`)<br>- Frontend nối live API/Socket.IO (`features/ai/*`, `DuoChallengeDetailPage.tsx`, `ChallengePickerModal.tsx`, `DashboardPage`, `WorkPage`, `QuestsPage`, `MessagesPage`) | Đã hoàn thiện & **PASS 12/12 bước E2E** ở bản tích hợp local (`LifeQuest_Integration`); sẽ mở PR #2 ngay sau khi `develop` vào `main`. |

---

## 2. Đầy đủ Chức năng & Luồng hoạt động (Input → Output)

### 2.1. Tầng AI Pipeline (`ai-pipeline/`, cổng `:8001`)
Hoạt động theo cơ chế **Hybrid**: dùng Gemini API khi có `AI_API_KEY`, tự động chuyển **offline deterministic fallback** khi bỏ trống `AI_API_KEY`.

| Tính năng | Endpoint (`ai-pipeline`) | Input → Output chính |
| :--- | :--- | :--- |
| **Fox Assistant & RAG Knowledge Base** | `POST /v1/assistant/chat`<br>`POST /v1/knowledge/search` | Tin nhắn người dùng + ngữ cảnh → phản hồi trợ lý Cáo kèm trích dẫn từ `lifequestKnowledgeBase`. |
| **Đề xuất & Tinh chỉnh lộ trình Quest Hành trình** | `POST /v1/roadmaps/generate`<br>`POST /v1/roadmaps/refine` | Mục tiêu & thời lượng → lộ trình Milestone/Quest gợi ý (cho phép người dùng chỉnh sửa trước khi lưu). |
| **Social Matching** | `POST /v1/social/friend-suggestions` (`-preview`) | Hồ sơ & thói quen → danh sách bạn đồng hành gợi ý kèm điểm tương thích và lý do. |
| **Memories Cinema (4+4)** | `POST /v1/social/memories-collage` (`-preview`) | Danh sách ảnh/hoạt động & điểm gắn kết → bố cục 4 khung lớn (điểm cao nhất) + 4 khung nhỏ (hoạt động Duo/bạn bè). |
| **Challenge Rescue** | `POST /v1/social/challenge-rescue` (`-preview`) | Trạng thái Duo/Challenge có nguy cơ đứt chuỗi → thông điệp động viên & hành động cứu chuỗi. |
| **Peer-Review Proof & Verification** | `POST /v1/social/proof-review` (`-preview`)<br>`POST /v1/proofs/verify` | Metadata/ảnh minh chứng → điểm tin cậy, cờ rủi ro hỗ trợ duyệt proof. |
| **Đánh thức Cáo 07:00** | `GET /v1/alarms/daily-wakeup`<br>`POST /v1/alarms/daily-wakeup/complete` | Trạng thái đánh thức theo từng `userId` (lưu tách biệt tại `dailyWakeupState.ts`) → hoàn thành minigame mở khóa thưởng ngày. |
| **Gợi ý Hành vi / Tủ đồ / Tiến độ / Thông báo / Tổng kết ngày** | `POST /v1/recommendations/analyze`<br>`POST /v1/wardrobe/recommendations`<br>`POST /v1/progress/evaluate`<br>`POST /v1/notifications/schedule`<br>`POST /v1/reflections/daily-summary` | Lịch sử hành vi 14 ngày & tiến độ → gợi ý nhiệm vụ, trang phục Cáo, đánh giá tiến độ, lịch nhắc thông minh và tổng kết cuối ngày. |

### 2.2. Luồng nghiệp vụ toàn hệ thống (cho User thật ở bản tích hợp)
- **Task / Habit / Quest & Gamification:**
  - Giao diện `/work/tasks` chia 3 khu vực độc nhất: **Ưu tiên** (Quest Hành trình + đang thực hiện), **Hôm nay** (Daily 5 + Habit 2 đã đặt giờ), **Gợi ý chưa đặt lịch**.
  - Luồng thực thi bắt buộc: **`Bắt đầu → Nộp ảnh (Xác nhận) → Hoàn thành`**. Chặn hoàn thành nếu thiếu ảnh (`400 PROOF_REQUIRED`), chặn làm lại trong ngày (`409 ALREADY_COMPLETED_TODAY`), khóa sửa/tắt lịch active khi chưa xong (`400 SCHEDULE_LOCKED_UNTIL_COMPLETE`), chống trùng tiêu đề (`409 QUEST_ALREADY_EXISTS`).
  - Công thức thưởng: Mặc định `20 Coin / 25 XP`. **Streak Daily** tăng `1 → +1%`, `2 → +3%`, `3 → +5%`, `4 → +7%` (trần `+50%`; đứt chuỗi về `1` và khóa nhân `0%` tới khi hoàn thành thêm ngày `+1`). **Bonus** `+50 Coin / +50 XP` tối đa 2 lần/ngày (không nhân Streak). **Quest Hành trình** không tính Streak ngày nhưng hưởng **Social Bonus** cao hơn (`0.6%/tim + 0.06%/comment`, trần `15%` so với `0.3%/0.03%`, trần `7%` của Task/Habit).
- **Ảnh → Social → Chat 1-1 / Nhóm → Duo / Memories Cinema:**
  - **Upload 1 lần, dùng đa nơi:** Upload ảnh tách thư mục (`task/habit/quest/duo/challenge/social/chat`) → tạo `Media` & `QuestProof` → chia sẻ lên Social (`POST /proofs/:id/share`) hoặc chuyển tiếp sang Chat/Nhóm (`POST /posts/:id/forward` qua metadata `PROOF_SHARE`, không upload lại file).
  - **Chat 1-1 / Nhóm / Bong bóng nổi:** Đồng bộ badge đỏ chưa đọc giữa `/messages` và bóng chat nổi, tự đẩy hội thoại có tin mới lên đầu theo `lastMessageAt`, hỗ trợ xóa/rời nhóm realtime.
  - **Thử thách Duo (3 / 7 / 20 ngày):** Chống mời trùng (`409 DUO_ALREADY_EXISTS`), khóa thẻ mời sau khi từ chối, màn hình chung `/work/quests/duo/:duoId` đối chiếu ảnh minh chứng theo `dayKey`.
  - **Memories Cinema 4+4:** Tổng hợp 4 khung lớn + 4 khung nhỏ (tự ẩn khi trống), xuất PNG chia sẻ trực tiếp lên Social Feed hoặc Group Chat.

---

## 3. Backend Contract & Phương án Lưu trữ Production

### 3.1. Bảng REST API & Socket.IO Contract (dành cho team BE sau khi merge `develop → main`)

| Kênh | Endpoint / Event | Vai trò |
| :--- | :--- | :--- |
| **Media** | `POST /api/v1/media/upload`, `GET /api/v1/media` | Upload multipart tách `category`, truy vấn thư viện ảnh theo loại. |
| **Social & Proof** | `POST /api/v1/proofs/:id/share`, `POST /api/v1/posts/:id/forward`, `POST /api/v1/posts/:id/report` | Chia sẻ proof lên Feed, forward bài viết vào Chat, báo cáo gian lận. |
| **Messaging** | `GET/POST/DELETE /api/v1/conversations/*` | Quản lý hội thoại 1-1/Nhóm, gửi/đọc tin nhắn, rời hoặc xóa nhóm. |
| **Duo & Challenge Proofs** | `GET/POST /api/v1/duos/:id/proofs`, `GET/POST /api/v1/challenges/:id/proofs` | Lưu & đối chiếu ảnh minh chứng theo `dayKey`. |
| **Gamification** | `POST /api/v1/gamification/bonus`, `POST /api/v1/gamification/daily-defaults/ensure` | Nhận thưởng Bonus (tối đa 2/ngày) & seed 5 Daily Task + 2 Daily Habit mặc định. |
| **Socket.IO** (`JWT_ACCESS_SECRET`, `payload.sub`) | `message:send`, `message:new`, `typing:updated`, `read_receipt:updated`, `conversation:new`, `conversation:deleted`, `notification:new`, `gamification:updated`, `social:post_updated`, `duo:updated` | Đồng bộ realtime Chat, thông báo, XP/Coin/Streak, Social Feed và trạng thái Duo. |

### 3.2. Việc Backend cần làm khi chuyển sang Production (User thật)
1. **Apply 3 migration additive** (`20261129141544_add_messaging_realtime`, `20261129145212_add_duo_challenge_proof_storage`, `20261130095500_add_duo_meta_and_streak_lock`) lên PostgreSQL Production — giữ nguyên 3 migration gốc của `develop`.
2. **Lưu trữ ảnh Cloud CDN:** Cấu hình `CLOUDINARY_URL` (hoặc thay `mediaStorageAdapter` sang R2/S3) thay thế volume local `/app/uploads`.
3. **Biến môi trường & Guard Production:** Cấu hình `DATABASE_URL`, `JWT_ACCESS_SECRET`, `CORS_ORIGINS`, `AI_API_KEY` (kèm rate-limit), và thống nhất các guard nghiệp vụ (`400 PROOF_REQUIRED`, `409 ALREADY_COMPLETED_TODAY`, `400 SCHEDULE_LOCKED_UNTIL_COMPLETE`, `409 QUEST_ALREADY_EXISTS`).

---

## 4. Hướng dẫn Chạy (2 bước gọn)

1. **Bước 1 — Bật Docker (tự khởi chạy `postgres :5432`, `ai-pipeline :8001`, `backend :3000`):**
   ```bash
   docker compose up -d --build
   ```
2. **Bước 2 — Bật giao diện Frontend (mở `http://localhost:5173`):**
   ```bash
   cd front-end && npm run dev
   ```

*(Kiểm chứng nhanh tầng AI Pipeline: `cd ai-pipeline && npm test` — **50/50 PASS**.)*
