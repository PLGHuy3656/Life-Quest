# FE-18K — Streak Finalization Report

**Checkpoint:** FE-18K — Streak Logic Finalization & Legacy Challenge Cleanup  
**Scope:** LOCAL-ONLY Frontend implementation (`fix/FE`, HEAD `ed0ce02`)  
**Backend (`D:\Development\LifeQuest_Integration`):** READ-ONLY (unmodified)  
**Fox Gate I Assets:** Immutable (32/32 verified against `GATE_I_FINAL_SHA256SUMS.txt`)  
**Git Write Operations:** None (no commit, push, merge, rebase, reset, or clean)

---

## 1. Executive Summary

FE-18K finalizes the business logic and minimal presentation for **Personal Streak** and **TASK-only Social Streak (Duo & Group)** while preserving all existing LifeQuest Frontend features (Task/Quest Collaboration, Habit Duel 1v1, Messenger, Notifications, and Fox V2 animations).

- **No new pages, hubs, dashboards, or navigation tabs** were created.
- **No new Fox poses, animations, games, or advanced rewards** were added.
- **Authoritative account streak fields** (`/api/v1/today` and `mockProfileStore.stats.streakDays`) are never mutated by frontend demo streak logic.

---

## 2. Files Changed (Streak Finalization)

| File | Summary of Changes |
| --- | --- |
| `front-end/src/stores/personalStreakStore.ts` | Added `'PENDING'` to `PersonalStreakDayStatus`, exposed canonical `currentStreakDays`, `bestStreakDays`, `qualifiedDayKeys`, `dailyState`, and implemented `lockedDayKeys` anti-manipulation guard so past/closed days cannot be retroactively flipped by editing/rescheduling/deleting tasks or habits. |
| `front-end/src/features/collaboration/collaborationTypes.ts` | Added `'PENDING'` and `'NEUTRAL'` to `SocialStreak['state']`. |
| `front-end/src/stores/socialCollaborationStore.ts` | Added `isForwardedReference` and `isWithinValidTimePolicy` rejection guards to `shareCompletedActivity`, guarded `evaluateMissedSocialStreakDay` against duplicate `STREAK_LOST` events, and transitioned `updateSocialStreakMembership` to `'NEUTRAL'` when `< 2` eligible members remain (without rewriting past `dailyHistory`). |
| `front-end/src/features/collaboration/PersonalStreakCard.tsx` | Added `PENDING` status badge and `compact?: boolean` mode (`data-testid="personal-streak-compact"`) for minimal inline display in Dashboard and Profile. |
| `front-end/src/features/dashboard/DashboardPage.tsx` | Mounted `<PersonalStreakCard compact />` inline in Desktop (`dashboard-social-home`) and Mobile Dashboard without creating any new page/tab. |
| `front-end/src/features/profile/ProfileBoundaryPage.tsx` | Mounted `<PersonalStreakCard compact />` inline inside Own Profile Overview (`isOwnRoute`), clearly labeled `DEMO` and isolated from authoritative `ownStreak`. |
| `front-end/src/features/collaboration/MessengerStreakCard.tsx` | Made the Fox avatar directly tappable (`messenger-chat-fox-tap` / `messenger-details-fox-tap`) to replay the approved Fox V2 animation without mutating state, and added `NEUTRAL` state badge support. |
| `front-end/src/features/collaboration/StreakRedesign.test.tsx` | Added FE-18K tests for Personal Streak retroactive lock & compact view, forwarded/out-of-policy Social share rejection, `NEUTRAL` membership transition, duplicate `STREAK_LOST` prevention, and direct Fox tap replay. |

---

## 3. Business Rules Implemented

### A. Personal Streak (`personalStreakStore.ts`)
- **Timezone & Day Boundary:** `Asia/Ho_Chi_Minh` (`YYYY-MM-DD`).
- **Qualification:** All Tasks due on `dayKey` must be completed on time (`completedAtIso <= dueAtIso`) AND all Habits scheduled on `dayKey` must be checked in on time (`checkedInAtIso <= dueAtIso`).
- **Idempotency:** One day qualifies at most once (`evaluatedDayKeys` / `qualifiedDayKeys`).
- **Neutral Day Policy:** Zero scheduled Tasks AND zero scheduled Habits → `NEUTRAL` (no automatic `+1`, no automatic loss).
- **Anti-Manipulation Lock:** Past days (`dayKey < DEMO_TODAY_KEY`) and closed/cutoff days (`lockedDayKeys`) reject retroactive schedule rewrites or late check-ins.
- **States:** `PENDING | MAINTAINED | AT_RISK | LOST | NEUTRAL | UPCOMING`.
- **UI Locations:** Compact single-row bar (`<PersonalStreakCard compact />`) inside `DashboardPage.tsx` and Own `ProfileBoundaryPage.tsx`, strictly labeled `DEMO`.

