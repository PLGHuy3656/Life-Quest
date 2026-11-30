# Ghi chú Đồng bộ Full-Flow (`be_api_social`): Backend, Socket.IO, Media, AI Pipeline & Frontend trên nền `FE19E`

> **Nhánh:** `be_api_social` (tạo từ `feature/ai-and-smart-engagement`)  
> **Nền bảo toàn:** 100% khung `FE13–FE19E` (`album`, `shop`, `friends`, `notifications`, `collaboration`, `landing` mới) + 3 migration gốc (`20261126093728`, `20261128115514`, `20261128120741`) + `questExecutionsRoute` của `develop`.

---

## 1. Phạm vi & Kiến trúc trên nhánh `be_api_social`

| Tầng | Nội dung đã tích hợp & nối API thật | Ghi chú tương thích nhóm |
| :--- | :--- | :--- |
| **AI Pipeline (`ai-pipeline/`, `:8001`)** | Đầy đủ engines (`foxAssistantAgent`, `planGenerator`, `behaviorAnalyzer`, `proofVerificationService`, `friendMatcherEngine`, `memoriesCollageEngine`, `socialChallengeRescueEngine`, `socialProofReviewEngine`), Hybrid Gemini + offline fallback, `Dockerfile`, 10/10 test suites (50/50 PASS). | Độc lập hoàn toàn, tự chạy fallback khi `AI_API_KEY` rỗng. |
| **Backend + Prisma + Socket.IO (`backend/`, `:3000`)** | - Modules mới: `media` (tách `task/habit/quest/duo/challenge/social/chat`), `messages` (1-1/Nhóm, xóa/rời nhóm, sắp xếp `lastMessageAt`), `ai-social`, `realtime/socketServer.js` (`JWT_ACCESS_SECRET` + `payload.sub`), `jobs/*`, `gamification/{rewardFormula,dailyDefaultsSeed}.js`.<br>- 3 migration additive: `20261129141544_add_messaging_realtime`, `20261129145212_add_duo_challenge_proof_storage`, `20261130095500_add_duo_meta_and_streak_lock`.<br>- Guard & công thức thưởng: `400 PROOF_REQUIRED`, `409 ALREADY_COMPLETED_TODAY`, `400 SCHEDULE_LOCKED_UNTIL_COMPLETE`, `409 QUEST_ALREADY_EXISTS`, `409 DUO_ALREADY_EXISTS`, `SELF_INVITATION_ACTION`, thưởng `20 Coin / 25 XP`, Streak up to `+50%` (khóa `0%` khi đứt chuỗi), Bonus `50/50` max 2/ngày, Social Bonus Quest Hành trình `0.6%/0.06%` cap `15%`. | Giữ nguyên 3 migration gốc của `develop`, giữ đủ `UserProfile.avatarUrl`, `UserSettings.theme`, `UserSettings.emailNotifications`, `UserGamification.currentXp`, `Session.deviceId`, và `Router.use('/quests', questExecutionsRoute)`. |
| **Frontend (`front-end/`, `:5173`)** | - Port lên nền `FE19E` (giữ toàn bộ `album`, `shop`, `friends`, `notifications`, `collaboration`, `landing` mới).<br>- Nối live API + Socket.IO (`notification:new`, `gamification:updated`, `social:post_updated`, `duo:updated`, `conversation:new`, `conversation:deleted`) cho `DashboardPage`/`SocialFeedSection`, `MessagesPage`/`FloatingChatHost`/`ChallengePickerModal`, `WorkPage`/`TaskDetailPage`/`QuestsPage`/`QuestDetailPage`/`DuoChallengeDetailPage` (`/work/quests/duo/:duoId`), `CreateJourneyQuestModal`, `ProofCompletionModal`, `MemoriesCinemaCard` (4+4 xuất PNG), `features/ai/*`, `LoginPage` (Quick Login A/B/C không lưu JWT vào `localStorage`). | `messengerStore.ts` & `gamificationApi.ts` giữ tương thích ngược với `FE18L`/`FE19B`/`FE19D`/`shop`/`friends`. |
| **Docker 2 bước** | `docker-compose.yml` (`postgres` + `ai-pipeline` + `backend` với `depends_on` healthcheck & volume `lifequest_pgdata`, `lifequest_uploads`), `ai-pipeline/Dockerfile`, `backend/Dockerfile` (tự chạy `prisma migrate deploy`). | Chạy trọn bộ server bằng 1 lệnh. |

---

## 2. Hướng dẫn Chạy (2 bước) & Kiểm chứng

### Chạy hệ thống (2 bước)
1. **Khởi chạy toàn bộ Server (`postgres :5432`, `ai-pipeline :8001`, `backend :3000`):**
   ```bash
   docker compose up -d --build
   ```
2. **Khởi chạy Frontend (`http://localhost:5173`):**
   ```bash
   cd front-end && npm run dev
   ```

### Kiểm chứng tự động
- **Backend:** `cd backend && npm run lint && npm run build && node scripts/test-reward-formula.mjs`
- **AI Pipeline:** `cd ai-pipeline && npm run build && npm test`
- **Frontend:** `cd front-end && npm run build && npx vitest run src/features/auth/AuthFlow.test.tsx src/features/messages/MessagesPage.test.tsx src/features/friends/FriendsHubPage.test.tsx`
- **E2E (khi Docker đang bật):** `node backend/scripts/test-e2e-flow.mjs`
