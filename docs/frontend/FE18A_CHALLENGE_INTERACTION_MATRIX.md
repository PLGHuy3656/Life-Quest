# LIFEQUEST — FE-18A: CHALLENGE INTERACTION & NOTIFICATION MATRIX

**Date:** 2026-11-28  
**Baseline:** `fix/FE @ ed0ce02` (READ-ONLY Audit)

---

## 1. Cross-Module Entry & Transition Map

| Flow | Trigger | Current Behavior (`fix/FE`) | Target FE-18 Route / Sheet | Privacy / Permission Guard |
| :--- | :--- | :--- | :--- | :--- |
| **Messenger 1:1 → Duo Challenge** | Action button in `ConversationDetailsPanel` or `MessageComposer` | **MISSING** (no trigger) | Opens `CreateChallengeSheet` pre-filled with 1:1 peer → `/challenges/:id` | Peer must not be `BLOCKED`; friend-only check enforced by Backend |
| **Messenger Group → Group Challenge** | Action button in Group `ConversationDetailsPanel` | **MISSING** | Opens `CreateChallengeSheet` with Group member picker (optional subset) → `/challenges/:id` | Does not force 1:1 lock with chat; members need not be mutual friends |
| **Friends Hub → Invite to Challenge** | Friend card `⋯` → `Mời Thử thách` | Opens `ChallengeInvitePreviewDialog` (FE-18 pending) | Opens `CreateChallengeSheet` pre-selected with friend | Blocked users excluded |
| **Profile → Challenge** | `Thử thách` button on Friend Profile | Navigates to `/work/quests` | Opens `CreateChallengeSheet` pre-selected with friend (or `/challenges?peer=:slug`) | Hidden on `NON_FRIEND` / `BLOCKED` profiles |
| **Challenge → Conversation** | `Mở phòng chat` button on Challenge Detail | **MISSING** | Navigates to `/messages?conv=:conversationId` (only if linked conversation exists) | Never exposes unauthorized group chat |
| **Challenge → Participant Profile** | Click participant avatar/name in Leaderboard/Members | **MISSING** | Navigates to `/profile/:slug` (respects `projectProfileForViewer` privacy) | Non-friend participant sees public/Group-Member projection only |
| **Notification → Challenge Invite** | Click `duo.invite` / `challenge.invite` / `challenge.completed` | Opens `FE18_PENDING` dialog | Navigates to `/challenges/:challengeId` (or inline Accept/Decline in `/notifications`) | Revoked/cancelled challenge shows `PERMISSION_REVOKED` / `MISSING_DELETED` |

---

## 2. Notification Event Mapping (FE-17 ↔ FE-18)

| Challenge Event | Backend `EVENT_TYPES` (`VERIFIED CODE`) | UI-Only Proposed Event | Deduplication Key | Target Route | Reward Rule |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Duo Invitation Received** | **`duo.invite`** (**EXISTS**) | — | `duo-invite:${duoId}` | `/challenges/duos` or `/challenges/:id` | None |
| **Group/Challenge Invitation Received** | **`challenge.invite`** (**EXISTS**) | — | `challenge-invite:${challengeId}` | `/challenges/:challengeId` | None |
| **Duo Invitation Accepted** | **`duo.accepted`** (**EXISTS**) | — | `duo-accepted:${duoId}` | `/challenges/duos` | None |
| **Invitation Declined** | **MISSING** | `ui.challenge.declined` (`DEMO`) | `challenge-declined:${id}` | `/challenges/:id` | None |
| **Challenge Starting Soon** | **MISSING** | `ui.challenge.starting_soon` (`DEMO`) | `challenge-start:${id}` | `/challenges/:id` | None |
| **Progress Milestone** | **MISSING** | `ui.challenge.progress_milestone` (`DEMO`) | `challenge-ms:${id}:${pct}` | `/challenges/:id` | None |
| **Duo / Group Streak At Risk** | Personal **`streak.at_risk`** (**EXISTS**); Group (**MISSING**) | `ui.group_streak.at_risk` (`DEMO`) | `group-streak-risk:${id}:${date}` | `/challenges/:id` | None |
| **Duo / Group Streak Broken** | **`duo.streak_lost`** (**EXISTS**); Group (**MISSING**) | `ui.group_streak.lost` (`DEMO`) | `group-streak-lost:${id}:${date}` | `/challenges/:id` | None |
| **Challenge Completed & Result** | **`challenge.completed`** (**EXISTS**, payload `{ challengeId, rank, rewardXp, rewardCoin }`) | — | `challenge-done:${challengeId}` | `/challenges/:challengeId` | **Display server payload only — NEVER generate XP/Coin in UI!** |
