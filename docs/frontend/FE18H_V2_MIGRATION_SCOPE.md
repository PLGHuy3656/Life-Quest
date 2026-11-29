# LIFEQUEST — FE-18H v2: MIGRATION & IMPLEMENTATION SCOPE

**Date:** 2026-11-29  
**Status:** `APPROVED TARGET SCOPE` (Supersedes the v1 FE-18H sequence in `FE18F_MIGRATION_PLAN.md`)  
**Prerequisite:** Visual approval of **FE-18G** (`FE18G_UPDATED_DESIGN_HANDOFF.md`).  
**Safety Policy:** Keep existing `/challenges/*` routes and FE-18C/E code intact until all replacement flows and deep links pass full Vitest + Playwright regression tests.

---

## 1. Implementation Sequence (FE-18H v2)

### Phase H1 — Global Fast Fox Event Overlay (`1.5–2s`)
- Create `src/stores/foxEventOverlayStore.ts` (FIFO queue, `seenEventIds` deduplication, max queue 3, priority coalescing).
- Create `src/features/mascot/FoxEventOverlay.tsx` mounted once in `AppShell.tsx`.
- Wire `CompanionProvider` / `useUiStore` single-WebGL suspension while overlay is open, plus static `FoxStage` fallback under `prefers-reduced-motion`, `Skip` (`>= 44px`), `Escape`, and `1.5–2s` auto-dismiss.
- Connect to `challengeFoxBridge.ts` (`challenge_accept`, `streak_active`, `group_streak_active`, `streak_cheer`, `streak_lost`, `group_streak_lost`).

### Phase H2 — Verified Activity Sharing & 50% Group / 2/2 Duo Streak Engine (Demo Store)
- Extend `src/stores/challengesStore.ts` (or companion `socialStreakStore.ts`) with:
  - `SharedCompletedActivityEvent` typed model (`completionVerified` simulated via local verified fixture state — explicitly badged `DEMO`, never trusting arbitrary unverified flags).
  - Strict separation of **Ordinary Message**, **Forwarded Activity**, **Shared Completed Activity**, and **Collaboration Invitation** in `messengerTypes.ts` & `ChatTimeline.tsx`.
  - Group Streak formula: `requiredMembers = Math.ceil(activeEligibleMembers / 2)` counting **distinct** qualifying members per `businessDayKey` (`Asia/Ho_Chi_Minh`), max 1/member/day (`3→2`, `4→2`, `5→3`).
  - Duo Streak formula: `2/2` distinct participants sharing ≥ 1 verified completed activity per day; personal streaks strictly untouched.

### Phase H3 — Contextual Entry Sheets (Task, Quest Project, Habit Duel)
1. **S1 — `TaskShareCollabSheet.tsx`** inside `TaskDetailPage.tsx` & `WorkPage.tsx`:
   - Mode A: Share / Forward (reference card only, no shared progress / no Challenge).
   - Mode B: Invite to Collaborate (Duo 2 / Group 3+, requires explicit Accept, private proof stays `PRIVATE`).
2. **S2 — Jira-Like `SharedQuestProjectPanel` & `QuestProjectTaskModal`** inside `QuestDetailPage.tsx`:
   - Upgrades FE-04C preview into a single `SHARED_PROJECT` (Milestones, Tasks, Assignees, Roles `OWNER | MAINTAINER | MEMBER | VIEWER`, Status transitions `TODO → IN_PROGRESS → IN_REVIEW → DONE`, Due dates, Review/Approval states, Overall progress bar) — zero per-user cloning.
3. **S3 — `HabitDuelStreakSheet.tsx`** inside `HabitsPage.tsx` & Messenger:
   - Habit Duel 1v1 (common start date, genuine `DRAW` supported, separate from 50% Group Streak rule, no Coin wagering).
   - Cooperative Duo Streak (`2/2`) & Group Streak (`ceil(N/2)`).

### Phase H4 — Compatibility & Safe Deprecation Gate
- Keep `/challenges`, `/challenges/duos`, and `/challenges/:challengeId` routes working throughout FE-18H v2 so existing deep links, Notifications, and Messenger cards never break.
- Only in a **subsequent approved cleanup checkpoint** — after all replacement flows, deep links, and Playwright E2E regression tests pass — may deprecated standalone `/challenges` entry points be retired or redirected.

---

## 2. Mandatory Quality Gates for FE-18H v2

1. `npm run typecheck` (0 errors)
2. `npm run lint` (0 errors, 0 warnings)
3. `npm run build` (clean + 32/32 Fox Gate I SHA-256 verified)
4. Full Vitest suite (`100%` pass including new tests for: `ceil(N/2)` Group Streak `3→2, 4→2, 5→3`, `2/2` Duo Streak, Verified Activity Sharing anti-duplicate & non-qualifying message rejection, Jira-like `SHARED_PROJECT` role/review transitions, Habit Duel `DRAW` & common start date, and Fast `1.5–2s` Fox Overlay dedupe/queue/reduced-motion)
5. Playwright E2E across all 6 responsive viewports (`1440×900` → `375×812`) with zero horizontal overflow.
