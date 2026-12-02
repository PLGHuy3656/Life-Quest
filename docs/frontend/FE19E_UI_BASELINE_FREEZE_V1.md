# LIFEQUEST — FE-19E: UI Baseline v1.0 Freeze Specification

**Release Tag / Baseline:** `UI Baseline v1.0`  
**Freeze Date:** 2026-11-29  
**Source Branch:** `fix/FE` (base `ed0ce02` + FE-19E Freeze Commit)  
**Target Integration Branch:** `develop` (local merge `--no-ff`, no remote push)  
**Upstream Reference:** `origin/develop` @ `31677ba`  
**Backend Reference Workspace (READ-ONLY):** `D:\Development\LifeQuest_Integration`  
**Governance Status:** **`UI_FROZEN`** (distinct from **`BACKEND_INTEGRATED`**)

---

## 1. Status Distinction: `UI_FROZEN` vs `BACKEND_INTEGRATED`

| Classification | Meaning | Current State in UI Baseline v1.0 |
| --- | --- | --- |
| **`UI_FROZEN`** | All screens, responsive layouts (`375px`–`1440px`), Warm Companion design tokens, component hierarchy, client-side state machines, Fox V2 Gate I integration, and UX copy are finalized and locked against unapproved scope expansion. | **YES — FROZEN** (0 P0 blockers, 0 P1 blockers after FE-19D). |
| **`BACKEND_INTEGRATED`** | Full production persistence, server-authoritative streak/duel/social APIs, real-time WebSocket delivery, and server-side RBAC enforcement. | **PARTIAL** — Core Auth, Tasks, Quests, Calendar/Today, and Profile read/write integrate with `/api/v1/*` when configured; Social Collaboration, Habit Duel 1v1, Social/Personal Streak, Shared Quest Project, Messenger, Notifications, Friends, Album, and Shop operate with honest `DEMO` / `PREVIEW` / `PROTOTYPE • PENDING API` boundaries until Backend integration (`B-01..B-06`). |

---

## 2. Frozen Scope (Included in UI Baseline v1.0)

1. **Landing & Authentication:** Warm Companion Landing Page (`/welcome`, `/index`), Login, Register, Forgot Password, Reset Password, Loading & ProtectedRoute workspace guard.
2. **Dashboard (`/`) & Responsive Application Shell:** Unified Warm Companion design tokens (`tokens.css`), desktop/tablet/mobile navigation (`AppShell`), synced tablet/mobile nav order, `44×44` notification touch target, safe-area insets, friendly `ErrorBanner`, responsive `FloatingChatHost` (`>= 1024px`) and scoped `ChibiFoxWidget`.
3. **Tasks, Habits & Quests (`/work/*`):**
   - Tasks Hub & Task Detail (with auto-DONE evidence upload + 1-tap share to keep streak).
   - Focus Mode (`/work/tasks/:taskId/focus`).
   - Habits Hub (`/work/habits`) with honest `PROTOTYPE • PENDING API` banner and Habit Duel 1v1 entry.
   - Quests Hub & Quest Detail (`/work/quests/:questId`) with unified `Chặng` terminology (zero legacy `"Epic"` strings) and strict `questId`-bound project context.
4. **Task/Quest Collaboration & Shared Quest Project:**
   - 3-tab `TaskShareCollabSheet` (`Chia sẻ / Gửi` Facebook-style sheet, `Mời đồng hành`, `Giữ chuỗi`).
   - Strict `actorUserId`-based ownership & authorization (sender sees pending status + `Hủy lời mời`, only eligible invitees see `Chấp nhận` / `Từ chối`).
   - Exact conversation target resolution (`ensureDirectConversation` for 1:1, explicit Group selection for Group).
   - `SharedQuestProjectPanel` with local RBAC & member revocation preview.
5. **Personal, Duo & Group Streak:**
   - Personal Streak (`PersonalStreakCard`, `personalStreakStore.ts`) with combined due-today Task + Habit policy and post-cutoff `lockedDayKeys` anti-manipulation.
   - Social Streak (TASK-only, Duo `2/2`, Group `ceil(N/2)`, forwarded/out-of-policy rejection, `LOCAL_DEMO_SIMULATED` honesty badge).
