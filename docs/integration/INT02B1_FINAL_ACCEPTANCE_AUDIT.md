# LIFEQUEST — INT-02B.1 FINAL ACCEPTANCE AUDIT

**Ngày thực hiện:** 2026-11-27  
**Workspace tích hợp:** `D:\Development\LifeQuest_Integration`  
**Nhánh tích hợp:** `integration/full-stack-sync` (`HEAD = c350227`, `MERGE_HEAD = c85d8a4`, **UNCOMMITTED / LOCAL-ONLY**)  
**Kho gốc được bảo vệ:** `D:\Development\LifeQuest_Repo` (`fix/FE @ 4fd0b58`, **READ-ONLY — không chỉnh sửa**)  
**Kết luận tổng thể:** **PASS WITH CONDITIONS** *(đồng bộ XP/Coin/Level live & các hạng mục nghiệm thu INT-02B đều đạt; còn 1 điều kiện hợp đồng nghiệp vụ chưa được phê duyệt: `POST /api/v1/quests` mặc định `xpReward = 0, coinReward = 0` và `POST /api/v1/ai-plans/:planId/accept` lỗi 500 thiếu `startDate` — chưa tự ý bịa định mức thưởng)*.

---

## 1. Xác minh An toàn Git & Kho gốc (`c350227` vs `4fd0b58`)

| Hạng mục | Trạng thái xác minh |
| --- | --- |
| Integration worktree (`D:\Development\LifeQuest_Integration`) | `integration/full-stack-sync`, `HEAD = c350227`, `MERGE_HEAD = c85d8a4`, trạng thái merge chưa commit được giữ nguyên |
| Thao tác cấm (`commit`, `push`, `PR`, `merge`, `reset`, `rebase`, `stash`, `abort`) | **0 thao tác** — tuân thủ 100% LOCAL-ONLY |
| Kho gốc (`D:\Development\LifeQuest_Repo`) | `fix/FE @ 4fd0b58` — **chỉ đọc**, không chỉnh sửa, không sync/merge/cherry-pick tự động |

### Giải trình sai lệch baseline kho gốc (`c350227 -> 4fd0b58`)
- Khi tạo worktree tích hợp ở INT-01A, nhánh `fix/FE` đang ở `c350227` (*`style(frontend): harmonize landing page with Warm Companion UI design system`*).
- Sau đó, trong `D:\Development\LifeQuest_Repo`, đã có thêm 1 commit mới là **`4fd0b58`** (*`feat(frontend): implement FE-12B landing page, editable mock profile, header avatar sync, and quick-create schedule UX`*, thay đổi 50 file, `+7613 / -1632` dòng, bổ sung ảnh landing `.webp`, profile mock, header avatar sync) và các thay đổi chưa commit của `FE-13A` (Profile/Album/Journal).
- Theo nguyên tắc cô lập, `4fd0b58` **chưa** được kéo vào `integration/full-stack-sync` để tránh xung đột với tầng tích hợp Backend live.

---

## 2. Xác minh Hồi quy Backend `questMilestoneAndAuth.test.mjs`

- **Nguyên nhân thoát mã lỗi 1 ở lần chạy trước:** `questMilestoneAndAuth.test.mjs` dùng 2 email cố định (`int01a1b.a@example.com`, `int01a1b.b@example.com`) đã tồn tại trong DB bền vững `lifequest` từ INT-01A.2 (dẫn đến `POST /auth/register` trả `409` thay vì `201`) và ký token hết hạn bằng `JWT_ACCESS_SECRET` mặc định test khác với secret của container.
- **Chạy lại trung thực trên DB cô lập (`lifequest_test_qma`, chạy container tạm cổng `127.0.0.1:3005`, xóa sạch DB tạm & container ngay sau khi chạy, không ảnh hưởng DB demo `lifequest`):**
  - `1. Healthcheck & CORS availability` — **PASS**
  - `2. Auth integration regression` — **PASS**
  - `3. Quest-Milestone positive flow` — **PASS**
  - `4. Quest-Milestone negative & ownership enforcement cases` — **PASS**
  - **Kết quả:** **4/4 PASS (`QMA_EXIT_CODE=0`)** — xác nhận không có hồi quy Backend.

---

## 3. Kiểm tra & Sửa Ngữ nghĩa Nhiệm vụ Lặp lại (Recurring Task Semantics)

