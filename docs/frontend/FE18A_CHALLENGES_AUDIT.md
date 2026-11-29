# LIFEQUEST — FE-18A: DUO / GROUP CHALLENGES & GROUP STREAK UI READINESS AUDIT

**Date:** 2026-11-28  
**Checkpoint:** `FE-18A` (READ-ONLY / AUDIT ONLY)  
**Main Repository:** `D:\Development\LifeQuest_Repo` (`fix/FE @ ed0ce02` — FE-16C Friends Hub & FE-17C Notifications Center verified committed and pushed; untracked prior audit docs/screenshots preserved untouched)  
**Backend Integration Repo (READ-ONLY):** `D:\Development\LifeQuest_Integration` (`backend/src/modules/duos/*`, `backend/src/modules/challenges/*`, `backend/src/modules/streaks/*`, `backend/src/common/events/registerNotificationListeners.js`)

---

## 1. Source Verification Legend & Honesty Record

- **VERIFIED CODE:** Directly inspected in `D:\Development\LifeQuest_Repo\front-end\src\*` and `D:\Development\LifeQuest_Integration\backend\src\*`.
- **VERIFIED DOCUMENT:** Directly inspected in `docs/frontend/FE16*`, `docs/frontend/FE17*`, and `LifeQuest_Integration/docs/integration/INT02D_NOTIFICATION_API_AND_EVENT_MAPPING.md`.
- **UNVERIFIED / INACCESSIBLE:** External Claude Canvas URLs (`FE-16B`, `FE-17B`) and standalone SRS/ERD PDFs outside the workspace were not directly accessible; no unverified inspection is claimed.

---

## 2. Existing Functionality & Reusable Component Inventory (`fix/FE`)

| Feature / Surface | Source File (`VERIFIED CODE`) | Status | Notes |
| :--- | :--- | :--- | :--- |
| Messenger Challenge Preview Card | `front-end/src/features/messages/ChatTimeline.tsx` (L192–211) | **MOCK** | Renders static embedded `Thử thách Đôi / Nhóm` card (`title`, `goalLabel`, `durationLabel`, `progressLabel`). **No click action, no detail route, no accept/decline.** |
| Messenger Quest Invite Card | `front-end/src/features/messages/ChatTimeline.tsx` (L156–189) | **MOCK** | `Mở mục Quest` navigates to `/work/quests`; `Tham gia (Chờ API)` is disabled. |
| Messenger Streak Preview | `front-end/src/features/messages/ConversationDetailsPanel.tsx` (L122–132) | **MOCK** | Displays static `Chuỗi tình bạn / Chuỗi nhóm • Chờ Streak API (FE-06C)` note only. |
| Friends Hub Challenge Entry | `front-end/src/features/friends/FriendDialogs.tsx` (L198–224) | **MOCK** | `ChallengeInvitePreviewDialog` honestly states FE-18 is pending and links to `/work/quests`. |
| Profile `Thử thách` Button | `front-end/src/features/profile/ProfileBoundaryPage.tsx` (L735–737) | **PARTIAL** | Links to `/work/quests` (no Duo/Group Challenge creation or filtering). |
| Notifications Challenge Items | `front-end/src/stores/notificationsStore.ts` (L214–238, L352–370) | **MOCK** | `duo.invite` & `challenge.completed` open honest `FE18_PENDING` dialog (`NotificationDialogs.tsx`); zero fabricated rewards. |
| Fox V2 Gate I/G1/G3 Runtime | `front-end/src/mascot/foxContract.ts`, `FoxEventMap.ts` | **VERIFIED CODE (READY)** | **All 14 Challenge/Duo/Group/Streak animations exist natively** in approved Gate I assets (see `FE18A_STREAK_AND_FOX_MATRIX.md`). |
| Dedicated `/challenges` Routes | `front-end/src/app/router.tsx` | **MISSING** | No `/challenges`, `/challenges/duos`, or `/challenges/:challengeId` routes exist. |
| Challenges / Duos Store & API | `front-end/src/stores/*`, `front-end/src/services/api/*` | **MISSING** (on `fix/FE`; Backend REST exists in Integration) | No `challengesStore.ts`, `duosApi.ts`, or `challengesApi.ts` on `fix/FE`. |

### Reusable Components Ready for FE-18C
- `FriendsHubPage` 2-row Header + `#FBF7EF` Unified Toolbar + segmented capsule (`FriendsPage.module.css`)
- `FriendDialogs` / `NotificationDialogs` accessible Modal + Mobile Bottom Sheet (`<= 767px`, Escape, focus restoration, `>= 44px` touch targets)
- `useFriendsStore` (friend picker, blocked-user exclusion, independent `sharedGroupNames`)
- `useNotificationsStore` (bidirectional invite sync + `FE18_PENDING` replacement target)
- `FoxCompanionView` / `CompanionProvider.publish(...)` (single-WebGL safe + `FoxStage` fallback)
- `useMessengerStore` (`PREVIEW_CONVERSATIONS` for group picker & chat card deep-links)

---

## 3. Duo Challenge vs. Cooperative Duo Gap Analysis

