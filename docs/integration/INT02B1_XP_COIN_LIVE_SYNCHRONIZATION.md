# LIFEQUEST — INT-02B.1 XP & COIN LIVE SYNCHRONIZATION REPORT

**Ngày thực hiện:** 2026-11-27  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`, LOCAL-ONLY)  
**Backend Live:** Docker Compose `lifequest-int01a2` (`http://127.0.0.1:3000/api/v1`) + PostgreSQL 18 (`lifequest`)

---

## 1. Chẩn đoán Nguyên nhân gốc rễ (Root Cause Analysis)

Truy vết đầy đủ chuỗi: `Task completion UI -> QuestExecution API -> completeExecutionAtomically -> awardRewards -> PostgreSQL -> Gamification API -> Frontend Player Stats`:

### Nguyên nhân chính — Loại B (Thiếu cấu hình thưởng cho Quest do người dùng tạo)
- `backend/prisma/schema.prisma`: `Quest.xpReward Int @default(0)`, `Quest.coinReward Int @default(0)`.
- `backend/src/modules/quests/questsValidation.js`, `questsRepository.js` (`QUEST_CREATE_SCHEMA`, `QUEST_UPDATE_SCHEMA`, đều có `.unknown(false)`) và `questsService.js` **không nhận, không gán mặc định `xpReward` hay `coinReward`**.
- Kiểm tra trực tiếp PostgreSQL trước khi test INT-02B.1: **22/22 Quest** trong DB có `xpReward = 0, coinReward = 0`; **8 `QuestExecution` đã hoàn thành** đều nhận `0 XP` và `0 Coin` vì `executionsService.js:182` chỉ gọi `awardRewards` khi `xpReward > 0 || coinReward > 0`.
- Ngoài ra, `POST /api/v1/ai-plans/:planId/accept` (nguồn duy nhất trong mã nguồn có cấu hình sẵn `xpReward: 50/30/100/150`, `coinReward: 20/10/50/80`) hiện trả `500 INTERNAL_SERVER_ERROR` do `prisma.goal.create()` thiếu trường bắt buộc `startDate`.
- **Tuân thủ nguyên tắc:** Không tự ý bịa số XP/Coin mặc định cho `POST /api/v1/quests` khi chưa có phê duyệt nghiệp vụ từ Project Owner.

### Nguyên nhân phụ — Loại A (Thiếu ghi sổ kiểm toán `XpTransaction` / `CoinTransaction`)
- `backend/src/modules/executions/executionsRepository.js` (`awardRewards`) trước đây chỉ `upsert` bảng `UserGamification` (`totalXp`, `level`, `coinBalance`), **không ghi dòng `XpTransaction` và `CoinTransaction`**.
- **Đã sửa an toàn (không bịa số thưởng):** Truyền `executionId` từ `executionsService.js` vào `executionsRepository.awardRewards` và ghi nguyên tử `XpTransaction` (`sourceType: 'QUEST_EXECUTION'`, `idempotencyKey: 'quest_execution_xp:' + executionId`) + `CoinTransaction` (`transactionType: 'EARNED'`, `sourceType: 'QUEST_EXECUTION'`, `idempotencyKey: 'quest_execution_coin:' + executionId`) trong cùng `prisma.$transaction`.

### Nguyên nhân phụ — Loại D & E (Frontend chưa đọc `/api/v1/gamification/me`, lệch công thức Level, thiếu phản hồi thưởng)
- Trước đây Frontend chưa gọi `GET /api/v1/gamification/me`, chỉ đọc gián tiếp qua `GET /api/v1/today`.
- `HeroSection.tsx` từng dùng công thức `totalXp % 500` trong khi Backend (`gamificationService.js` & `executionsRepository.js`) tính **100 XP / cấp độ**.
- `TaskDetailPage.tsx` bỏ qua `rewardsEarned` trả về từ `POST /api/v1/executions/:id/complete` và chưa invalidate `['gamification', 'me']`.

---

## 2. Các Thay đổi Đã Thực hiện

### Backend
- `backend/src/modules/executions/executionsRepository.js` & `executionsService.js`: ghi nhận nguyên tử `XpTransaction` và `CoinTransaction` với `idempotencyKey` duy nhất theo `executionId` trong cùng transaction với `completeExecutionAtomically` và `userGamification.upsert`.
- `backend/tests/integration/rewardsAndExecutions.test.mjs`: kiểm thử tích hợp xác minh cấp thưởng, tăng cấp (`Level 1 -> Level 2`), sổ giao dịch, chống trùng lặp `409`, 3 request hoàn thành đồng thời (chỉ 1 thành công, 2 trả `409`), chặn `PROOF_REQUIRED`, chặn `EXECUTION_NOT_STARTED`, và cô lập User A / User B.

### Frontend
- `front-end/src/services/api/gamificationApi.ts`: thêm client `GET /api/v1/gamification/me`.
- `front-end/src/hooks/useDashboardData.ts`: thêm `useGamificationMeQuery()` với query key cô lập theo tài khoản `['gamification', 'me', userKey]`.
- `front-end/src/hooks/useWorkData.ts`: `useExecutionMutations` invalidate thêm `['gamification', 'me']` và phát sự kiện `TASK_COMPLETED` khi hoàn thành thành công.
- `front-end/src/components/shell/PlayerStatsRail.tsx`, `AppShell.tsx`, `ProfileBoundaryPage.tsx`, `WardrobePage.tsx`, `HeroSection.tsx`, `DashboardPage.tsx`: đồng bộ trực tiếp từ `useGamificationMeQuery()` (cập nhật ngay lập tức không cần F5; sửa thanh tiến độ `HeroSection` theo đúng chuẩn Backend 100 XP/cấp độ; không tạo số liệu giả khi chưa đăng nhập).
- `front-end/src/features/work/TaskDetailPage.tsx`: hiển thị phản hồi thưởng xác thực (`data-testid="detail-reward-feedback"`) theo đúng `rewardsEarned` từ Backend; nếu `xp === 0 && coin === 0` hiển thị thông báo trung thực rằng nhiệm vụ chưa được cấu hình mức thưởng; không hiển thị thưởng khi lỗi hoặc hoàn thành trùng lặp.

