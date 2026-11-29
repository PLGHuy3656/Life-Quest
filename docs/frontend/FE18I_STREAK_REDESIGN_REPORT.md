# LIFEQUEST — FE-18I: PERSONAL STREAK & SOCIAL STREAK REDESIGN REPORT

**Date:** 2026-11-29  
**Phase:** `FE-18I` (LOCAL-ONLY React/TypeScript Implementation — No Backend/Prisma/Docker/Fox Gate I/Git write operations)  
**Repository:** `D:\Development\LifeQuest_Repo` (`fix/FE`, HEAD `ed0ce02` + local FE-18 work preserved)

---

## 1. Approved Rules Implemented

### A. Personal Streak (Duolingo-Inspired Daily Discipline — Separate from Social Streak)
- **Store:** `front-end/src/stores/personalStreakStore.ts` (`dataOrigin: 'DEMO'`, never mutates real Backend account streaks).
- **Daily Qualification Rules:**
  - All **Tasks** due today (`dueDayKey === today`) must be completed **on time** (`completedAt <= dueAt`).
  - All **Habits** scheduled today must be checked in **on time** (`checkedInAt <= dueAt`).
  - If both exist, **both** must pass.
  - At most `+1` streak day per business day (`evaluatedDayKeys` idempotency guard).
  - Future tasks (`dueDayKey > today`) never qualify today prematurely.
  - Late completions (`completedAt > dueAt`) never retroactively qualify.
  - **Neutral Day Policy:** `0` scheduled Tasks AND `0` scheduled Habits → `NEUTRAL` (no automatic award, no loss).
  - End-of-day cutoff with incomplete scheduled items → `LOST` (`currentStreak -> 0`).
- **Contextual UI:** `PersonalStreakCard.tsx` integrated into `/work/habits` (`HabitsPage.tsx`) — zero new top-level pages; shows current streak, best streak, 7-day history strip, today's mixed Task/Habit conditions, and `AT_RISK / MAINTAINED / LOST / NEUTRAL` status badges.

### B. Social Streak (TikTok-Inspired Conversation Streak — TASK ONLY)
- **Strict Separation:** Completely independent of Personal Streak.
- **Qualification Source:** **`TASK` ONLY** (rejects Habit check-ins, Quest completions, ordinary chat messages, forwarded Task references, uncompleted tasks, and duplicate shares).
- **Thresholds:**
  - **Duo (1:1):** `2/2` distinct participants.
  - **Group (3+):** `ceil(activeEligibleMembers / 2)` distinct participants (`3→2`, `4→2`, `5→3`).
- **Idempotency & History:** 1 qualification per member per business day (`Asia/Ho_Chi_Minh`); membership updates never rewrite historical `dailyHistory` records.

### C. Messenger Streak Card & User-Triggered Fox Replay
- **Component:** `MessengerStreakCard.tsx` mounted inside `ChatTimeline.tsx` and `ConversationDetailsPanel.tsx`.
- **UI Elements:** Fox mascot (`FoxStage` compact portrait — zero extra WebGL context), Flame indicator, current streak days, today's contribution progress (`1/2`, `2/2`, `2/3 · ≥ 50%`), safe completed-task summary pills (no private notes or proof photos), Maintained/At-Risk/Lost status, and explicit `Xem Fox` replay button.
- **No Auto-Trigger on Chat Open:** Opening a conversation NEVER auto-plays the Fox overlay.
- **Fox Replay (`useFoxEventOverlayStore.replayEvent`):** Explicit user interaction bypasses automatic `seenEventIds` deduplication **only for visual presentation** — zero store mutation to Streak, zero reward/notification creation, verified clips (`streak_active`, `group_streak_active`, `streak_lost`, `group_streak_lost`), `1600–2000ms` auto-dismiss, Skip/Escape/backdrop, and `prefers-reduced-motion` static fallback.

---

## 2. Source Files Changed

- **Added:**
  - `front-end/src/stores/personalStreakStore.ts`
  - `front-end/src/features/collaboration/PersonalStreakCard.tsx`
  - `front-end/src/features/collaboration/MessengerStreakCard.tsx`
  - `front-end/src/features/collaboration/StreakRedesign.test.tsx`
- **Modified:**
  - `front-end/src/stores/socialCollaborationStore.ts` — Tightened `shareCompletedActivity` to `TASK` only.
  - `front-end/src/stores/foxEventOverlayStore.ts` — Added `replayEvent` for presentation-only user replay.
  - `front-end/src/features/collaboration/HabitDuelStreakSheet.tsx` — Aligned Social Streak demo share with `TASK`-only rule.
  - `front-end/src/features/work/HabitsPage.tsx` — Mounted contextual `PersonalStreakCard`.
  - `front-end/src/features/messages/ChatTimeline.tsx` & `ConversationDetailsPanel.tsx` — Mounted `MessengerStreakCard` with explicit Fox replay.
  - `front-end/src/features/collaboration/SocialCollaboration.test.tsx` & `front-end/e2e/collaboration.spec.ts` — Updated for `TASK`-only Social Streak, `PersonalStreakCard`, and `MessengerStreakCard` replay.

---

## 3. Quality Gates & Exact Full-Suite Results

| Gate | Command | Result | Exact Counts |
| :--- | :--- | :--- | :--- |
| **1. Typecheck** | `npm run typecheck` | **PASS** | 0 TypeScript errors |
| **2. Lint** | `npm run lint` | **PASS** | 0 errors, 0 warnings (`--max-warnings 0`) |
| **3. Production Build** | `npm run build` | **PASS** | Built cleanly; 32/32 Fox Gate I assets SHA-256 verified |
| **4. Full Vitest Suite** | `npx vitest run` | **PASS** | **31/31 test files passed — 147/147 tests passed (0 failed, 0 skipped)** |
| **5. Playwright E2E (6 Viewports)** | `npx playwright test e2e/collaboration.spec.ts e2e/notifications.spec.ts e2e/friends.spec.ts` | **PASS** | **6/6 tests passed** across `1440×900`, `1280×800`, `1024×768`, `834×1112`, `390×844`, `375×812` (0 horizontal overflow) |

---

## 4. Screenshots & Regression Findings

- **Screenshots (`docs/frontend/screenshots/fe18h_v2_collaboration/`):**
  - `00-personal-streak-habits-1440x900.png` — Personal Streak Card inside `/work/habits`
  - `02-fox-event-overlay-1440x900.png` — Fast Fox Event Overlay (`1800ms`)
  - `03-messenger-verified-activity-1440x900.png` — Messenger Conversation Streak Card (`Xem Fox` replay) + Shared Completed Task card
  - `04-habits-1280x800.png` → `08-habits-375x812.png` — Responsive verification
- **Regression Findings:** Zero regressions across all 31 Vitest files (147/147) and all 6 Playwright E2E specs. Quest Project, Friends, Notifications, Profile, Album, Shop, Auth, and Dashboard suites all remain 100% green.
