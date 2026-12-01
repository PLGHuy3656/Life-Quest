# INT-01A — Remaining Gaps & Next Integration Slices

**Date:** 2026-11-29  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`)  
**Current State:** UI Baseline v1.0 (`origin/develop @ e1df29b`) synchronized with `INT-01A..INT-02E` live integration; Auth/Session slice live-verified.

---

## 1. Remaining Integration & Backend Gaps

| Priority | Gap / Blocker | Current State | Owner |
| --- | --- | --- | --- |
| **P0** | **`B-01` Standalone Habit & Check-In API** | `HabitsPage.tsx` integrates recurring `QuestSchedule` + `QuestExecution`, while standalone habits remain `PROTOTYPE • PENDING API`. | Backend + FE Integration |
| **P0** | **`B-02` Habit Duel 1v1 Server Authority** | `challengesService.js` lacks `HABIT_DUEL`-only 2-participant `7/14/30d`, `longestConsecutiveDays`, and genuine `DRAW`; `HabitDuelStreakSheet` uses `DEMO` store. | Backend + FE Integration |
| **P0** | **`B-03` Authoritative TASK-only Social Streak** | No `SharedCompletedActivityEvent` endpoint verifying `Task.status === 'COMPLETED'`, Duo `2/2`, Group `ceil(N/2)`. | Backend + FE Integration |
| **P0** | **`B-04` Personal Streak Server Evaluation** | `PlayerStatsRail` reads `/streaks` + `/today`, while `PersonalStreakCard` (`personalStreakStore`) remains `DEMO`. | Backend + FE Integration |
| **P1** | **`B-05` Shared Quest Project API (`SHARED_PROJECT`)** | `SharedQuestProjectPanel` operates in `DEMO` mode only. | Backend + FE Integration |
| **P1** | **`B-06` Messenger & Notifications Sync** | `NotificationInboxPanel` is live when authenticated, but `NotificationBellDropdown`, `NotificationsPage`, and `MessagesPage` (`messengerStore`) are still in-memory `DEMO`. | Backend + FE Integration |
| **P1** | **Profile & Friends Hub Wiring (`INT-02E` + FE-19E)** | `LiveFriendsPanel.tsx` is preserved in workspace, but FE-19E `ProfileBoundaryPage` & `FriendsHubPage` currently display `friendsStore` preview until wired to `useFriendsData`. | FE Integration |
| **P2** | **Refresh Token Transport (`HttpOnly` Cookie)** | `refreshToken` currently returned in JSON body and stored in tab-scoped `sessionStorage`. | Backend + FE Security |

---

## 2. Recommended Next Integration Slices (Sequential Order)

1. **Slice 2 — Profile & Friends Hub Live Wiring:** Re-verify `INT-02A` Profile + wire `useFriendsData` (`friendsApi.ts`) into `FriendsHubPage.tsx` and `ProfileBoundaryPage.tsx` `friends` tab without altering FE-19E Adventure Journal layout.
2. **Slice 3 — Tasks, Quests & Schedules Regression (`INT-02B/C`):** Run `e2e-live/productivity.live.spec.ts`, `xp-coin-sync.live.spec.ts`, and `habit-calendar-streak.live.spec.ts` against the synchronized workspace.
3. **Slice 4 — Notifications Center Live Wiring (`INT-02D` + FE-17C):** Bridge `useNotificationsQuery` / `useNotificationMutations` into `NotificationBellDropdown` and `NotificationsPage` when authenticated.
4. **Slice 5 — Backend Extensions (`B-01..B-06`):** Coordinate with Backend owner to implement Habit Duel 1v1, TASK-only Social Streak, Personal Streak, Shared Quest Project, and Messenger persistence before removing remaining `DEMO` badges.