---

## 3. Kết quả Kiểm thử Live Browser Playwright (Không Mock API)

Chạy bằng `playwright.live.config.ts` đối chiếu trực tiếp Docker Backend (`127.0.0.1:3000`) & PostgreSQL:

- **Tổng cộng toàn bộ bộ Live E2E:** **8/8 independent tests PASS**:
  - `auth-profile-settings.live.spec.ts`: **1/1 PASS**
  - `productivity.live.spec.ts`: **5/5 PASS**
  - `xp-coin-sync.live.spec.ts`: **2/2 PASS**, bao phủ đủ 4 kịch bản bắt buộc:
    - **Scenario A (Reward Sync không cần F5 + Reload + Logout/Login):** `0 XP / 0 Coin / L1` -> hoàn thành Quest có `50 XP / 20 Coin` -> `PlayerStatsRail` cập nhật tức thì `20` Xu & `50 XP`, banner hiện `+50 XP và +20 Xu thưởng`, `/profile` hiển thị `50 Tổng điểm KN`, `20 Xu thưởng hiện có`, `Cấp 1`, giữ nguyên sau reload và sau đăng xuất/đăng nhập lại.
    - **Scenario B (Duplicate Completion Protection):** nút `Đã hoàn thành` bị vô hiệu hóa + gọi trực tiếp `POST /complete` lần 2 trả `409`, số dư không tăng gấp đôi.
    - **Scenario C (Account Isolation):** đăng xuất User A (`50 XP / 20 Coin`), đăng nhập User B -> `0 XP / 0 Coin / L1`, không rò rỉ dữ liệu giữa tài khoản.
    - **Scenario D (Failure Handling):** Quest `proofRequirement = REQUIRED` không có minh chứng -> hiện lỗi `role="alert"`, không hiện banner thưởng, số dư giữ nguyên `0 XP / 0 Coin`.

### Bằng chứng Ảnh chụp Trước / Sau (Verified Live Screenshots)
- Trước hoàn thành (`0` Xu, `L1`, `0 XP`): `docs/integration/screenshots/int02b1/01-before-completion.png`
- Ngay sau hoàn thành (không F5 — `20` Xu, `+50 XP và +20 Xu thưởng`, `Đã hoàn thành`): `docs/integration/screenshots/int02b1/02-after-completion.png`
- Trang cá nhân `/profile` (`50 Tổng điểm KN`, `20 Xu thưởng hiện có`, `Cấp 1`): `docs/integration/screenshots/int02b1/03-profile-after-completion.png`

### Xác minh Bản ghi PostgreSQL Thực tế
- `XpTransaction`: `QUEST_EXECUTION` = **6 dòng (tổng 310 XP)**; `CHALLENGE` = **2 dòng (tổng 200 XP)**.
- `CoinTransaction`: `QUEST_EXECUTION (EARNED)` = **6 dòng (tổng 125 Coin)**; `CHALLENGE (EARNED)` = **2 dòng (tổng 80 Coin)**.

---

## 4. Hợp đồng Nghiệp vụ Cần Project Owner Phê duyệt (Missing Business Contract)

Để mọi nhiệm vụ do người dùng tự tạo qua UI (`POST /api/v1/quests`) đều tự động nhận XP/Coin khi hoàn thành mà **không cần chỉnh tay DB**, đề xuất Project Owner chọn 1 trong các phương án sau trước khi áp dụng:

1. **Phương án 1 (Khuyến nghị — Server-side Reward Policy):** Backend tự tính `xpReward` và `coinReward` trong `questsService.createQuest` theo quy tắc cố định của server (ví dụ theo `priority` hoặc `type`, client không thể tự sửa số thưởng để chống gian lận).
2. **Phương án 2 (Sửa `aiPlansService.acceptAiPlan` + áp dụng mặc định thống nhất):** Bổ sung `startDate` & `status: 'ACTIVE'` cho `aiPlansService.acceptAiPlan` (đang dùng định mức 30–150 XP / 10–80 Coin) đồng thời áp dụng bảng định mức chuẩn cho `POST /api/v1/quests`.
3. **Phương án 3:** Giữ nguyên `xpReward = 0, coinReward = 0` cho nhiệm vụ tự tạo và chỉ thưởng qua Quest hệ thống / AI Plan / Challenge.

---

## 5. Bàn giao Môi trường Demo (Demo Handoff)

- **Frontend Demo URL:** `http://localhost:5173` (đang chạy trực tiếp từ `D:\Development\LifeQuest_Integration\front-end`)
- **Backend API & Healthcheck:** `http://127.0.0.1:3000/api/v1/health` (Docker Compose `lifequest-int01a2` — `backend` & `postgres` đều `healthy`, giữ nguyên dữ liệu & named volume).
- **Lưu ý khi demo thủ công:** Nếu tạo mới Task từ UI trước khi chốt Phương án thưởng ở Mục 4, Task mới sẽ có `xpReward = 0, coinReward = 0` và UI sẽ thông báo trung thực *(chưa cấu hình mức thưởng trên máy chủ)*. Ngay khi Project Owner chốt mức thưởng mặc định ở Mục 4, toàn bộ luồng cập nhật XP/Coin tức thì (đã chứng minh hoạt động 100% qua Live Playwright & ảnh chụp) sẽ tự động áp dụng cho mọi Task mới.
