# LIFEQUEST — FE-18D: CHALLENGE BUSINESS LOGIC & CONTRACT VALIDATION AUDIT

**Date:** 2026-11-29  
**Phase:** `FE-18D` (STRICT READ-ONLY AUDIT — Zero Frontend/Backend/Prisma/Docker/Fox Gate I/Git changes)  
**Frontend Inspected:** `D:\Development\LifeQuest_Repo` (branch `fix/FE`, HEAD `ed0ce02` + local FE-18C files)  
**Backend Inspected (READ-ONLY):** `D:\Development\LifeQuest_Integration\backend` (`prisma/schema.prisma`, `src/modules/challenges/*`, `src/modules/duos/*`, `src/modules/streaks/*`, `src/modules/executions/*`, `src/jobs/*`)  
**External References:** External Claude Canvas (`CK868s2E91d2Qv4dyZSNTQ`) remains `UNVERIFIED / EXTERNAL`. Approved SRS & ERD verified through `backend/prisma/schema.prisma` and `docs/frontend/FE18A_*`, `FE18B_*`, `FE18C_*`.

---

## 1. Executive Summary: Verified Logic vs Demo Logic

| Capability Area | Classification | Authoritative Evidence |
| :--- | :--- | :--- |
| **Challenge CRUD & Invitations** | `PARTIAL` (Backend exists, has P0 authz & transition bugs) | `backend/src/modules/challenges/challengesService.js` |
| **Challenge Progress Calculation** | `UNSUPPORTED` in Backend / `FRONTEND DEMO ONLY` | `ChallengeMember.progress` is initialized to `0` (`challengesRepository.js:77`, `challengesService.js:93`) and read at completion (`challengeJobs.js:65-88`), but **never incremented anywhere in Backend**. |
| **Challenge Completion & Idempotent Rewards** | `SUPPORTED BY BACKEND` (with tie-breaking gap) | `backend/src/jobs/challengeJobs.js:20-190` (`ACTIVE -> COMPLETED` lock + `XpTransaction` / `CoinTransaction` `idempotencyKey`) |
| **Cooperative Duo CRUD & Daily Streak Job** | `SUPPORTED BY BACKEND` (with P1 invite/re-accept bugs) | `backend/src/modules/duos/duosService.js`, `backend/src/jobs/duoJobs.js` |
| **Group Streak (3+ members)** | `FRONTEND DEMO ONLY` (`PRODUCT RULE — PROVISIONAL`) | No `GroupStreak` table or job exists in `backend/prisma/schema.prisma` or `backend/src/jobs/*`. |
| **Personal / Habit Streak & Freeze** | `SUPPORTED BY BACKEND` | `backend/src/modules/streaks/streaksService.js`, `backend/src/jobs/streakJobs.js`, `executionsService.js:331` |
| **Messenger ↔ Challenge Inline Cards** | `FRONTEND DEMO ONLY` | No Backend Messaging tables/routes exist; `ChatTimeline.tsx` & `ConversationDetailsPanel.tsx` read `useChallengesStore`. |
| **Privacy & Block-list Enforcement** | `FRONTEND DEMO ONLY` (Backend P0 gap!) | `challengePrivacy.ts` filters/redacts in UI, but Backend `challengesService.js` performs **zero** membership or block checks on reads/invites/joins. |

---

## 2. Actual Backend Contract Coverage

### A. `/api/v1/challenges` (`challengesService.js`, `challengesValidation.js`, `challengeJobs.js`)
- **Models:** `Challenge` (`UPCOMING | ACTIVE | COMPLETED | CANCELLED`) and `ChallengeMember` (`INVITED | ACCEPTED | DECLINED | LEFT | COMPLETED`).
- **Implemented:** List, Create (always `UPCOMING`, creator auto-`ACCEPTED`), Get by ID, Update (creator only), Cancel (`DELETE` → `CANCELLED`), Join, Leave, Members, Leaderboard (`orderBy: [{ progress: 'desc' }, { joinedAt: 'asc' }]`), My Progress, Invite, Accept, Decline, Cron Job (`UPCOMING -> ACTIVE` at `startAt`, `ACTIVE -> COMPLETED` at `endAt` with idempotent XP/Coin grants).
- **Missing / Broken:**
  1. Zero progress ingestion from `Quest`, `QuestExecution`, `FocusSession`, or `Milestone`.
  2. No `conditionType` enum validation (`challengesValidation.js:18` accepts any string up to 50 chars).
  3. No `conversationId` or `groupId` linkage on `Challenge`.
  4. No `DRAW` / shared rank logic (ties broken strictly by `joinedAt ASC`).

