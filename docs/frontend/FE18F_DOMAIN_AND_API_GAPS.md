# LIFEQUEST — FE-18F: DOMAIN MODELS & BACKEND API GAPS

**Date:** 2026-11-29  
**Classification Legend:**
- `[VERIFIED]` — Implemented and audited in current Frontend or Backend source
- `[PROPOSAL]` — UI-facing TypeScript domain model proposed for FE-18H
- `[MOCK]` — Local Zustand demo behavior only until Backend API exists
- `[DECISION PENDING]` — Product rule requiring final human approval before Backend implementation

---

## 1. Proposed UI-Facing Domain Entities

### A. `CollaborationInvitation` `[PROPOSAL]`
Unified invitation envelope shared by Task Collaboration, Quest Collaboration, Habit Duel, and Duo/Group Streak, while preserving distinct `domainKind` semantics.
- **Required Fields:** `id` (stable UUID/demo ID), `domainKind: 'TASK_COLLAB' | 'QUEST_COLLAB' | 'HABIT_DUEL' | 'DUO_STREAK' | 'GROUP_STREAK'`, `targetEntityId`, `inviterId`, `inviteeIds: string[]`, `conversationId?: string`, `status: 'DRAFT' | 'SENT' | 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED'`, `previewTitle`, `previewSummary`, `startAt`, `endAt?`, `expiresAt?`, `source: 'DEMO' | 'LIVE'`.
- **Frontend Compatibility:** Maps directly onto `challengesStore.ts` (`acceptInvite`, `declineInvite`, `cancelChallenge`, `ChallengeActionResult`), `messengerStore.ts` (`appendChallengeCardMessage`), and `notificationsStore.ts` (`challengeId`).
- **Existing Backend Contract:** Partial — `DuoMember` (`INVITED | ACCEPTED | DECLINED | LEFT`) + 48h expiry in `duoJobs.js`; `ChallengeMember` (`INVITED | ACCEPTED | DECLINED | LEFT | COMPLETED`) without expiry job. No unified `Invitation` table.
- **Missing API:** `POST /api/v1/invitations`, `POST /api/v1/invitations/:id/accept|decline|cancel`, plus server-side expiry & Messenger card fan-out.
- **Privacy:** Invite preview MUST omit private Task notes, subtasks, and `QuestProof` photos. Blocked users rejected server-side.

### B. `TaskCollaboration` `[PROPOSAL]`
- **Required Fields:** `id`, `sourceTaskId`, `mode: 'DUO' | 'GROUP'`, `title`, `ownerId`, `participants: CollabParticipant[]` (only `ACCEPTED` members active), `status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'`, `conversationId?`, `aggregateCompletedCount`, `totalParticipants`, `source: 'DEMO'`.
- **Distinction from Share/Forward:** A `TaskShareRef` (Share/Forward) carries `{ taskId, title, summary, allowCopy: true }` and **never** instantiates a `TaskCollaboration` or `Challenge`.
- **Existing Backend Contract:** **NONE** (`Quest` in `schema.prisma:249` is strictly single-owner `userId`).
- **Missing API:** `POST /api/v1/tasks/:id/share`, `POST /api/v1/tasks/:id/collaborations`, `GET /api/v1/collaborations/tasks/:id`.
- **Privacy:** Only aggregate completion state (`Hoàn thành` / `Đang làm`) visible to peers; private proof photos stay `PRIVATE` unless explicitly shared.

### C. `QuestCollaboration` `[PROPOSAL]`
- **Required Fields:** `id`, `sourceGoalId`, `title`, `mode: 'SHARED_TEMPLATE_COPIES' | 'SHARED_SINGLE_STATE'`, `ownerId`, `participants: QuestCollabParticipant[]`, `milestonesSummary: Array<{ milestoneId, title, completedByCount, totalParticipants }>`, `allowIndividualPrivateProgress: boolean`, `status`, `conversationId?`.
- **Frontend Compatibility:** Directly upgrades existing FE-04C preview scaffolding in `QuestDetailPage.tsx` (`COLLAB_PREVIEW_FRIENDS`, `MEMBER_STATUS_VI`).
- **Existing Backend Contract:** **NONE** (`Goal` & `Milestone` are single-owner in `schema.prisma:215-247`).
- **Missing API:** `POST /api/v1/goals/:id/collaborations`, `GET /api/v1/goals/:id/collaborations`, `POST /api/v1/goals/:id/share`.
- **Product Decision `[DECISION PENDING]`:** Confirm MVP uses `SHARED_TEMPLATE_COPIES` (each accepted member completes their own copy; collaboration aggregates milestone counts) vs `SHARED_SINGLE_STATE`.

