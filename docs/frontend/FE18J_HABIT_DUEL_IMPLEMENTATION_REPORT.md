# FE-18J — Habit Duel 1v1 Implementation Report

**Checkpoint:** FE-18J — Habit Duel 1v1 (Challenge Simplification & Logic Finalization)  
**Scope:** LOCAL-ONLY Frontend implementation (`fix/FE`, HEAD `ed0ce02`)  
**Backend (`D:\Development\LifeQuest_Integration`):** READ-ONLY (unmodified)  
**Fox Gate I Assets:** Immutable (32/32 verified against `GATE_I_FINAL_SHA256SUMS.txt`)  
**Git Write Operations:** None (no commit, push, merge, rebase, reset, or clean)

---

## 1. Executive Summary

FE-18J simplifies LifeQuest's Challenge product surface into **one supported MVP mode: `HABIT_DUEL` (1v1)** while keeping Task Collaboration, Jira-like Shared Quest Project, Personal Streak, and TASK-only Duo/Group Social Streak strictly independent.

- **Single Supported Mode:** `HABIT_DUEL` · 2 participants · `7 | 14 | 30`-day duration · `WIN | LOSE | DRAW` based strictly on `longestConsecutiveDays` within `[commonStartDate, endDate]`.
- **Removed Generic Challenge UX:** No Group Challenge, no Task Challenge, no Quest Challenge, no weighted scoring, no Coin wagering, and no 5-step Challenge Creation Wizard.
- **Standalone Challenge Hub:** Removed earlier (`/challenges` and `/challenges/duos` redirect cleanly to `/work/habits`; `/challenges/:challengeId` remains as a temporary compatibility route).

---

## 2. Changed & Added Files (FE-18J)

