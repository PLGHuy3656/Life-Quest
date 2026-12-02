# Group Quest Assignment & Role-Based Access Control (RBAC) Report

## 1. Root Causes Identified
1. **No Authoritative Task Assignment:** `Quest` lacked `assigneeUserId`; `respondGroupQuest` created one isolated dummy quest per participant instead of assigning canonical shared Tasks belonging to the shared `Goal`.
2. **Incomplete Member Read Access:** `getAuthorizedSharedGoal` only exposed `myTasks` instead of all shared Milestones, all shared Tasks, assignee identities, and authoritative shared/milestone/member progress.
3. **Missing RBAC & Role Lifecycle:** No `MANAGER` role, no backend RBAC enforcement in `goalsService`/`milestonesService`/`questsService`/`executionsService`, and no owner role management or atomic ownership transfer.

## 2. Shared Work Model & Schema (Migration #25)
- **Terminology Preserved:** Frontend `Quest` = Backend `Goal`, Frontend `Chặng` = Backend `Milestone`, Frontend `Task` = Backend `Quest`.
- **Single Canonical Structure (Zero Full Goal Copies):**
  - Added `assigneeUserId`, `assignedByUserId`, `assignedAt`, `completedByUserId` + FK/index on `Quest`.
  - Added `GroupQuestTaskAssignmentHistory` table for auditable assignment transitions (`ASSIGNED`, `REASSIGNED`, `UNASSIGNED`, `MEMBER_REMOVED`, `MEMBER_LEFT`).
  - Reused `GroupQuestParticipant.role` (`OWNER` / `MANAGER` / `MEMBER`) independently from Messenger `ConversationMember` roles.
- **Endpoints (`collaborationRoute.js` & `groupQuestRbacService.js`):**
  - `POST /api/v1/collaboration/group-quests/:groupQuestId/tasks/:questId/assign`
  - `PATCH /api/v1/collaboration/group-quests/:groupQuestId/members/:targetUserId/role`
  - `DELETE /api/v1/collaboration/group-quests/:groupQuestId/members/:targetUserId`
  - `POST /api/v1/collaboration/group-quests/:groupQuestId/leave`
  - `POST /api/v1/collaboration/group-quests/:groupQuestId/transfer-ownership`
  - `POST /api/v1/collaboration/group-quests/:groupQuestId/invite`

## 3. Execution, Progress & Lifecycle Policies
- **Strict Assignee Execution (`executionsService.js`):** Revalidated inside the atomic completion transaction (`quest_exec` lock): ONLY `quest.assigneeUserId` (must be `ACCEPTED`) may start/complete an assigned shared Task. Leaders/Managers cannot bypass proof or complete another member's task.
- **Authoritative Progress:**
  - `Quest progress = completed eligible shared Tasks / total eligible shared Tasks` (0% when empty).
  - `Milestone progress = completed eligible Tasks in Milestone / total eligible Tasks in Milestone`.
  - `Member progress = completed assigned Tasks / total assigned Tasks`.
- **Reassignment & Membership Departure:**
  - Completed Task assignment is locked (`409 COMPLETED_TASK_LOCKED`) to preserve `ProofConsumption`, XP/Coin rewards, and history.
  - Removing a member or voluntary leave revokes shared Quest read access and returns incomplete assigned tasks to `UNASSIGNED` (`assigneeUserId = null`) without deleting historical completed records or auto-dumping onto the owner.
  - Owner cannot leave before atomically transferring ownership (`409 OWNER_MUST_TRANSFER_BEFORE_LEAVE`).
- **Transactional Outbox & Apache NiFi Integration:**
  - 6 durable events (`group_quest.task_assigned`, `group_quest.task_reassigned`, `group_quest.task_unassigned`, `group_quest.deadline_changed`, `group_quest.role_changed`, `group_quest.ownership_transferred`) are enqueued atomically in `OutboxEvent`, routed by NiFi `RouteOnAttribute`, and materialized by Notification V2.
- **Work Hub & Calendar Discovery:**
  - Assigned shared Tasks appear natively in the assignee's personal Task page (`/work/tasks` with parent Group Quest badge), Calendar (`/calendar`), and Today (`/today`) without duplication.
