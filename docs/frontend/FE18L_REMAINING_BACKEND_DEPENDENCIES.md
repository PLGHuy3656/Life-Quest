# FE-18L — Remaining Backend Dependencies

**Scope:** Read-only contract gap summary between the finalized FE-18 Frontend (`D:\Development\LifeQuest_Repo`) and the existing Backend (`D:\Development\LifeQuest_Integration\backend`).  
**Status:** Backend untouched during FE-18 (deferred to Backend integration phase).

---

## P0 Backend Dependencies (Required Before Removing `DEMO` / `PROTOTYPE` Badges)

| # | Area | Missing Backend Capability | Frontend Current Handling |
| --- | --- | --- | --- |
| **B-01** | **Standalone Habit & Check-In API** | No `Habit` / `HabitCheckIn` Prisma model or REST endpoints (existing recurring habits map to `Quest` + `QuestSchedule[RECURRING]`). | `HabitsPage.tsx` displays honest `PROTOTYPE • PENDING API` banner and disables check-in buttons. |
| **B-02** | **Habit Duel 1v1 Server Authority** | `challengesService.js` lacks `HABIT_DUEL`-only 2-participant `7/14/30`-day validation, `FRIEND`-only / `BLOCKED` enforcement, illegal transition guards, `longestConsecutiveDays` computation, and genuine `DRAW` (`challengeJobs.js` currently breaks ties by `joinedAt ASC`). | `socialCollaborationStore.ts` enforces all 8 states, consecutive scoring, and `DRAW` locally with `DEMO` badges. |
| **B-03** | **Authoritative Social Streak Verification (TASK-only)** | No `SharedCompletedActivityEvent` endpoint verifying `Task.status === 'COMPLETED'`, sender ownership, valid business-day timestamp (`Asia/Ho_Chi_Minh`), Duo `2/2`, and Group `ceil(N/2)` thresholds. | `socialCollaborationStore.ts` labels all local shares `LOCAL_DEMO_SIMULATED` (`"Mô phỏng cục bộ · Chưa xác minh máy chủ"`). |
| **B-04** | **Authoritative Personal Streak Evaluation** | `/api/v1/today` returns basic streak counts but does not yet evaluate combined due-today Tasks + scheduled-today Habits with neutral-day policy and post-cutoff anti-manipulation locks. | `personalStreakStore.ts` operates strictly in `DEMO` scope and never mutates `/api/v1/today` or `mockProfileStore.stats.streakDays`. |

---

## P1 Backend Dependencies (Collaboration & Messaging Sync)

| # | Area | Missing Backend Capability | Frontend Current Handling |
| --- | --- | --- | --- |
| **B-05** | **Shared Quest Project API (`SHARED_PROJECT`)** | No multi-member Jira-like Quest Project endpoints (milestones, task assignees, role permissions, member revocation). | `SharedQuestProjectPanel.tsx` operates in `DEMO` mode with full local RBAC & revocation preview. |
| **B-06** | **Messenger & Notifications Real-Time Persistence** | Embedded `HABIT_DUEL_INVITE`, `DUEL_RESULT`, and `SHARED_COMPLETED_ACTIVITY` cards + deep-linked notifications are persisted in-memory only. | `messengerStore.ts` and `notificationsStore.ts` stay strictly synchronized in-memory across views. |