### B. `/api/v1/duos` (`duosService.js`, `duoJobs.js`)
- **Models:** `Duo` (`PENDING | ACTIVE | COMPLETED | DISBANDED`, optional `ruleId` FK to `StreakRule`, `currentStreak`, `longestStreak`) and `DuoMember` (`INVITED | ACCEPTED | DECLINED | LEFT`).
- **Implemented:** Create Duo (strictly requires `ACCEPTED` `Friendship`), Get by ID (member-only check!), Accept (`PENDING -> ACTIVE`), Reject (`DISBANDED`), Leave (`DISBANDED`), Cron Job (48h invite expiry → `DISBANDED`; daily qualification check at `Asia/Ho_Chi_Minh`; emits `duo.streak_lost`).

---

## 3. Duo vs Group Permission & Eligibility Matrix

| Action / Rule | Cooperative Duo (Backend `/duos`) | Competitive Duo 1v1 (Backend `/challenges`) | Group Challenge 3+ (Backend `/challenges`) | FE-18C Demo Store |
| :--- | :--- | :--- | :--- | :--- |
| **Requires `ACCEPTED` Friendship** | **YES** (`duosService.js:19-22`) | **NO** (unvalidated in BE) | **NO** (`GROUP_MEMBER !== FRIEND`) | Wizard enforces for Duo; **store only checks `!== BLOCKED` (P1 gap)** |
| **Blocked user excluded** | Implicit via `friendship.status === 'ACCEPTED'` | **NO (P0 BE gap)** | **NO (P0 BE gap)** | Enforced in Wizard & `challengePrivacy.ts` |
| **Max/Min participants** | 2 intended (`invitePartner` lacks cap!) | No cap in BE | No cap in BE | Duo = 1 peer; Group = `>= 2` peers |
| **Multiple challenges per chat group** | N/A (1:1) | Supported in FE (`conversationId`) | Supported in FE (`conv-group-run` has 2) | Independent `viewerMembership` per challenge |
| **Read detail / leaderboard** | Member-only (`duosService.js:42-45`) | **PUBLIC TO ANY AUTH USER (P0 BE gap)** | **PUBLIC TO ANY AUTH USER (P0 BE gap)** | `projectChallengeForViewer` enforces local access |
| **Cancel challenge** | Disbands on Leave/Reject | Creator only (`challengesService.js:66`) | Creator only (`challengesService.js:66`) | `isViewerOrganizer` only |

---

## 4. Progress & Fairness Audit

1. **How progress is calculated:**
   - **Backend:** Not implemented for `Challenge`. For `Duo`, `duoJobs.js:7-37` checks either `Streak.lastQualifiedDate >= yesterdayDateOnly` (if `ruleId` set) OR **any** `QuestExecution` with `status = 'COMPLETED'` in `[yesterdayStartUtc, todayStartUtc)`.
   - **Frontend Demo:** `challengesStore.ts:recordDemoCheckIn` increments `currentValue` by `+25` (`FOCUS_MINUTES`) or `+1` (`TASK_COUNT`/`STREAK_DAYS`).
2. **Anti-inflation & duplicate-counting risks:**
   - **Trivial Task inflation (Backend Duo + Future Challenge):** Creating and completing 10 trivial 1-second `SIMPLE` tasks would count 10 times unless Backend enforces minimum duration/proof/linked-rule filters.
   - **Duplicate check-in (Frontend FE-18C):** `recordDemoCheckIn` allows clicking "Ghi nhận hôm nay (Demo)" repeatedly on the same day, incrementing `currentValue` multiple times on `STREAK_DAYS` challenges even though `qualifiedToday` is already `true` (**P1 FE bug**).
   - **Post-deadline & post-finalization:** Backend `challengeJobs.js:52-62` atomically locks `ACTIVE -> COMPLETED` before computing `finalScore`, preventing post-finalization score mutation if an ingestion pipeline checks `challenge.status === 'ACTIVE' && completedAt <= challenge.endAt`.
   - **Tie-breaking mismatch:** Backend `challengeJobs.js:70-73` breaks ties by `joinedAt ASC` (never produces a `DRAW`). Frontend models `outcome: 'DRAW'`. Product rule decision required before integration.

---

## 5. Cross-Module Event Synchronization Findings