### D. `HabitDuel` `[PROPOSAL]`
- **Required Fields:** `id`, `habitTemplateId`, `habitTitle`, `mode: 'HABIT_DUEL_1V1'`, `challengerId`, `opponentId`, `commonStartDate` (`YYYY-MM-DD`, `Asia/Ho_Chi_Minh`), `endDate`, `status: 'UPCOMING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'`, `participants` (each with `duelQualifiedDayKeys: string[]` counted **strictly from `commonStartDate` onward** — never pre-duel history), `outcome: 'WIN' | 'LOSE' | 'DRAW' | 'CANCELLED' | null`, `conversationId?`, `source: 'DEMO'`.
- **Frontend Compatibility:** Reuses `challengesStore.ts` (`COMPETITIVE_DUO`, `qualifiedDayKeys`, `DEMO_BUSINESS_TIMEZONE`, `ChallengeActionResult`).
- **Existing Backend Contract:** Partial — `Challenge` (`/api/v1/challenges`) + `challengeJobs.js`, **but missing:** (1) progress ingestion from `QuestExecution` (`P0`), (2) `commonStartDate` filtering, (3) `DRAW` tie-handling (`challengeJobs.js:70-73` currently breaks ties by `joinedAt ASC`), (4) standalone `Habit` API.
- **Privacy:** Only daily qualification boolean / count from `commonStartDate` is shared — never personal habit logs outside the duel window.

### E. `SocialStreak` `[PROPOSAL]`
- **Required Fields:** `id`, `kind: 'DUO_STREAK' | 'GROUP_STREAK'`, `linkedEntityId`, `conversationId?`, `currentDays`, `longestDays`, `state: 'NOT_STARTED' | 'ACTIVE' | 'MAINTAINED_TODAY' | 'AT_RISK' | 'BROKEN' | 'MILESTONE_REACHED'`, `timezone: 'Asia/Ho_Chi_Minh'`, `evaluatedDayKeys: string[]`, `isProvisional: boolean`, `freezeSupported: false`, `recoverySupported: false`.
- **Existing Backend Contract:**
  - `DUO_STREAK`: `[VERIFIED]` in `/api/v1/duos` + `duoJobs.js` (requires `lastEvaluatedDate` column fix + `acceptDuoInvitation` status guard).
  - `GROUP_STREAK`: **NONE** in Backend (`[MOCK]` / `PRODUCT RULE — PROVISIONAL` only).
- **Product Decision `[DECISION PENDING]`:** Confirm Group Streak daily rule (100% of active members qualify vs majority threshold) and new-joiner start-day cutoff (recommended: starts qualifying next business day).

### F. `FoxPresentationEvent` `[PROPOSAL]`
- **Required Fields:** `eventId: string` (unique dedupe key), `kind: 'INVITE_ACCEPTED' | 'STREAK_MAINTAINED' | 'STREAK_LOST'`, `foxEventName` (strictly typed `FoxEventName`), `clipId` (strictly verified Gate I/G1/G3 clip), `dialogueVi: string`, `contextTitle?: string`, `conversationId?: string`, `targetRoute?: string`, `autoDismissMs: number`, `createdAt: number`.
- **Existing Backend Contract:** None required — purely Frontend presentation driven by authoritative state transitions.

---

## 2. Consolidated Missing Backend Contracts Summary

| Priority | Missing Backend Contract | Unblocks |
| :--- | :--- | :--- |
| **P0** | `ChallengeProgressEvent` ingestion pipeline (`executionsService.js` → `ChallengeMember.progress`) + `commonStartDate` window guard | Real Habit Duel 1v1 & Challenge progress |
| **P0** | Challenge authorization & `BLOCKED` checks in `challengesService.js` + illegal transition guards | Safe multi-user Challenge/Duel API |
| **P1** | Standalone `Habit` / recurring `QuestSchedule` check-in API wired to `/work/habits` | Live Habit Duel & Duo/Group Streak |
| **P1** | `TaskCollaboration` & `QuestCollaboration` tables + Share/Invite endpoints | Live Task & Quest Collaboration |
| **P1** | `GroupStreak` table & daily cron job (after provisional rule sign-off) | Live Group Streak |
| **P1** | Messenger REST + Socket.IO persistence for Invitation Cards | Cross-account delivery of Messenger cards |
