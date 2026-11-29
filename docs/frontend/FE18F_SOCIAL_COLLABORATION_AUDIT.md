# LIFEQUEST — FE-18F: SOCIAL COLLABORATION & HABIT CHALLENGE AUDIT

**Date:** 2026-11-29  
**Phase:** `FE-18F` (AUDIT + ARCHITECTURE + DESIGN HANDOFF ONLY — Zero React/Backend/Prisma/Docker/Fox Gate I/Git edits)  
**Repository Baseline:** `D:\Development\LifeQuest_Repo` (`fix/FE`, HEAD `ed0ce02` + uncommitted FE-18C/E local work preserved untouched)  
**Backend Reference (READ-ONLY):** `D:\Development\LifeQuest_Integration\backend`

---

## 1. Executive Summary of the Architecture Pivot

The standalone **Challenge Hub** (`/challenges`) + generic **5-Step Challenge Wizard** from FE-18C/E proved functional at the UI/state-machine layer, but created unnecessary friction by detaching social play from where users actually work (Tasks, Quests, Habits, and Messenger).

**Approved New Product Direction:**
1. **Task Collaboration** — contextual `Chia sẻ / Chuyển tiếp` (Share/Forward) vs `Mời đồng hành` (Invite to Collaborate) directly inside Task Create / Task Detail (`/work/tasks/:taskId`).
2. **Quest Collaboration** — Share / Forward / Invite to Collaborate directly inside Quest Create / Quest Detail (`/work/quests/:questId`), building on existing FE-04C collaborative preview scaffolding.
3. **Habit Duel & Duo/Group Streak** — Habit is the **primary competitive challenge source** (`Habit Duel 1v1`, `Cooperative Duo Streak`, `Group Streak`), launched directly from `/work/habits` or Messenger.
4. **Messenger Invitation Cards & Notification Sync** — one unified invitation lifecycle (`DRAFT → SENT → PENDING → ACCEPTED / DECLINED / CANCELLED / EXPIRED`) synchronized bidirectionally between Messenger and Notifications.
5. **Global Full-Screen Fox Event Overlay** — one app-level celebratory/supportive Fox V2 overlay for key moments (`Invitation Accepted`, `Streak Maintained`, `Streak Lost`), respecting the single-WebGL-context policy and `prefers-reduced-motion`.
6. **Compatibility Lock:** Existing `/challenges/*` routes and `challengesStore.ts` remain intact during FE-18F and as compatibility paths until an approved later deprecation.

---

## 2. Actual Existing Code Audit

### A. Task Creation & Task Detail (`WorkPage.tsx`, `TaskDetailPage.tsx`)
- **Verified Code:** `TaskDetailPage.tsx` (`/work/tasks/:taskId`) loads a single-owner `Quest` via `useWorkQuestByIdQuery(taskId)` and renders Overview, Description, Focus Session V1, `TaskEvidenceSection`, Relationships, and Activity metadata.
- **Current Social Actions:** **NONE** — no Share, Forward to Messenger, or Invite to Collaborate button exists in `TaskDetailPage.tsx` or `WorkPage.tsx`.
- **Backend Capability (`backend/prisma/schema.prisma:249-317`):** `Quest` has single `userId` FK. **NO `TaskCollaboration` or `QuestMember` table exists in Backend.** `QuestProof.visibility` defaults to `PRIVATE` (`schema.prisma:369`).

### B. Quest & Milestone Flows (`QuestsPage.tsx`, `QuestDetailPage.tsx`, `questUtils.ts`)
- **Verified Code:** `QuestDetailPage.tsx` (`/work/quests/:questId`) maps to Backend `Goal` + `Milestone[]` + linked `Quest[]`. It already contains FE-04C collaborative preview UI (`COLLAB_PREVIEW_FRIENDS`, `findCollaborativePreviewById`, `MEMBER_STATUS_VI: OWNER | ACCEPTED | PENDING | DECLINED`) clearly labeled `PENDING API`.
- **Backend Capability (`schema.prisma:215-247`):** `Goal` and `Milestone` are strictly single-owner (`Goal.userId`). **NO Backend `GoalMember` / shared milestone endpoint exists.**
- **Recommended MVP Model (Simplest Viable per SRS & ERD):**
  - **Shared Quest Copy / Linked Template (MVP):** Each accepted participant tracks their own private `QuestExecution`s against the same Quest template/milestones, while the Collaboration view aggregates **authorized milestone completion counts only** (`3/5 chặng`) — avoiding destructive multi-writer conflicts on a single `Goal` row and protecting private Task/Proof data.
  - **Single Shared Progress State (Phase 2):** Requires a new `QuestCollaboration` + `SharedMilestoneProgress` Backend service with optimistic locking and explicit edit permissions.