| Transition | Authoritative Store (FE-18C) | Synced Targets | Findings / Gaps |
| :--- | :--- | :--- | :--- |
| **Create Challenge** | `useChallengesStore` | `useNotificationsStore` (pushes DEMO notif) | **Gap (P1):** Does NOT append an inline `CHALLENGE` message card to `useMessengerStore` when `conversationId` is set (only visible in `ConversationDetailsPanel`). |
| **Accept Invite** | `useChallengesStore` | `useNotificationsStore` + `ChatTimeline` (reads store) | Consistent; **Gap (P1):** `acceptInvite` does not block accepting a `CANCELLED`/`COMPLETED` challenge. |
| **Decline Invite** | `useChallengesStore` | `ChatTimeline` + `NotificationCardRow` (reads store) | Consistent. |
| **Leave / Cancel** | `useChallengesStore` | `ChallengeDetailPage` (`PERMISSION_REVOKED`) | **Gap (P1):** Does not emit/update notification state or clear stale invite cards in `useNotificationsStore`. |
| **Fox V2 Reaction** | `challengeFoxBridge.ts` → `CompanionProvider.publish` | 3D `FoxCompanionView` / `FoxStage` | **VERIFIED SAFE:** Pure presentation; Fox animations never mutate store state or decide business outcomes. |

---

## 6. Privacy & Security Risks

| Severity | Layer | Finding |
| :--- | :--- | :--- |
| **P0** | Backend | `challengesService.js` (`getChallengeById`, `getChallengeMembers`, `getLeaderboard`, `joinChallenge`, `inviteMember`) lacks membership authorization and `BLOCKED` relationship checks. Any authenticated user can enumerate/join any challenge UUID. |
| **P0** | Backend | `ChallengeMember.progress` has no server-side ingestion pipeline; trusting any client-submitted progress would be trivially forgeable. |
| **P1** | Frontend | `/challenges` & `/challenges/:challengeId` render DEMO fixtures even for unauthenticated guests (`ProtectedRoute mode="workspace"`), unlike `/notifications` which enforces a strict guest guard. |
| **P1** | Frontend | `challengePrivacy.ts` correctly strips private Task/Quest titles and redacts blocked group members, but **server-side projection is mandatory** before live API wiring. |

---

## 7. Prioritized P0 / P1 Issues & Recommended Fixes for FE-18E

### P0 (Must resolve before Backend Integration / Production)
1. **Backend Progress Ingestion Pipeline:** Implement server-side event listener on `QuestExecution` completion (`executionsService.js`) to atomically increment `ChallengeMember.progress` ONLY for `ACTIVE` challenges within `[startAt, endAt]` with idempotency key per `(challengeId, executionId)`.
2. **Backend Challenge Authorization & Block Enforcement:** Enforce member-only access on `GET /challenges/:id`, `/members`, `/leaderboard`; restrict `inviteMember` to creator + non-blocked targets + non-terminal status; prevent `joinChallenge` on private/invite-only challenges without `INVITED` status.
3. **Backend Illegal State Transition Guards:** Block `acceptInvitation` on `CANCELLED`/`COMPLETED` challenges; block `updateChallenge` from reopening terminal states; block `deleteChallenge` on `COMPLETED` challenges; block `acceptDuoInvitation` on `DISBANDED` duos.

### P1 (Recommended for FE-18E Frontend Hardening)
1. **Guard illegal transitions in `challengesStore.ts`:** Reject `acceptInvite` when `status` is `CANCELLED`/`COMPLETED`/`EXPIRED`; reject `cancelChallenge` on `COMPLETED`; reject `completeChallengeDemo` on `CANCELLED`/`COMPLETED`.
2. **Fix `createChallenge` initial status & Duo friendship check:** Set `status: 'UPCOMING'` when `startAt > today` (matching Backend); enforce `relation === 'FRIEND'` in store for `COOP_DUO`; prevent duplicate active/pending Duo invites to the same partner.
3. **Prevent duplicate same-day demo check-ins on `STREAK_DAYS`:** In `recordDemoCheckIn`, if `conditionType === 'STREAK_DAYS' && self.qualifiedToday`, return early with honest feedback (`Bạn đã điểm danh hôm nay rồi`).
4. **Emit Messenger inline card on `createChallenge`:** When `draft.conversationId` is selected, append a `CHALLENGE` message to `useMessengerStore` so the timeline immediately shows the new invite card.
5. **Add Guest Isolation or clear Preview Banner on `/challenges`:** Align guest policy with `/notifications` before live API integration.
6. **Repair pre-existing test drift (`PlayerStatsRail.test.tsx`, `DashboardPage.test.tsx`):** Update stale `player-stat-level` / reduced-motion selectors in a dedicated cleanup task so full-repo `vitest run` reaches 100% pass.
