# LIFEQUEST — FE-18A: STREAK RULES & FOX V2 ANIMATION MATRIX

**Date:** 2026-11-28  
**Verified Sources:** `front-end/src/mascot/foxContract.ts`, `front-end/src/mascot/FoxEventMap.ts`, `LifeQuest_Integration/backend/src/modules/streaks/*`, `duos/*`, `registerNotificationListeners.js`

---

## 1. Streak Rules Audit & Unresolved Product Decisions

| Rule Dimension | Personal Streak (`VERIFIED CODE`) | Friend / Duo Streak (`VERIFIED CODE`) | Group Streak (3+ Members) |
| :--- | :--- | :--- | :--- |
| **Backend Support** | **EXISTS** (`streaks` + `streakRules` + `streakJobs.js`) | **EXISTS** (`duos` + `duoJobs.js`, emits `duo.streak_lost`) | **MISSING on Backend** (UI preview only until schema added) |
| **Daily Qualifying Action** | Completing qualifying task/habit matching `ruleId` | Both accepted Duo members qualify on the same day | **PRODUCT DECISION REQUIRED:** Must 100% of members qualify daily, or a threshold (e.g., >= 75%)? |
| **Day Boundary & Timezone** | User `timezone` (`Asia/Ho_Chi_Minh` default) / `todayStartUtc` in jobs | Daily job `updatedAt >= todayStartUtc` | **PRODUCT DECISION REQUIRED:** Organizer timezone vs. UTC midnight vs. member-local grace window? |
| **Grace Period / Streak Freeze** | **EXISTS** (`STREAK_FREEZE` item auto-consumed → `streak.frozen`) | **PRODUCT DECISION REQUIRED:** Can one member's Freeze protect a Duo Streak? | **PRODUCT DECISION REQUIRED:** Shared team Freeze or individual Freeze? |
| **Joining Midway / Leaving** | N/A | `POST /duos/:id/leave` disbands Duo | **PRODUCT DECISION REQUIRED:** Does a mid-challenge joiner reset or inherit Group Streak? Does a leaver break it? |
| **Broken / Restored** | Resets `currentCount = 0` (`streak.lost`); restore not implemented | Resets to `0` (`duo.streak_lost`); restore not implemented | **PRODUCT DECISION REQUIRED:** Is paid/earned Streak Restore supported? (Do NOT show Restore UI unless approved.) |
| **Milestones** | `[3, 7, 14, 30, 60, 100, 365]` (`streaksService.js`) | **PRODUCT DECISION REQUIRED** (can mirror personal milestones) | **PRODUCT DECISION REQUIRED** |

### UI Streak States Required for FE-18B / FE-18C
1. `NOT_STARTED` (0 days, neutral ember outline)
2. `ACTIVE` (flame lit, count `N ngày`)
3. `MAINTAINED_TODAY` (checkmark + bright flame)
4. `AT_RISK` (amber pulse + remaining hours warning)
5. `FROZEN` (ice-teal shield — Personal/supported only)
6. `BROKEN` (extinguished ember + encouraging restart CTA, never shaming)
7. `MILESTONE_REACHED` (gold badge + Fox cheer)

---

## 2. Approved Fox V2 Gate I / G1 / G3 Animation Compatibility Matrix

> **KEY FINDING:** **ZERO missing Fox V2 animation clips!** Every single requested Challenge, Duo, Group, Flame, and Lightning/Streak-Lost animation already exists natively in approved Gate I runtime assets (`foxContract.ts` + `FoxEventMap.ts`). **No new mascot asset handoff is required, and Gate I files must NOT be modified.**

| Desired Experience | Exact Approved Clip ID (`foxContract.ts`) | Exact Triggering Event (`FoxEventMap.ts`) | Duration / Loop | Reduced-Motion Behavior (`VERIFIED CODE`) | Visual Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Challenge Invitation** | `challenge_invite` | `CHALLENGE_INVITED` | 72f (3.0s) / one-shot | Standard (low motion) | Ears perk, energy-ring token over raised paw, cheeky smile |
| **Challenge Accepted** | `challenge_accept` | `CHALLENGE_ACCEPTED` | 60f (2.5s) / one-shot | Standard (low motion) | Paws clench, confident stomp-step, ready aura |
| **Countdown / Start** | `challenge_start` | `CHALLENGE_STARTED` | 84f (3.5s) / one-shot | `mood: proud (2.5s)` | 3 countdown pulses (`payload.countdown`) + launch hop |
| **Duo Celebration** | `duo_celebrate` / `duo_celebrate_mirror` | `DUO_CELEBRATION` | 96f (4.0s) / one-shot | `mood: happy (2.5s)` | High-five celebration (works solo or mirrored duo) |
| **Group Victory** | `group_victory` | `GROUP_VICTORY` | 120f (5.0s) / one-shot | `mood: happy (3.0s)` | Group dance with orbiting team emblems (`payload.members`) |
| **Team Encouragement** | `team_encourage` | `TEAM_ENCOURAGEMENT` | 84f (3.5s) / one-shot | Standard | Paw over heart, reassuring nod, connection hearts |
| **Victory (1v1 / Rank #1)** | `challenge_win` | `CHALLENGE_WON` | 108f (4.5s) / one-shot | `mood: proud (3.0s)` | Floating trophy, golden starburst, confetti, victory aura |
| **Defeat (Encouraging)** | `challenge_lose` | `CHALLENGE_LOST` | 96f (4.0s) / one-shot | Standard | Brief disappointment then determined motivation spark (never shaming) |
| **Draw** | `challenge_draw` | `CHALLENGE_DRAW` | 84f (3.5s) / one-shot | Standard | Equal emblems, shrug, friendly paw |
| **Fox Holding Flame (Active Streak)** | `streak_active` | `STREAK_UPDATED` | 96f (4.0s) / **loop** | Keeps flame visible | Fox holds tier-colored streak flame in left paw while idle |
| **Active Group Streak** | `group_streak_active` → `streak_active` | `GROUP_STREAK_ACTIVE` | 84f (3.5s) → loop | Instant `streak-on` + `mood: proud` | Raises flame + team-linked ember arcs |
| **Streak Milestone Cheer** | `streak_cheer` | `STREAK_MILESTONE` | 85f (3.5s) / one-shot | `mood: happy (2.0s)` | Updates flame tier + cheer flare |
| **Lightning Strike / Flame Extinguished** | `streak_lost` | `STREAK_LOST` (alias `social.group_streak_broken`) | 123f (5.1s) / one-shot | Flame fades gently + `mood: sad (3.0s)` | **Lightning hits the flame, temporary char overlay, flame goes out** |
| **Group Streak Lost (Soft Smoke)** | `group_streak_lost` | `GROUP_STREAK_LOST` | 108f (4.5s) / one-shot | `streak-off` + `mood: sad (3.0s)` | Flame destabilizes, Fox shields it, linked flames fade, soft smoke (no lightning) |