### C. Habit & Streak Flows (`HabitsPage.tsx`, `HabitDetailModal.tsx`)
- **Verified Code:** `HabitsPage.tsx` (`/work/habits`) currently renders `PROTOTYPE_HABITS` with an honest `PROTOTYPE • PENDING API` banner and disabled check-in circles.
- **Backend Capability:** Backend has NO standalone `Habit` table; recurring habits are modeled as `Quest` + `QuestSchedule(scheduleType: RECURRING)` + `QuestExecution` + `StreakRule`/`Streak` (`streaksService.js`, `streakJobs.js`). Cooperative 2-person Duo Streak exists in `/api/v1/duos` + `duoJobs.js`. **NO `HabitDuel` or `GroupStreak` table/endpoint exists yet.**

### D. Quest Race — Phase 2 Expansion Boundary
- **MVP Rule:** Deferred to Phase 2. If/when introduced, participants MUST use the **same Quest template and identical completion criteria**.
- **Forbidden Now:** Do NOT invent numeric difficulty scores or cross-Quest weighting formulas. Do NOT implement Quest Race in FE-18G/H.

### E. Reusable FE-18C/E Assets to Preserve
- `front-end/src/stores/challengesStore.ts` — Hardened typed state machine (`ChallengeActionResult`, illegal transition guards, `COOP_DUO` friendship check, idempotent `qualifiedDayKeys`/`evaluatedDayKeys` in `Asia/Ho_Chi_Minh`).
- `front-end/src/features/challenges/challengePrivacy.ts` — `projectChallengeForViewer`, `GROUP_MEMBER !== FRIEND`, blocked user redaction.
- `front-end/src/features/challenges/challengeFoxBridge.ts` — Typed bridge to all 14 verified Gate I/G1/G3 clips.
- `front-end/src/features/messages/ChatTimeline.tsx` & `ConversationDetailsPanel.tsx` — Embedded challenge cards & `appendChallengeCardMessage` deduplication.
- `front-end/src/features/notifications/NotificationCardRow.tsx` — Bidirectional Accept/Decline sync.

---

## 3. Privacy & Security Verification Matrix

| Rule | Status in FE-18E | Required for FE-18G/H & Backend |
| :--- | :--- | :--- |
| **Share / Forward ≠ Collaboration** | Proposal (new in FE-18F) | Sending a Task/Quest card lets receiver view/save a copy only — never creates shared progress or a Challenge automatically. |
| **Explicit Acceptance Required** | Verified in `challengesStore.ts` | Invitees start as `PENDING` and NEVER appear as active participants until `ACCEPTED`. |
| **Blocking Revokes Access** | Verified in `challengePrivacy.ts` | Blocked users cannot be invited; Duo becomes `BLOCKED_RESTRICTED`; Group redacts blocked identity. **Backend P0 authz required.** |
| **Group Member ≠ Friend** | Verified in `friendsStore.ts` & `challengePrivacy.ts` | Group collaboration/streak never unlocks Friend-only Profile stats, Albums, or Moments. |
| **Private Task/Quest Details Protected** | Verified in UI projections | Invite previews show only title, summary target, and duration — never private notes, subtasks, or `PRIVATE` proof photos. |
| **Proof Photos Never Auto-Shared** | Verified (`QuestProof.visibility = PRIVATE`) | Explicit per-photo consent required before surfacing in any shared feed or chat. |
| **Server-Side Authorization** | **MISSING IN BACKEND (P0)** | Must enforce membership & block checks in Backend before live API wiring. |
