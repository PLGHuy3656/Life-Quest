# LIFEQUEST — FE-18F: FINAL APPROVED PRODUCT RULES

**Date:** 2026-11-29  
**Status:** `APPROVED PRODUCT BASELINE` (Supersedes provisional MVP proposals in FE-18F v1)  
**Scope:** Documentation only — zero React/Backend/Prisma/Docker/Fox Gate I/Git changes.

---

## 1. Quest Collaboration — Jira-Like `SHARED_PROJECT` (Replaces `SHARED_TEMPLATE_COPIES`)

- **Core Rule:** A collaborative Quest is a **single shared project** (`mode: 'SHARED_PROJECT'`), **never** cloned per user.
- **Project Entities & Capabilities:**
  - **Milestones (Epics/Phases):** Ordered checkpoints belonging to the shared Quest Project.
  - **Tasks (Issues):** Actionable work items linked to the project / milestone, each with:
    - `assigneeId` (assigned member)
    - `status` transitions (`TODO → IN_PROGRESS → IN_REVIEW → DONE`, plus `BLOCKED` / `CANCELLED`)
    - `dueDate` & priority
    - `reviewState` / approval (`NONE | PENDING_REVIEW | APPROVED | CHANGES_REQUESTED`) where applicable
  - **Members & Roles:** `OWNER` (full project control), `MAINTAINER` (manage tasks/milestones/review), `MEMBER` (execute assigned tasks & submit for review), `VIEWER` (read-only authorized summary).
  - **Overall Progress:** Calculated authoritatively from the shared project's tasks & milestones (never duplicated per-user copies).
- **Distinction from Existing Backend Models (`backend/prisma/schema.prisma`):**
  - Existing Backend `Goal` (`schema.prisma:215`) and `Quest` (`schema.prisma:249`) are strictly **single-owner** (`userId` FK).
  - A **Quest Project (`QuestProject`)** requires new Backend models: `QuestProject`, `QuestProjectMember(projectId, userId, role, status)`, `QuestProjectMilestone`, `QuestProjectTask(assigneeId, status, reviewStatus, dueAt)`, and `QuestProjectActivityLog`.

---

## 2. Group Streak — 50% Participation via Verified Activity Sharing

- **Applies to:** Group conversations with `activeEligibleMembers >= 3`.
- **Formula:**
  $$\text{requiredMembers} = \lceil \text{activeEligibleMembers} / 2 \rceil$$
  - Group size `3` → `2` distinct members required
  - Group size `4` → `2` distinct members required
  - Group size `5` → `3` distinct members required
  - Group size `6` → `3` distinct members required
- **Qualification Rule:**
  - Each qualifying member must share **at least one verified completed Task, Habit, or Quest** into the group chat during that business day.
  - Counts **distinct qualifying members**, NOT message count or activity count.
  - One member can qualify **at most once per business day** (sharing 5 completed tasks in one day still counts as `1` member).
  - **Group Timezone & Day Boundary:** Explicit consistent group timezone (default `Asia/Ho_Chi_Minh`, `00:00–23:59:59`).
  - **Co-op Default:** Group Streak is cooperative (no default leaderboard). No Group Streak Freeze or Recovery in this baseline.

---

## 3. Duo Streak — Both Participants (`2/2`) via Verified Activity Sharing

- **Applies to:** 1:1 Direct conversations between 2 accepted participants.
- **Formula:** Required participation = **`2/2`** (both participants must qualify on that business day).
- **Qualification Rule:**
  - Each participant must share **at least one verified completed Task, Habit, or Quest** into the 1:1 chat during that business day.
  - **Personal activity streaks remain completely independent** (never mutated by chat shares or demo previews).
  - **No check-in without a verified completed activity** — ordinary chat messages NEVER count.
  - **No duplicate daily qualification** per `(userId, conversationId, businessDayKey)`.

---

