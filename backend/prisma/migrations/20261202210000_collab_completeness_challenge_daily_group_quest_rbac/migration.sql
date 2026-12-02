-- Migration #25: Collaboration Functional Completeness
-- Part A: Daily Challenge max-1-per-business-day enforcement on ChallengeProgressLog
-- Part B: Group Quest authoritative Task assignment + assignment audit history

-- 1. Additive Task assignment columns on Quest
ALTER TABLE "Quest" ADD COLUMN "assigneeUserId" TEXT;
ALTER TABLE "Quest" ADD COLUMN "assignedByUserId" TEXT;
ALTER TABLE "Quest" ADD COLUMN "assignedAt" TIMESTAMP(3);
ALTER TABLE "Quest" ADD COLUMN "completedByUserId" TEXT;

-- 2. Foreign key & index for assigneeUserId
ALTER TABLE "Quest" ADD CONSTRAINT "Quest_assigneeUserId_fkey"
  FOREIGN KEY ("assigneeUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Quest_assigneeUserId_status_idx" ON "Quest"("assigneeUserId", "status");

-- 3. Enforce max 1 qualifying progress log per participant per Asia/Ho_Chi_Minh businessDay
CREATE UNIQUE INDEX "ChallengeProgressLog_challengeId_userId_businessDay_key"
  ON "ChallengeProgressLog"("challengeId", "userId", "businessDay");

-- 4. Additive Group Quest task assignment audit trail
CREATE TABLE "GroupQuestTaskAssignmentHistory" (
    "id" TEXT NOT NULL,
    "groupQuestId" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "questId" TEXT NOT NULL,
    "previousAssigneeId" TEXT,
    "newAssigneeId" TEXT,
    "actorUserId" TEXT NOT NULL,
    "action" VARCHAR(32) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GroupQuestTaskAssignmentHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "GroupQuestTaskAssignmentHistory_groupQuestId_createdAt_idx"
  ON "GroupQuestTaskAssignmentHistory"("groupQuestId", "createdAt" DESC);

CREATE INDEX "GroupQuestTaskAssignmentHistory_questId_createdAt_idx"
  ON "GroupQuestTaskAssignmentHistory"("questId", "createdAt" DESC);

ALTER TABLE "GroupQuestTaskAssignmentHistory" ADD CONSTRAINT "GroupQuestTaskAssignmentHistory_groupQuestId_fkey"
  FOREIGN KEY ("groupQuestId") REFERENCES "GroupQuest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GroupQuestTaskAssignmentHistory" ADD CONSTRAINT "GroupQuestTaskAssignmentHistory_questId_fkey"
  FOREIGN KEY ("questId") REFERENCES "Quest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
