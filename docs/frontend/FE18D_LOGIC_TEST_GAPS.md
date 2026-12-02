# LIFEQUEST — FE-18D: LOGIC TEST GAPS & FULL-SUITE FAILURE INVESTIGATION

**Date:** 2026-11-29  
**Scope:** Investigation of the reported `136/141` Vitest result with concrete reproduction evidence + missing business-logic test coverage recommendations for FE-18E and Backend integration.

---

## 1. Evidence-Based Investigation of Reported `136/141` Full-Suite Result

### Exact Current Counts (Verified)
- **Full-suite run during FE-18C (`task-6479`):** `136 passed / 5 failed` across 29 test files (`141` total tests).
- **1 failure was FE-18C-related and fixed immediately:** `NotificationsPage.test.tsx:143` (selector `header-notifications-view-all-link` → `getByRole('link', { name: /xem tất cả/i })`), verified passing in `task-6486` (`22/22` pass across Challenges, Notifications, Friends, Messages).
- **Effective current full-suite count:** **137 passed / 4 failed** (`141` total).

### Concrete Root Cause of the 4 Remaining Failures (Reproduced in `task-6537`)

| # | Test File & Test Name | Exact Error Observed | Root Cause & Evidence | Predates FE-18C? |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `src/components/shell/PlayerStatsRail.test.tsx` — `displays neutral "—" placeholders...` | `Unable to find [data-testid="player-stat-level"]` | Commit `1403ac3` (`FE-13C`) replaced the 3rd stat in `PlayerStatsRail.tsx:8` from `'level'` to `'hearts'` (`data-testid="player-stat-hearts"`). Test was never updated. | **YES** (verified via `git log` + DOM dump showing `player-stat-hearts`) |
| 2 | `src/components/shell/PlayerStatsRail.test.tsx` — `displays verified LIVE Streak, Coin, and Level...` | `Unable to find [data-testid="player-stat-level"]` | Same root cause as #1 (`PlayerStatsRail.tsx` renders `player-stat-hearts`, not `player-stat-level`). | **YES** (commit `1403ac3`) |
| 3 | `src/features/dashboard/DashboardPage.test.tsx` — `toggles html.lq-rm class via reduced-motion header control` | `Unable to find role="button" name=/chế độ giảm chuyển động/i` | `DesktopHeader.tsx` does not render a reduced-motion toggle button (only the mobile `<header>` in `AppShell.tsx:179` does). `DashboardPage.test.tsx` was written for the older single-header shell. | **YES** (commit `1403ac3` / `DesktopHeader` migration; untouched by FE-18C) |
| 4 | `src/features/dashboard/DashboardPage.test.tsx` — `preserves Quick Create draft across Fox collapse/expand...` | `Error: Test timed out in 25000ms` | Full `AppShell` + `FoxCompanionRail` + `DashboardPage` mount + `userEvent.type` exceeds 25s jsdom timeout under load. Neither `DashboardPage.tsx` nor `FoxCompanionRail.tsx` was modified by FE-18C. | **YES** (untouched by FE-18C; verified via `git diff --stat`) |

---

## 2. Missing Business-Logic Test Coverage (Recommended for FE-18E & Backend)

### A. Frontend Unit / Store Tests (`Challenges.test.tsx` additions for FE-18E)
1. **Illegal transition guards:**
   - `acceptInvite` on a `CANCELLED`, `COMPLETED`, or `EXPIRED` challenge MUST be rejected (no resurrection to `ACTIVE`).
   - `cancelChallenge` on an already `COMPLETED` challenge MUST be rejected.
   - `completeChallengeDemo` on a `CANCELLED` or already `COMPLETED` challenge MUST be rejected.
2. **Duplicate check-in & duplicate invite guards:**
   - Clicking `recordDemoCheckIn` twice on the same day for a `STREAK_DAYS` challenge MUST NOT increment `currentValue` twice.
   - Creating a second `COOP_DUO` with the same partner while one is `PENDING_INVITE` or `ACTIVE` MUST be prevented.
   - `createChallenge` with `startAt > today` MUST start in `UPCOMING` status (matching Backend), not `ACTIVE`.
3. **Coop Duo friendship enforcement in store:**
   - Calling `createChallenge({ mode: 'COOP_DUO', participantUserIds: ['user-hoangtung'] })` (`NON_FRIEND` group member) MUST be rejected by `challengesStore` (not only hidden by Wizard UI).
4. **Cross-module Messenger timeline sync:**
   - Creating a challenge linked to `conversationId: 'conv-group-run'` SHOULD emit an inline `CHALLENGE` card in `useMessengerStore.messagesByConv['conv-group-run']`.
   - Accepting/declining from `NotificationCardRow` updates `ChatTimeline` card state and `ChallengesHubPage` badge count identically.
5. **Fox V2 non-authoritative boundary:**
   - Triggering `challenge_win` or `streak_lost` cue buttons in `ChallengeDetailPage` MUST NOT mutate `challenge.status`, `challenge.outcome`, or `challenge.streak.days`.

### B. Backend Integration Tests (`backend/tests/integration/challengesAndDuos.test.mjs` — recommended)
1. **Authorization & Privacy (P0):** Non-member or `BLOCKED` user calling `GET /challenges/:id`, `/members`, `/leaderboard`, `POST /join`, or `POST /invite` MUST receive `403`.
2. **State Machine Integrity (P0):**
   - `POST /challenges/:id/accept` after `DELETE /challenges/:id` (`CANCELLED`) MUST fail with `400/409`.
   - `POST /challenges/:id/invite/:userId` on an already `ACCEPTED` member MUST NOT demote them to `INVITED`.
   - `PATCH /challenges/:id` MUST NOT allow reopening `COMPLETED` or `CANCELLED`.
3. **Progress & Idempotency (P0):**
   - Completing 1 `QuestExecution` increments `ChallengeMember.progress` exactly once; replaying the same execution is idempotent.
   - Completions before `startAt` or after `endAt` do NOT count toward `ChallengeMember.progress`.
   - Running `runChallengeCompletionJob` twice concurrently grants XP/Coin exactly once per member (`idempotencyKey`).
4. **Duo Streak Job (`duoJobs.js`):**
   - Running `runDuoDailyJob` twice on the same business day (even after an unrelated `Duo` update) MUST NOT double-increment `currentStreak`.

### C. Playwright E2E Scenarios (Recommended Additions)
1. **Decline from Messenger → reflected in Challenges Hub & Notifications** (single end-to-end journey).
2. **Block peer in Friends Hub → revisit `/challenges/:duoId` → verify `BLOCKED_RESTRICTED` screen** (zero progress/title leak).
3. **Leave Group Challenge → verify `PERMISSION_REVOKED` screen & streak history preserved**.
4. **Reduced-motion emulation (`page.emulateMedia({ reducedMotion: 'reduce' })`) → verify `challenge-fox-reduced-motion` static fallback renders and 0 WebGL canvas mounts**.