## 4. Verified Activity Sharing Contract (Anti-Cheat & Privacy)

### Strict 4-Way Message Type Separation in Messenger
| Message Kind | Description | Counts Toward Social Streak? |
| :--- | :--- | :--- |
| **1. Ordinary Message** | Plain text, emoji, or casual photo | **NO** |
| **2. Forwarded Activity** | Sharing/forwarding an uncompleted Task/Quest reference (view/copy only) | **NO** |
| **3. Shared Completed Activity** | Sharing a **server-verified completed** Task, Habit, or Quest card into chat | **YES** (idempotent 1/member/day) |
| **4. Collaboration Invitation** | Inviting to Task/Quest Project or Habit Duel (`PENDING → ACCEPTED/DECLINED`) | **NO** |

### Proposed `SharedCompletedActivityEvent` Contract
```ts
export interface SharedCompletedActivityEvent {
  eventId: string                // Stable unique event ID
  sourceActivityId: string       // Backend QuestExecution / Habit / ProjectTask ID
  sourceType: 'TASK' | 'HABIT' | 'QUEST'
  ownerUserId: string            // Must match authenticated sender & activity owner
  conversationId: string         // Target 1:1 or Group conversation
  completionVerified: boolean    // Computed SERVER-SIDE ONLY (never trust client completed=true!)
  completedAt: string            // Server-verified completion timestamp
  businessDayKey: string         // YYYY-MM-DD in conversation/group timezone
  visibility: 'CONVERSATION_MEMBERS_ONLY'
  idempotencyKey: string         // Unique per (conversationId, ownerUserId, businessDayKey, sourceActivityId)
  publicSummaryTitle: string     // Sanitized summary; never leaks private notes or PRIVATE proof photos
}
```
- **Security Invariant:** Backend MUST verify `ownerUserId === activity.userId && activity.status === 'COMPLETED' && completedAt within businessDayKey` before emitting/accepting a `SharedCompletedActivityEvent`. **Never trust a client-supplied `completed=true` flag.**
- **Privacy Invariant:** Private Task/Quest notes and `QuestProof` images (`visibility = PRIVATE`) are NEVER auto-attached when sharing a completed activity.

---

## 5. Habit Duel (Competitive 1v1 — Separate from Social Streaks)

- **Separate Domain:** Competitive **Habit Duel 1v1** is strictly distinct from cooperative Duo/Group Streaks.
- **Rules:**
  - Measures qualifying days **strictly from `commonStartDate` onward** (never compares historical streaks from before the duel).
  - **Genuine `DRAW` permitted** when both participants finish with equal qualifying days/score (requires updating Backend `challengeJobs.js:70-73` which currently breaks ties by `joinedAt ASC`).
  - **Do NOT apply the 50% Group Streak rule** to Habit Duel.
  - **Zero Coin wagering / zero punitive deductions.**

---

## 6. Fast Fox Event Overlay (`1.5–2s` Default)

- **Default Target Duration:** **`1.5–2.0 seconds`** (`1500ms–2000ms`) so celebrations feel snappy and never block user flow.
- **Verified Gate I/G1/G3 Clips:**
  - **Invitation Accepted:** `CHALLENGE_ACCEPTED` (`challenge_accept`)
  - **Streak Maintained:** `STREAK_UPDATED` / `GROUP_STREAK_ACTIVE` / `STREAK_MILESTONE` (`streak_active` / `group_streak_active` / `streak_cheer`)
  - **Streak Lost:** `STREAK_LOST` / `GROUP_STREAK_LOST` (`streak_lost` / `group_streak_lost`)
- **Hard Requirements:** Always skippable (`Skip` button + `Escape` + backdrop click), non-blocking navigation, exactly-once deduplication by `eventId`, FIFO queue, static `FoxStage` fallback under `prefers-reduced-motion`, and strict **one-WebGL-context policy** (suspends background `FoxCanvas` while open).
