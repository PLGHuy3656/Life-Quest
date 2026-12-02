# MERGE-03B — Báo Cáo Cutover Primary Có Kiểm Soát

## 1. Cấu Hình Triển Khai Primary (`D:\Development\LifeQuest_Integration`)
- **Backend Image mới:** `lifequest-primary-backend:merge03b` (build từ `D:\Development\LifeQuest_Worktrees\Merge03B\backend`).
- **Frontend Build mới:** `front-end/dist` (build với `VITE_DATA_MODE=live`, `VITE_API_BASE_URL=/api/v1`, `VITE_MESSENGER_LIVE=true`, 32/32 Fox Gate I).
- **Biến môi trường runtime đã xác minh:** `NODE_ENV=production`, `BUILD_MODE=production`, `ALLOW_TEST_CLOCK=` (rỗng), `TEST_CLOCK_SECRET=` (rỗng), `MESSENGER_ENABLED=true`, `REALTIME_ENABLED=true`.
- **Apache NiFi:** Giữ trạng thái dừng (không bật).

## 2. Kết Quả Nâng Cấp Migration & Xác Minh Hậu Cutover
- **Migration trên `lifequest_uat01`:** Nâng cấp trực tiếp `18 -> 19` (`20261202100000_int01i_activity_sharing_social_streak_collab`), `prisma migrate diff --exit-code` = **`0` (`No difference detected.`)**.
- **Bảo toàn dữ liệu 100% (Trước == Sau):**
  - `User=34`, `Goal=4`, `Milestone=2`, `Quest=28`, `QuestExecution=23`, `QuestProof=17`, `Media=41`, `Friendship=10`, `SocialPost=15`, `SocialPostMedia=2`, `SavedPost=2`, `Conversation=2`, `ConversationMember=3`, `Message=5`, `MessageAttachment=1`, `_prisma_migrations=19`.
- **Media Checksums:** `41/41` tệp khớp SHA-256 (`OK`).
- **Healthchecks & Endpoints:**
  - Web: `http://127.0.0.1:45531` -> `HTTP 200`
  - API: `http://127.0.0.1:45532/api/v1/health` -> `HTTP 200` (`database: connected`)
  - pgAdmin: `http://127.0.0.1:45535/login` -> `HTTP 200`
  - Socket.IO: `http://127.0.0.1:45532/socket.io/?EIO=4&transport=polling` -> `HTTP 200`
  - Collaboration API: `/api/v1/collaboration/shareable` -> `HTTP 401` (đã mount và bảo vệ JWT)
