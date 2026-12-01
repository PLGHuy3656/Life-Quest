# INT-01A — Existing Integration Inventory (Pre-Sync Snapshot)

**Date:** 2026-11-29  
**Integration Workspace:** `D:\Development\LifeQuest_Integration`  
**Git Structure:** Linked Git worktree of `D:\Development\LifeQuest_Repo/.git`  
**Current Branch / HEAD:** `integration/full-stack-sync` @ `c3502272672e4e138f234f3a36a6a0f4b5a6e776` (`c350227`)  
**Target Source Baseline:** `origin/develop` @ `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec` (`e1df29b`, UI Baseline v1.0)  
**Divergence Before Sync:** `0` ahead / `20` commits behind `origin/develop` (plus `452` uncommitted staged/unstaged/untracked files from `INT-01A`–`INT-02E`).

---

## 1. Previously Completed Integration Work (`INT-01A` – `INT-02E`)

All prior integration work resides as uncommitted changes on `integration/full-stack-sync` (`c350227`), verified in `docs/integration/INT01A*` through `INT02F*`:

| Checkpoint | Domain | Key Files & Artifacts | Status |
| --- | --- | --- | --- |
| **INT-01A / INT-01A.2** | Docker & Backend Runtime | `docker-compose.yml`, `.env.docker`, `.env.docker.example`, `backend/Dockerfile`, `backend/.env.example`, `backend/src/app.js`, `backend/src/server.js`, `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261126093728_init_all_remaining_modules/` | **LIVE IN DOCKER** (`lifequest-int01a2-backend-1` on `127.0.0.1:3000`, `lifequest-int01a2-postgres-1` healthy) |
| **INT-02A / INT-02A.1** | Auth, Session, Profile & Settings | `authStore.ts` (`sessionStorage` refreshToken, in-memory accessToken), `providers.tsx` (`SessionHydrator`), `httpClient.ts` (`sessionGeneration` guard, single-flight 401 refresh), `LoginPage.tsx`, `ProtectedRoute.tsx`, `ProfileBoundaryPage.tsx`, `SettingsPage.tsx`, `useSettingsData.ts`, `playwright.live.config.ts`, `e2e-live/` | **LIVE VERIFIED** |
| **INT-02B / INT-02B.1 / INT-02B.2** | Tasks, Quests, Epics, Schedules, XP/Coin | `executionsApi.ts`, `gamificationApi.ts`, `schedulesApi.ts`, `useWorkData.ts`, `useDashboardData.ts`, `WorkPage.tsx`, `TaskDetailPage.tsx`, `QuestsPage.tsx`, `QuestDetailPage.tsx`, `DashboardPage.tsx`, `DashboardSheets.tsx`, `PlayerStatsRail.tsx`, `taskUtils.ts`, `taskUtils.test.ts` | **LIVE VERIFIED** |
| **INT-02C.1 / C.2 / C.3** | Habits, Calendar & Personal Streak | `streaksApi.ts`, `HabitsPage.tsx`, `CalendarPage.tsx`, `CalendarDailyAgendaPanel.tsx`, `calendarUtils.ts`, `useCalendarData.ts`, `TodayFeed.tsx` | **LIVE VERIFIED** |
| **INT-02D** | Notifications & EventBus | `notificationsApi.ts`, `useNotificationsData.ts`, `NotificationInboxPanel.tsx` / `.module.css`, `notificationPresentation.ts`, `DesktopHeader.tsx` / `.module.css` | **LIVE VERIFIED** |
| **INT-02E** | Friends & Private Social Feed | `friendsApi.ts`, `socialApi.ts`, `useFriendsData.ts`, `useSocialData.ts`, `LiveFriendsPanel.tsx` / `.module.css`, `LiveSocialFeedPanel.tsx` / `.module.css`, `SocialFeedSection.tsx`, `HeroSection.tsx`, `backend/src/modules/friends/friendsRepository.js`, `friendsService.js` | **LIVE VERIFIED** |

---

## 2. Overlap & Overwrite Risk Assessment

Comparing the `452` local dirty/untracked files against `446` files changed in `HEAD..origin/develop` (`e1df29b`):
- **Backend overlaps (`85` source/prisma files):** Mostly `backend/src/modules/*` and `backend/prisma/*` that were staged in `LifeQuest_Integration` prior to `origin/develop` merging PR #25/#26/#28 (`31677ba`), plus `INT-01A..INT-02E` fixes (`friendsRepository.js`, `friendsService.js`, `authService.js`, `executions*`, `challengesService.js`, `duosService.js`, `adminService.js`, `backend/tests/*`).
- **Frontend overlaps (`17` files):**
  - Shell & Auth: `AppShell.tsx`, `DesktopHeader.tsx`, `DesktopHeader.module.css`, `PlayerStatsRail.tsx`, `LoginPage.tsx`, `httpClient.ts`
  - Dashboard & Profile & Settings & Wardrobe: `DashboardSheets.tsx`, `SocialFeedSection.tsx`, `ProfileBoundaryPage.tsx`, `SettingsPage.tsx`, `WardrobePage.tsx`
  - Work & Hooks & API: `HabitsPage.tsx`, `QuestDetailPage.tsx`, `TaskDetailPage.tsx`, `WorkPage.test.tsx`, `useNotificationsData.ts`, `gamificationApi.ts`
- **Non-overlapping Frontend integrations (`33` files):** `authStore.ts`, `providers.tsx`, `ProtectedRoute.tsx`, `useWorkData.ts`, `useDashboardData.ts`, `useCalendarData.ts`, `useSettingsData.ts`, `useFriendsData.ts`, `useSocialData.ts`, `executionsApi.ts`, `friendsApi.ts`, `notificationsApi.ts`, `socialApi.ts`, `streaksApi.ts`, `schedulesApi.ts`, `LiveFriendsPanel.*`, `LiveSocialFeedPanel.*`, `NotificationInboxPanel.*`, `notificationPresentation.ts`, `e2e-live/*`, `playwright.live.config.ts`.

---

## 3. Synchronization Strategy Selected

1. Preserve all `452` uncommitted `INT-01A..INT-02E` changes in an atomic Git stash (`git stash push --include-untracked -m "int01a-pre-sync-wip-int02e"`) without modifying ignored `.env.docker` or running any `reset --hard` / `clean`.
2. Merge `origin/develop` (`e1df29b` — UI Baseline v1.0 + `31677ba` Backend) into `integration/full-stack-sync` via `git merge --no-ff origin/develop`.
3. Re-apply `stash@{0}` (`git stash apply`) and resolve every overlapping file at the **file/hunk level** so:
   - **FE-19E UI Baseline v1.0** design tokens, routes, Collaboration/Habit Duel/Streak/Messenger/Notifications/Fox V2 UX are retained.
   - **INT-01A..INT-02E** real API clients, `authStore` / `httpClient` / `SessionHydrator`, query hooks, and Backend fixes are preserved.