### B. Social Streak — TASK ONLY (`socialCollaborationStore.ts`)
- **Duo Rule:** `required = 2/2` distinct eligible members.
- **Group Rule:** `required = ceil(eligibleMembers / 2)` (`3 → 2`, `4 → 2`, `5 → 3`).
- **Strict Eligibility:**
  - `sourceType === 'TASK'` ONLY (Habit check-ins and Quest completions rejected).
  - `activityCompleted === true` (uncompleted / unverified rejected).
  - `isForwardedReference !== true` (forwarded references rejected).
  - `isWithinValidTimePolicy !== false` (out-of-policy completions rejected).
  - Sender must be in `activeEligibleMemberIds`; each sender qualifies at most once per business day.
  - Ordinary messages never count; duplicate shares on the same day are rejected (`ALREADY_QUALIFIED_TODAY`).
- **Membership Changes:** Updating `activeEligibleMemberIds` never rewrites historical `dailyHistory`; dropping below 2 eligible members transitions the streak to `NEUTRAL`.
- **Duplicate Lifecycle Guard:** Calling `evaluateMissedSocialStreakDay` on an already `BROKEN` or `NEUTRAL` streak is rejected and never emits duplicate Fox/Notification events.
- **Honest DEMO Labels:** All locally simulated shares carry `verificationStatus: 'LOCAL_DEMO_SIMULATED'` and badge `"Mô phỏng cục bộ · Chưa xác minh máy chủ"`.

---

## 4. Fox Event Overlay Runtime Verification

- **Approved Fox V2 Clips Used:** `streak_active` (`1800ms`), `group_streak_active` (`1800ms`), `streak_lost` (`2000ms`), `group_streak_lost` (`2000ms`).
- **Automatic Playback:** Fires only on confirmed state transitions (`justMaintainedToday` or `evaluateMissedSocialStreakDay`), deduplicated by business `eventId` inside `foxEventOverlayStore.ts`. Opening or navigating to a chat never auto-replays.
- **Manual Replay:** Triggered explicitly by tapping the Fox icon (`messenger-chat-fox-tap`) or `"Xem Fox"` button (`messenger-chat-replay-fox-btn`). Calls `replayEvent()` — strictly presentation-only (zero store, streak, reward, or notification mutation).
- **Accessibility & Runtime:** `prefers-reduced-motion` renders approved static Fox fallback (`data-reduced-motion="1"`), supports Skip/Escape/backdrop dismissal, and preserves **0 extra WebGL contexts** (single shared `FoxEventOverlay` mounted in `AppShell.tsx`).

---

## 5. Backend Dependencies & Remaining Limitations

Backend (`D:\Development\LifeQuest_Integration\backend`) is READ-ONLY and unmodified. Future Backend integration requires:
1. Authoritative Personal Streak evaluation endpoint (evaluating Task deadlines + standalone Habit check-ins in user timezone with server-enforced day-cutoff lock).
2. Authoritative `SharedCompletedActivityEvent` verification endpoint (verifying `Task.status === 'COMPLETED'`, ownership, and timestamp before updating Duo `2/2` / Group `ceil(N/2)` Social Streak).
3. Authoritative Habit table & check-in API (current `HabitsPage.tsx` remains honestly `PROTOTYPE • PENDING API`).

---

## 6. Full QA Verification Results

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | **PASS** (0 errors) |
| ESLint | `npm run lint` (`--max-warnings 0`) | **PASS** (0 errors, 0 warnings) |
| Production Build | `npm run build` | **PASS** (32/32 Fox Gate I assets verified) |
| Full Vitest Suite | `npx vitest run` | **PASS** — **32/32 test files passed · 151/151 tests passed** |
| Playwright E2E + 6-Viewport Matrix | `npx playwright test e2e/collaboration.spec.ts e2e/notifications.spec.ts e2e/friends.spec.ts` | **PASS** — **6/6 tests passed** across `1440×900`, `1280×800`, `1024×768`, `834×1112`, `390×844`, `375×812` (0 horizontal overflow) |

### Screenshot References
- `docs/frontend/screenshots/fe18h_v2_collaboration/01-habit-duel-sheet-1440x900.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/02-fox-event-overlay-1440x900.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/03-messenger-verified-activity-1440x900.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/04-habits-1280x800.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/05-habits-1024x768.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/06-habits-834x1112.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/07-habits-390x844.png`
- `docs/frontend/screenshots/fe18h_v2_collaboration/08-habits-375x812.png`