Backend (`LifeQuest_Integration`) explicitly models **two distinct concepts**:
1. **Cooperative Duo (`/api/v1/duos` — `duosValidation.js`):** 2-person accountability pair (`partnerId`, optional `ruleId`, statuses `PENDING | ACTIVE | COMPLETED | DISBANDED`, daily shared Duo Streak via `duoJobs.js`).
2. **Competitive / Multi-Participant Challenge (`/api/v1/challenges` — `challengesValidation.js`):** Time-boxed objective (`name`, `description`, `conditionType`, `conditionConfig`, `startAt`, `endAt`, optional `rewardConfig`, statuses `UPCOMING | ACTIVE | COMPLETED | CANCELLED`, leaderboard, individual progress, invite/join/leave). A 2-person Challenge functions as a **1v1 Duo Challenge**, while 3+ participants form a **Group Challenge**.

- **Wager / Punitive Mechanics:** Neither Backend validation nor SRS permits Coin wagering or punitive Coin deduction. **Do NOT invent wagering or Coin betting.**
- **Current FE Gap:** 0% of Duo creation, Challenge creation, invitation accept/decline, live comparison, leaderboard, or result archive is implemented on `fix/FE`.

---

## 4. Group Chat vs. Challenge Participants vs. Persistent Social Group

| Entity | Backing Model (`VERIFIED CODE`) | Cardinality & Rules |
| :--- | :--- | :--- |
| **1. Messenger Conversation Group** | `useMessengerStore` (`Conversation` where `type === 'GROUP'`, FE-06A preview; Backend Messaging API pending) | Chat room for messaging & media. Can spawn **0, 1, or many concurrent Challenges**. Never forced 1:1 with a Challenge. |
| **2. Challenge Participants** | Backend `challenges` (`GET /:id/members`, `join`, `leave`, `invite`) | Scoped strictly to one `challengeId`. Roles: Organizer (`creatorId`) + Invited/Joined Members. Membership **does NOT imply friendship**. |
| **3. Persistent Social Group** | **UNVERIFIED / MISSING on Backend** (currently represented only as `sharedGroupNames` UI preview in `friendsStore.ts`) | Do not invent a Backend Social Group CRUD module; treat chat groups as optional entry points for inviting participants into a Challenge. |

---

## 5. UI Architecture Recommendation

| Option | Pros | Cons |
| :--- | :--- | :--- |
| **A. Messenger-Only** | Close to chat | Breaks when a group has multiple concurrent challenges; poor discoverability from Friends/Profile/Notifications; cramped leaderboard on mobile. |
| **B. Challenge Hub Only** | Clean archive & leaderboards | Disconnected from Messenger 1:1 & Group chats where users coordinate. |
| **C. Hybrid: Dedicated `/challenges` Hub + Contextual Messenger Cards/Sheets (Recommended)** | Supports multiple concurrent challenges per group; clean notification deep links (`/challenges/:id`); reuses Friends/Profile/Messenger entry points; **no new top-level nav item required** (entry via Work/Quests tab pill, Friends Hub, Profile, Messenger, Notifications). | Requires 1 shared `useChallengesStore` coordinating Hub + Messenger cards + Notifications. |

**Recommendation:** **Option C (Hybrid)** with smallest coherent route set:
- `/challenges` (All active/upcoming/history Duo & Group Challenges + Invitations tab)
- `/challenges/duos` (Cooperative Duo Streak pairs + 1v1 Duo Challenges)
- `/challenges/:challengeId` (Challenge Detail: Progress, Comparison/Leaderboard, Members, Streak, Result)

---

## 6. UI-Facing Data Models & Privacy Matrix

> **UI-FACING MODELS ONLY** (separated from Backend DTOs; explicit `source: 'LIVE' | 'DEMO'`):
> `UiChallenge`, `UiChallengeParticipant`, `UiChallengeInvitation`, `UiChallengeGroupLink` (optional `conversationId`), `UiChallengeProgress`, `UiChallengeStreak`, `UiChallengeResult`, `UiChallengeActivity`.

### Mandatory Privacy & Permission Rules
- Group/Challenge membership **never** grants `FRIEND` access to private Profile stats, Albums, or Moments.
- Blocked users (`BLOCKED` in `friendsStore`) are excluded from invite pickers and never expose protected content.
- Challenge progress displays **aggregate numeric progress only** (e.g., `5/7 ngày`, `12/15 km`) — never leaks private Task titles, private notes, or `PRIVATE` proof photos.
- Shared challenge photos require explicit opt-in visibility.
- Leaving or being removed from a challenge immediately revokes access to protected group challenge details (`PERMISSION_REVOKED` neutral view).
- Frontend masking is UX only; Backend authorization (`authenticate` + membership checks) remains authoritative.

---

## 7. Implementation Risks & Priority Order (for Future FE-18C)

1. **Shared `useChallengesStore` + Demo Fixtures** (strictly separated from `friendsStore` and `notificationsStore`, linked by stable IDs).
2. **`/challenges` & `/challenges/duos` Hub + Create/Invite Wizard Modal/Sheet** (reusing Friends/Group member pickers without blocked users).
3. **`/challenges/:challengeId` Detail** (Duo 1v1 comparison, Group leaderboard, aggregate progress, Group/Duo Streak card + Fox V2 G3 reaction triggers).
4. **Messenger & Notifications Sync** (make `ChatTimeline` challenge cards clickable → `/challenges/:id`; replace `FE18_PENDING` dialogs in `NotificationsPage` & `FriendDialogs` with live navigation/invite actions).
5. **Responsive & Accessibility QA** (`1440×900` → `375×812`, `>= 44px` mobile touch targets, reduced-motion Fox fallbacks, single-WebGL invariant).
