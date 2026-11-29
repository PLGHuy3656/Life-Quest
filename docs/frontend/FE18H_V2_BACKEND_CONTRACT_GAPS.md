# LIFEQUEST — FE-18H v2: BACKEND CONTRACT GAPS & HANDOFF RECOMMENDATIONS

**Date:** 2026-11-29  
**Backend Workspace Audited (READ-ONLY):** `D:\Development\LifeQuest_Integration\backend`  
**Purpose:** Exact contract gaps between the implemented FE-18H v2 Frontend models and the current Backend Prisma schema & services.

---

## 1. Critical Trust & Security Boundaries (P0 Before Live Wiring)

1. **Server-Side Verification of `SharedCompletedActivityEvent`:**
   - **Never trust a client-supplied `completed=true` flag.**
   - Backend MUST expose `POST /api/v1/conversations/:conversationId/shared-completions` accepting `{ sourceActivityId, sourceType }` and verifying server-side:
     - Sender is an active eligible member of `conversationId` and not blocked.
     - `sourceActivityId` belongs to `senderId` and has `status === 'COMPLETED'`.
     - `completedAt` falls inside the conversation's current `businessDayKey` (`Asia/Ho_Chi_Minh` or group timezone).
     - Enforces unique idempotency per `(conversationId, ownerUserId, businessDayKey)` for streak qualification (1/member/day).
     - Returns sanitized `publicSummaryTitle` only — **never** attaches `QuestProof` images with `visibility = PRIVATE`.
2. **Backend `/api/v1/challenges` Authorization & State Machine P0 Fixes:**
   - Add member-only & `BLOCKED` checks to `getChallengeById`, `getChallengeMembers`, `getLeaderboard`, `joinChallenge`, and `inviteMember` in `challengesService.js`.
   - Block illegal transitions (`acceptInvitation` after `CANCELLED`/`COMPLETED`, `inviteMember` overwriting `ACCEPTED → INVITED`, `updateChallenge` reopening terminal states).
   - Add `ChallengeProgressEvent` ingestion from `executionsService.completeExecution` with `commonStartDate <= completedAt <= endDate` and idempotency key per `(challengeId, executionId)`.
   - Support genuine **`DRAW`** tie outcomes in `challengeJobs.js:70-73` (currently breaks ties by `joinedAt ASC`).

---

## 2. Missing Backend Models & APIs (P1)

| Domain | Required Prisma Models | Required REST / Realtime Endpoints |
| :--- | :--- | :--- |
| **Jira-Like Shared Quest Project** | `QuestProject`, `QuestProjectMember(role: OWNER\|MAINTAINER\|MEMBER\|VIEWER, status)`, `QuestProjectMilestone`, `QuestProjectTask(assigneeId, status: TODO\|IN_PROGRESS\|REVIEW\|DONE, approvedByUserId, dueAt)` | `POST/GET /api/v1/quest-projects`, `PATCH /api/v1/quest-projects/:id/tasks/:taskId` (server-enforced role gate: only `OWNER`/`MAINTAINER` may approve `REVIEW → DONE`), `DELETE /api/v1/quest-projects/:id/members/:userId` (revocation) |
| **Task Share vs Collaboration** | `TaskCollaboration`, `TaskCollabMember` | `POST /api/v1/tasks/:id/share` (read-only reference), `POST /api/v1/tasks/:id/collaborations` (Duo/Group invite requiring explicit accept) |
| **Duo (`2/2`) & Group (`ceil(N/2)`) Social Streak** | `SocialStreak`, `SocialStreakDayRecord(businessDayKey, eligibleMemberIds, requiredCount, qualifiedMemberIds, maintained)` + `Duo.lastEvaluatedDate` | `GET /api/v1/conversations/:id/social-streak`, daily cron job evaluating `2/2` (Duo) and `Math.ceil(activeEligibleMembers / 2)` (Group) without rewriting past history on membership changes |
| **Standalone Habit API** | Wire recurring `QuestSchedule` or dedicated `Habit` / `HabitCheckIn` | `GET /api/v1/habits`, `POST /api/v1/habits/:id/check-in` |
| **Messenger Persistence** | `Conversation`, `ConversationMember`, `Message(kind, payloadJson)` | REST + Socket.IO delivery for `TASK_SHARE_REF`, `COLLAB_INVITE`, `HABIT_DUEL_INVITE`, `SHARED_COMPLETED_ACTIVITY`, and `DUEL_RESULT` cards |