| File | Role in FE-18J |
| --- | --- |
| `front-end/src/features/collaboration/collaborationTypes.ts` | Upgraded `HabitDuel` (`mode: 'HABIT_DUEL'`, `durationDays: 7 \| 14 \| 30`, `timezone: 'Asia/Ho_Chi_Minh'`, 8-state `HabitDuelStatus`), `HabitDuelParticipant` (`currentConsecutiveDays`, `longestConsecutiveDays`, `qualifiedDayKeys`, `lastQualifiedDay`), `FoxOverlayEventKind` (`DUEL_STARTED`, `DUEL_RESULT`), and error codes (`DUEL_NOT_ENDED_YET`, `FRIEND_REQUIRED`). |
| `front-end/src/stores/foxEventOverlayStore.ts` | Added `DUEL_STARTED` (`1800ms`) and `DUEL_RESULT` (`1800ms`) default overlay durations (zero state mutation, 0 extra WebGL contexts). |
| `front-end/src/stores/socialCollaborationStore.ts` | Implemented full 8-state Habit Duel lifecycle (`createHabitDuel`, `acceptInvitation`, `declineInvitation`, `startHabitDuel`, `cancelHabitDuel`, `expireHabitDuelInvitation`, `recordHabitDuelDay`, `markHabitDuelMissedDay`, `finalizeHabitDuel`), consecutive streak calculation, Messenger card sync, Notification deep-linking, and Fox V2 event emission. |
| `front-end/src/features/collaboration/HabitDuelStreakSheet.tsx` | Compact Friends-only Habit Duel 1v1 invitation sheet with `7 / 14 / 30`-day presets and common start date selector (no generic Challenge wizard). |
| `front-end/src/features/messages/ChatTimeline.tsx` | Upgraded embedded 1:1 `HABIT_DUEL_INVITE` and `DUEL_RESULT` Messenger cards to read live `habitDuels` state (habit name, duration, period, status, both participants' `currentConsecutiveDays` & `longestConsecutiveDays`, Accept/Decline actions, and finalized `WIN / LOSE / DRAW` banner). |
| `front-end/src/features/collaboration/HabitDuel.test.tsx` | Added dedicated Vitest suite covering all FE-18J lifecycle, consecutive scoring, privacy, boundary, Messenger, Notification, and Fox overlay rules. |

---

## 3. Habit Duel 1v1 Lifecycle (8 States)

Implemented as a strict typed state machine (`HabitDuelStatus`):

```text
INVITED ──(Accept)──► UPCOMING (or ACTIVE if commonStartDate <= today)
   │                     │
   ├──(Decline)──► DECLINED
   ├──(Cancel)───► CANCELLED
   └──(Expire)───► EXPIRED

UPCOMING / ACCEPTED ──(startHabitDuel when currentDayKey >= commonStartDate)──► ACTIVE
ACTIVE ──(finalizeHabitDuel when currentDayKey >= endDate)──► COMPLETED
ACTIVE / UPCOMING ──(cancelHabitDuel)──► CANCELLED
```

### Enforced State Guards
- Creating a duel **always** starts in `INVITED` — an invitation never starts a duel immediately.
- **Privacy & Eligibility:** Requires `relation === 'FRIEND'` (`FRIEND_REQUIRED`); group membership alone does not grant duel eligibility; `BLOCKED` users are rejected (`BLOCKED_USER_FORBIDDEN`).
- **Duplicate Prevention:** Rejects creating a second `INVITED | ACCEPTED | UPCOMING | ACTIVE` duel for the same pair and habit (`DUPLICATE_INVITATION`).
- **Illegal Transitions Blocked:**
  - Cannot accept an invitation after `DECLINED`, `CANCELLED`, `EXPIRED`, or `COMPLETED`.
  - Cannot start before `commonStartDate` or when either participant is not `ACCEPTED`.
  - Cannot cancel a `COMPLETED` duel.
  - Cannot finalize before `endDate` (`DUEL_NOT_ENDED_YET`) or finalize twice.

---

## 4. Consecutive Scoring & Result Logic

Each participant tracks:
- `currentConsecutiveDays`
- `longestConsecutiveDays`
- `qualifiedDayKeys` (`YYYY-MM-DD[]`, business timezone `Asia/Ho_Chi_Minh`)
- `lastQualifiedDay` (`YYYY-MM-DD | null`)

### Verified Rules
1. **Window Enforcement:** Check-ins before `commonStartDate` (`BEFORE_COMMON_START_DATE`) or after `endDate` (`AFTER_DUEL_END_DATE`) are rejected.
2. **Idempotency:** Duplicate check-ins on the same `dayKey` are rejected (`ALREADY_QUALIFIED_TODAY`).
3. **Consecutive Streak:**
   - First valid check-in sets `currentConsecutiveDays = 1`, `longestConsecutiveDays = max(prev, 1)`.
   - Consecutive next day (`diff === 1`) increments `currentConsecutiveDays` and updates `longestConsecutiveDays = max(longestConsecutiveDays, currentConsecutiveDays)`.
   - Missed day (`markHabitDuelMissedDay` or gap `> 1` day) resets `currentConsecutiveDays = 0` (or restarts at `1` on the next valid check-in) while **preserving `longestConsecutiveDays`**.
4. **Finalization (`WIN | LOSE | DRAW`):**
   - Compares `self.longestConsecutiveDays` vs `opponent.longestConsecutiveDays`.
   - Higher `longestConsecutiveDays` wins (`WIN` / `LOSE`); equal `longestConsecutiveDays` resolves to genuine **`DRAW`** (never broken by `joinedAt`).
5. **Strict Independence:** Habit Duel scoring does **not** mutate Personal Streak, Duo/Group Social Streak (TASK-only), Coin balance, or XP.

---

## 5. Habit Check-In, Messenger, Notifications & Fox V2 Integration

- **Habit Check-In Status (`HabitsPage.tsx`):** Habits remain honestly labeled `PROTOTYPE • PENDING API` with disabled check-in buttons because Backend has no standalone `Habit` table/API yet. All Habit Duel 1v1 invitation, acceptance, start, consecutive check-in, missed-day, and finalization logic is implemented and verified in `socialCollaborationStore.ts`.
- **Messenger 1:1 Embedded Cards (`ChatTimeline.tsx`):**
  - Sending a Habit Duel invitation appends an interactive `HABIT_DUEL_INVITE` card in the 1:1 conversation showing habit name, `7/14/30`-day duration, `[commonStartDate -> endDate]`, live lifecycle status, both participants' `currentConsecutiveDays` / `longestConsecutiveDays`, and Accept/Decline controls.
  - Finalizing a duel appends a `DUEL_RESULT` summary card into the same 1:1 conversation.
- **Notifications Deep-Link (`notificationsStore.ts`):**
  - Invitation (`notif-duel-inv-${duelId}`), start (`notif-duel-start-${duelId}`), and final result (`notif-duel-res-${duelId}`) push notifications that deep-link directly to `/messages?conv=${conversationId}`.
- **Fox V2 Full-Screen Event Overlay (`foxEventOverlayStore.ts` & `FoxEventOverlay.tsx`):**
  - `DUEL_ACCEPTED` → `challenge_accept` (`1600ms`)
  - `DUEL_STARTED` → `challenge_start` (`1800ms`)
  - `DUEL_RESULT` → `challenge_win` / `challenge_lose` / `challenge_draw` (`1800ms`)
  - Presentation-only (zero state mutation), single shared `AppShell` overlay, `prefers-reduced-motion` safe, Escape/Skip/backdrop dismissible, 0 extra WebGL contexts.

---

## 6. Compatibility Routes Status

- `/challenges` → `<Navigate to="/work/habits" replace />`
- `/challenges/duos` → `<Navigate to="/work/habits" replace />`
- `/challenges/:challengeId` → Temporary compatibility route preserved (`ChallengeDetailPage`).

---

## 7. Known Backend Gaps (READ-ONLY Audit Reference)

Backend (`D:\Development\LifeQuest_Integration\backend`) was not modified. Required future Backend integration items:
1. No standalone `Habit` / `HabitCheckIn` Prisma model or REST API (current recurring habits map to `Quest` + `QuestSchedule[RECURRING]`).
2. `challengesService.js` does not yet enforce `HABIT_DUEL`-only 2-participant `7/14/30`-day validation, friend/block checks, or illegal state transition guards.
3. `ChallengeMember.progress` is not yet computed from verified consecutive Habit check-ins (`longestConsecutiveDays`).
4. `challengeJobs.js` breaks equal-score ties by `joinedAt ASC` instead of genuine `DRAW`.

---

## 8. Verification & QA Evidence

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | **PASS** (0 errors) |
| ESLint | `npm run lint` (`--max-warnings 0`) | **PASS** (0 errors, 0 warnings) |
| Production Build | `npm run build` | **PASS** (`built in 13.02s`, 32/32 Gate I assets verified) |
| Full Vitest Unit/Integration Suite | `npx vitest run` | **PASS** — **32/32 test files passed · 150/150 tests passed** (includes new `HabitDuel.test.tsx` + `SocialCollaboration.test.tsx` + `PersonalAndSocialStreak.test.tsx`) |
| Playwright E2E + 6-Viewport Responsive Matrix | `npx playwright test e2e/collaboration.spec.ts e2e/notifications.spec.ts e2e/friends.spec.ts` | **PASS** — **6/6 tests passed** across `1440×900`, `1280×800`, `1024×768`, `834×1112`, `390×844`, `375×812` (0 horizontal overflow) |

### Screenshot References
- `docs/frontend/screenshots/fe18h_v2_collaboration/01-habit-duel-sheet-1440x900.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/02-fox-event-overlay-1440x900.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/03-messenger-verified-activity-1440x900.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/04-habits-1280x800.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/05-habits-1024x768.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/06-habits-834x1112.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/07-habits-390x844.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/08-habits-375x812.png`
