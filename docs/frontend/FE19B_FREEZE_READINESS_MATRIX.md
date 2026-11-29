# FE-19B — UI Baseline Freeze Readiness Matrix

**Checkpoint:** FE-19B — Baseline Freeze Readiness  
**Branch / HEAD:** `fix/FE` @ `ed0ce02` (LOCAL-ONLY, no Git write ops)  
**Overall Readiness:** **`READY_WITH_LIMITATIONS`**

---

## Screen & Surface Readiness Matrix

| Surface / Route | P0 Blockers | P1 Issues | Responsive (6 Viewports) | Freeze Status | Notes |
| --- | --- | --- | --- | --- | --- |
| **AppShell (Desktop, Tablet 834, Mobile 390/375)** | 0 | 0 (P1-01, P1-02, P1-03 fixed) | PASS (0 overflow, `44px` Bell & Logout) | **READY** | Tablet & mobile nav order identical; floating bubbles hidden `< 1024px`. |
| **Dashboard (`/`)** | 0 | 0 (P1-08 fixed) | PASS | **READY** | Clean Social-First layout; friendly error banner when Backend unreachable. |
| **Tasks & Task Detail (`/work/tasks`, `/work/tasks/:id`)** | 0 (P0-01 fixed) | 0 (P1-08 fixed) | PASS | **READY** | 3-mode `TaskShareCollabSheet` (`Chia sẻ`, `Mời đồng hành`, `Giữ chuỗi`) + auto-DONE on evidence photo submit. |
| **Habits & Habit Duel 1v1 (`/work/habits`)** | 0 | 0 | PASS | **READY_WITH_LIMITATIONS** | Pure `HABIT_DUEL` 1v1 (`7/14/30d`, `WIN/LOSE/DRAW`); check-in disabled pending Backend Habit API (`B-01`). |
| **Quests & Shared Quest Project (`/work/quests`, `/work/quests/:id`)** | 0 | 0 (P1-07 fixed) | PASS | **READY_WITH_LIMITATIONS** | Terminology standardized (`Hành trình`, `Chặng`); Shared Project API pending (`B-05`). |
| **Messenger (`/messages`)** | 0 (P0-02 fixed) | 0 (P1-05, P1-10 fixed) | PASS | **READY_WITH_LIMITATIONS** | Zero legacy Challenge/FE-06B cards; honest PENDING/MAINTAINED/LOST Fox dialogue; Messaging API pending (`B-06`). |
| **Friends (`/friends`, `/requests`, `/suggestions`)** | 0 | 0 (P1-05, P1-11 fixed) | PASS | **READY_WITH_LIMITATIONS** | No self-collision; mutual counts hidden in DEMO mode. |
| **Notifications (`/notifications`, Bell Dropdown)** | 0 | 0 (P1-06 fixed) | PASS | **READY** | `44×44` bell; Habit Duel copy & `/work/habits?duel=...` deep links. |
| **Profile (`/profile`, `/profile/:userId`)** | 0 | 0 (P1-04, P1-05 fixed) | PASS | **READY** | Single authoritative streak source; mock identity `'Quang Huy'` distinct from fixtures. |
| **Album, Shop, Wardrobe, Calendar, Settings, Auth** | 0 | 0 (P1-12 tokens synced) | PASS | **READY** | Unified `--lq-*` palette (`#F5F3EE`, `#FBF7EF`, `#16324A`, `#F26B3A`, `#168C78`). |
| **Fox V2 Full-Screen Overlay** | 0 | 0 (P1-10 fixed) | PASS | **READY** | Single WebGL context (`FoxCompanionRail` yields while overlay active), `StreakFlame` 3D ignition, reduced-motion static fallback, Escape/Skip/backdrop dismissal. |

---

## Remaining Limitations (Non-Blocking for UI Baseline Freeze)

1. **Backend API Dependencies (`B-01..B-06`):** Standalone Habit API, server-side Habit Duel `longestConsecutiveDays`/`DRAW`, server-verified TASK-only Social Streak, Personal Streak server cutoff, Shared Quest Project API, and Messenger persistence — all documented in [FE18L_REMAINING_BACKEND_DEPENDENCIES.md](./FE18L_REMAINING_BACKEND_DEPENDENCIES.md).
2. **Deferred Optional P2 Items:** P2-01..P2-09 (mobile calendar week-default, settings Fox rail hiding, auth CTA casing) and full screen-reader pass (`P1-13`) remain optional post-freeze enhancements.