6. **Habit Duel 1v1 (Sole Competitive Challenge in MVP):**
   - `HABIT_DUEL` 1v1 (`7 | 14 | 30` days), 8-state lifecycle, `longestConsecutiveDays` scoring, genuine `DRAW`, no Coin wagering.
   - Legacy `/challenges` and `/challenges/*` routes safely redirect to `/work/habits`; deprecated generic Challenge Duo/Group cards removed from primary UX.
7. **Calendar, Profile, Friends, Album, Messenger, Notifications, Shop, Wallet, Wardrobe & Settings:**
   - Adventure Profile (`/profile`, `/profile/:userId`), Friends Hub (`/friends/*`), Adventure Journal Album (`/album/*`).
   - Messenger (`/messages/*`) & Notifications (`/notifications`) synchronized in-memory with Task Collaboration (`TASK_HABIT`) and Habit Duel (`CHALLENGE`) cards.
   - Experience Shop (`/shop/*`), Coin Wallet, Top-Up Checkout, and Wardrobe (`/wardrobe/*`).
   - Settings (`/settings`) and Fox V2 Gate I 3D Companion + full-screen dark cinematic `FoxEventOverlay` (max 1 WebGL context).

---

## 3. Explicitly Out of Scope (Frozen Out of v1.0)

- New games or minigames.
- New Fox V2 3D poses, rigs, textures, or Gate I asset modifications (32/32 Gate I assets remain untouched).
- New cosmetic categories beyond frozen Shop/Wardrobe baseline.
- Group Challenge competition or Quest Race.
- Coin wagering or real-money payment gateway integration.
- Unapproved feature expansion or visual redesign.

---

## 4. Known Demo & Integration Boundaries

- **Auth / Tasks / Quests / Today:** Live API client wired (`front-end/src/services/api/*`), gracefully falls back to preview/error states when Backend is offline.
- **Social Collaboration / Habit Duel / Streaks / Messenger / Notifications / Friends / Album / Shop:** Local Zustand stores (`socialCollaborationStore`, `personalStreakStore`, `messengerStore`, `notificationsStore`, `mockProfileStore`, `challengesStore`, `foxEventOverlayStore`) clearly labeled with `DEMO`, `PREVIEW`, or `PROTOTYPE • PENDING API`.
- **Backend dependencies `B-01..B-06`** are documented in [FE18L_REMAINING_BACKEND_DEPENDENCIES.md](file:///D:/Development/LifeQuest_Repo/docs/frontend/FE18L_REMAINING_BACKEND_DEPENDENCIES.md) and handed off in [FE19E_INTEGRATION_HANDOFF.md](file:///D:/Development/LifeQuest_Repo/docs/frontend/FE19E_INTEGRATION_HANDOFF.md).

---

## 5. Open P2 Polish Backlog (Non-Blocking, Post-Freeze)

Deferred from FE-19A/FE-19C (`F-05..F-12`, `P2-01..P2-09`):
- Minor visual polish & animation micro-tuning on secondary empty states.
- Additional keyboard shortcut hints and accessibility aria-live announcements on transient toasts.
- Extended album layout density options and shop filter refinements.
- Full end-to-end Playwright coverage against live Backend once `B-01..B-06` are wired.

---

## 6. Approved Quality & Governance References

- [FE19A_GLOBAL_UI_UX_AUDIT.md](file:///D:/Development/LifeQuest_Repo/docs/frontend/FE19A_GLOBAL_UI_UX_AUDIT.md)
- [FE19B_FINAL_POLISH_REPORT.md](file:///D:/Development/LifeQuest_Repo/docs/frontend/FE19B_FINAL_POLISH_REPORT.md)
- [FE19C_UI_FREEZE_DECISION.md](file:///D:/Development/LifeQuest_Repo/docs/frontend/FE19C_UI_FREEZE_DECISION.md)
- [FE19D_FINAL_P1_FIX_REPORT.md](file:///D:/Development/LifeQuest_Repo/docs/frontend/FE19D_FINAL_P1_FIX_REPORT.md)
- [FE19D_UI_FREEZE_READINESS.md](file:///D:/Development/LifeQuest_Repo/docs/frontend/FE19D_UI_FREEZE_READINESS.md)
