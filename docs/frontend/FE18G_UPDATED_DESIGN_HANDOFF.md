# LIFEQUEST — FE-18G: UPDATED DESIGN HANDOFF

**Date:** 2026-11-29  
**Supersedes:** `FE18F_CLAUDE_DESIGN_HANDOFF.md` (v1)  
**Product Rules Source:** `docs/frontend/FE18F_FINAL_PRODUCT_RULES.md`  
**Visual System:** LifeQuest Cozy Adventure (`#F5F3EE` canvas, `#FBF7EF` paper, `#FFFFFF` card, `#16324A` navy, `#F26B3A` coral, `#168C78` emerald teal, `#D99B1E` gold, `Plus Jakarta Sans`).  
**Responsive Matrix Required:** Desktop (`1440px`), Tablet (`834px`), Mobile (`390px`/`375px` with `>= 44px` touch targets & safe areas).  
**Navigation Constraint:** Zero new top-level navigation tabs.

---

## Required Design Components (S1 → S5)

### S1 — Task Share / Collaborate (`TaskDetailPage` & Task List)
- **Presentation:** Desktop Dialog (`520px`) / Mobile Bottom Sheet.
- **Two Distinct Modes (must look unmistakably different):**
  1. **Chia sẻ / Chuyển tiếp (Share / Forward):** Pick friend or conversation → sends a **Forwarded Activity Card** (`Chỉ xem / Lưu bản sao · Không tính chuỗi hay tiến độ chung`).
  2. **Mời đồng hành (Invite to Collaborate):** Pick 1 friend (Duo) or 2+ / Chat Group (Group) → sends a **Collaboration Invitation Card** (`Chấp nhận` / `Từ chối`). Privacy note: *"Ảnh bằng chứng riêng tư không tự động chia sẻ."*

### S2 — Jira-Like Shared Quest Project (`QuestDetailPage` `/work/quests/:questId`)
- **Replaces per-user cloning with ONE Shared Project Workspace:**
  - **Project Header:** Title, overall project progress bar (`12/18 công việc · 67%`), member avatar stack + role badges (`Chủ dự án`, `Điều phối`, `Thành viên`), `+ Mời thành viên`, `Chia sẻ tiến độ vào Chat`.
  - **Milestones & Assignable Task Board / List:** Grouped by Milestone (`Chặng 1`, `Chặng 2`…); each Task row shows:
    - Assignee avatar + quick-assign picker (Owner/Maintainer)
    - Status pill (`Cần làm` | `Đang làm` | `Chờ duyệt` | `Hoàn thành`)
    - Due date chip
    - Review/Approval action (`Gửi duyệt` for Assignee; `Duyệt` / `Yêu cầu chỉnh sửa` for Owner/Maintainer)
  - **Mobile Variant:** Stacked Milestone accordion + Bottom Sheet for Task status/assignee/review actions.

### S3 — Habit Duel & Duo/Group Streak (`HabitsPage` & Messenger)
- **Presentation:** Desktop Dialog (`540px`) / Mobile Bottom Sheet.
- **3 Clearly Separated Options:**
  1. **Thách đấu Habit 1v1 (Competitive Duel):** Pick 1 opponent + common start date + duration. Explicit badge: *"Chỉ tính từ ngày bắt đầu chung · Hỗ trợ kết quả Hòa (DRAW) · Không cược Xu."*
  2. **Chuỗi Duo 1:1 (`2/2`):** Both participants must share ≥ 1 **verified completed** Task, Habit, or Quest into the 1:1 chat daily.
  3. **Chuỗi Nhóm (`≥ 50%`):** Cooperative Group Streak (`ceil(N / 2)` distinct members share ≥ 1 verified completed activity daily — e.g. `3→2`, `4→2`, `5→3`). Explicitly NO default leaderboard.

### S4 — Messenger Activity, Invitation & Streak Cards (`ChatTimeline` & `ConversationDetailsPanel`)
- **4 Visually Distinct Chat Card Variants (Never Conflate):**
  1. **Forwarded Activity Card:** Neutral paper border, `Tham chiếu` tag, `Xem / Lưu bản sao` CTA (clearly does NOT count for streak).
  2. **Verified Completed Activity Card (Streak-Qualifying):** Emerald accent + `✓ Đã xác minh hoàn thành` badge + source chip (`Task` / `Habit` / `Quest`) + `Đã đóng góp chuỗi hôm nay` pill (zero private proof images leaked).
  3. **Collaboration / Habit Duel Invitation Card:** Coral/gold header, `Chấp nhận` (emerald) + `Từ chối` (secondary) + `Xem chi tiết →`.
  4. **Streak Status Card (`ConversationDetailsPanel` & compact chat pill):**
     - Duo: `🔥 Chuỗi Duo 12 ngày · Hôm nay: 1/2 người đã chia sẻ`
     - Group: `🔥 Chuỗi Nhóm 5 ngày · Hôm nay: 2/3 người (Cần ≥ 2/4 · 50%)` + `PROVISIONAL` note until Backend live.

### S5 — Fast Fox Event Overlay (`1.5–2s` Global Overlay in `AppShell`)
- **Layout:** Full-viewport warm translucent scrim (`rgba(22, 50, 74, 0.42)` + soft cream spotlight card), centered Fox V2 stage (reuses single WebGL context; static `FoxStage` under `prefers-reduced-motion`).
- **3 States:**
  1. **Invitation Accepted (`challenge_accept`, ~1.6s):** Fox nods proudly + short caption + `Bỏ qua`.
  2. **Streak Maintained (`streak_active` / `group_streak_active` / `streak_cheer`, ~1.8s):** Fox jumps with flame + `"Chuỗi ngày {N} đã sáng!"` + `Bỏ qua`.
  3. **Streak Lost (`streak_lost` / `group_streak_lost`, ~2.0s):** Lightning/soft smoke + warm supportive caption (`"Cùng thắp lại từ Ngày 1 nhé!"`) + `Bỏ qua`.
- **Interaction:** Prominent `Bỏ qua` button (`>= 44px`), subtle `1.5–2s` countdown bar, Escape/backdrop dismiss, non-blocking navigation.

---

## Unresolved Backend Dependencies (Must Be Documented on Mock/Demo Surfaces)

1. **`QuestProject` Backend Module (P1):** New Prisma tables & endpoints for shared project members, roles, task assignment, status transitions, and review/approval states (distinct from existing single-owner `Goal`/`Quest`).
2. **`SharedCompletedActivityEvent` Verification Endpoint (P0 for live streaks):** Server-side verification that `sourceActivityId` is genuinely `COMPLETED` by `ownerUserId` within `businessDayKey` — never trusting client `completed=true`.
3. **`GroupStreak` (`ceil(N/2)`) & `DuoStreak` (`2/2` via verified chat shares) Cron/API (P1):** Group timezone storage, distinct-member daily tracking, and `lastEvaluatedDate` column on `Duo`.
4. **Challenge Backend P0 Fixes:** `ChallengeProgressEvent` ingestion from `QuestExecution`, server-side membership & `BLOCKED` authorization in `challengesService.js`, illegal state transition guards, and genuine `DRAW` tie-handling in `challengeJobs.js`.
5. **Standalone `Habit` Check-in API & Messenger Persistence (P1):** Live `/work/habits` check-in endpoints + Messenger REST/Socket.IO persistence for cards.