- **Phát hiện trước khi sửa:**
  - `mergeCompletedFromExecutions` trong `front-end/src/features/work/taskUtils.ts` lấy mọi `QuestExecution` có `status === 'COMPLETED'` mà không phân biệt nhiệm vụ lặp lại (`RECURRING`) hay ngày hoàn thành -> nhiệm vụ lặp lại hoàn thành hôm qua bị đánh dấu `completedAt` vĩnh viễn cho hôm nay và tương lai.
  - `TaskDetailPage.tsx` cũng tìm `executions.find(ex => ex.status === 'COMPLETED')` không lọc theo ngày hiện tại -> khóa nút `Bắt đầu` của nhiệm vụ lặp lại sang ngày hôm sau.
- **Đã sửa:**
  - `front-end/src/features/work/taskUtils.ts`: mở rộng `mergeCompletedFromExecutions(quests, executions, { recurringQuestIds, nowMs })` — với Quest nằm trong `recurringQuestIds`, chỉ ghép `completedAt` khi `completedAt` thuộc **cùng ngày cục bộ (same local day)**; nhiệm vụ 1 lần (`ONE_TIME`) giữ nguyên hành vi.
  - `front-end/src/features/work/WorkPage.tsx`: truyền `recurringQuestIds` từ `todayQuery.data?.data?.schedules`.
  - `front-end/src/features/work/TaskDetailPage.tsx`: nếu Quest có schedule `RECURRING` đang hoạt động, chỉ coi `COMPLETED` của hôm nay là `completedExecution`.
  - Bổ sung unit test `front-end/src/features/work/taskUtils.test.ts` (3/3 PASS: hôm qua / hôm nay / ngày mai / nhiệm vụ 1 lần).

---

## 4. Kiểm tra Tính đầy đủ của Backup `INT02B_LOCAL_CHECKPOINT`

- Thư mục: `D:\Development\LifeQuest_Backups\INT02B_LOCAL_CHECKPOINT\` (giữ nguyên, không ghi đè).
- **Xác minh SHA-256:** **19/19 tệp khớp 100% (0 lỗi)**; tổng số tệp trong thư mục là **21 tệp** (19 tệp payload liệt kê trong `MANIFEST.txt` & `SHA256SUMS.txt` + chính 2 tệp `MANIFEST.txt` và `SHA256SUMS.txt`).
- **Giải thích chênh lệch số lượng checksum (`19` so với `31` ở `INT01B1_LOCAL_CHECKPOINT`):**
  - `INT01B1_LOCAL_CHECKPOINT` lưu rời từng file báo cáo/script/template từ giai đoạn INT-01A/B (31 mục).
  - `INT02B_LOCAL_CHECKPOINT` đóng gói toàn bộ diff staged/unstaged vào `diffs/staged.patch` + `diffs/unstaged.patch`, kèm 5 báo cáo INT-02A.1/INT-02B, 5 template Docker/env, 4 tệp untracked Frontend mới (`executionsApi.ts`, `playwright.live.config.ts`, 2 live spec), `git_metadata.txt`, `git_status.txt`, và `RESTORE.md` (tổng 19 mục có checksum).

---

## 5. Tổng hợp Cổng Chất lượng Hồi quy (Backend & Frontend)

| Cổng kiểm tra | Phạm vi | Kết quả |
| --- | --- | --- |
| Backend ESLint | `npm run lint` (`--max-warnings 0`) | **PASS (0 errors, 0 warnings)** |
| Backend Docker Build & Health | `lifequest-int01a2-backend` + `GET /api/v1/health` | **PASS (`200 ok`, DB connected)** |
| Prisma Schema & Migrations | `prisma validate`, `migrate status` (`11/11`), `migrate diff --exit-code` | **PASS (0 drift)** |
| Auth & Quest–Milestone Regression | `questMilestoneAndAuth.test.mjs` (DB cô lập) | **4/4 PASS** |
| Notifications & Jobs Regression | `notificationsAndJobs.test.mjs` | **3/3 PASS** |
| Reward, Ledger & Concurrency Test | `rewardsAndExecutions.test.mjs` (atomic increment, ledger, 409 dup, 3x race, proof guard, isolation) | **1/1 PASS (đủ 5 nhóm kịch bản)** |
| Frontend Typecheck & ESLint | `npm run typecheck`, `npm run lint` | **PASS (0 errors, 0 warnings)** |
| Frontend Build & Fox V2 Gate I | `npm run build` + `sync-mascot-assets.mjs` | **PASS (`32/32` SHA-256 verified)** |
| Frontend Vitest | `npx vitest run` | **23/23 files, 111/111 tests PASS** |
| Frontend Mocked Playwright | `npx playwright test` | **33/33 PASS** |
| Frontend Live Playwright (No Mock) | `playwright.live.config.ts` (`auth-profile-settings` + `productivity` + `xp-coin-sync`) | **8/8 independent live tests PASS** |
