-- INT-01I: Additive migration for Activity Sharing, Automatic Social Streak, Collaboration Invitations,
-- Non-Wagering Duo/Group Challenges, and Cooperative Group Quests.
-- Preserves all 18 prior MERGE-03 canonical migrations byte-identically.

-- 1. Structured resource references on Message
ALTER TABLE "Message" ADD COLUMN "activityRefType" VARCHAR(40);
ALTER TABLE "Message" ADD COLUMN "activityRefId" TEXT;
CREATE INDEX "Message_activityRefType_activityRefId_idx" ON "Message"("activityRefType", "activityRefId");

-- 2. Non-wagering conversation linkage & outcome columns on Challenge
ALTER TABLE "Challenge" ADD COLUMN "conversationId" TEXT;
ALTER TABLE "Challenge" ADD COLUMN "mode" VARCHAR(20) NOT NULL DEFAULT 'GROUP';
ALTER TABLE "Challenge" ADD COLUMN "sourceQuestId" TEXT;
ALTER TABLE "Challenge" ADD COLUMN "targetCount" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Challenge" ADD COLUMN "winnerUserId" TEXT;
ALTER TABLE "Challenge" ADD COLUMN "outcome" VARCHAR(20);
CREATE INDEX "Challenge_conversationId_idx" ON "Challenge"("conversationId");

-- 3. Execution-level idempotency log for Challenge progress (prevents duplicate progress)
CREATE TABLE "ChallengeProgressLog" (
    "id" TEXT NOT NULL,
    "challengeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "executionId" TEXT NOT NULL,
    "businessDay" VARCHAR(10) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChallengeProgressLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ChallengeProgressLog_challengeId_userId_executionId_key" ON "ChallengeProgressLog"("challengeId", "userId", "executionId");
CREATE INDEX "ChallengeProgressLog_challengeId_userId_idx" ON "ChallengeProgressLog"("challengeId", "userId");
ALTER TABLE "ChallengeProgressLog" ADD CONSTRAINT "ChallengeProgressLog_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. Automatic Social Streak tables
CREATE TABLE "ConversationStreak" (
    "conversationId" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'FORMING',
    "formationDays" INTEGER NOT NULL DEFAULT 0,
    "currentStreak" INTEGER NOT NULL DEFAULT 0,
    "longestStreak" INTEGER NOT NULL DEFAULT 0,
    "lastQualifiedDay" VARCHAR(10),
    "lastEvaluatedDay" VARCHAR(10),
    "lostAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConversationStreak_pkey" PRIMARY KEY ("conversationId")
);
ALTER TABLE "ConversationStreak" ADD CONSTRAINT "ConversationStreak_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ConversationStreakDay" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "businessDay" VARCHAR(10) NOT NULL,
    "eligibleMemberCount" INTEGER NOT NULL,
    "requiredContributors" INTEGER NOT NULL,
    "contributorCount" INTEGER NOT NULL DEFAULT 0,
    "qualified" BOOLEAN NOT NULL DEFAULT false,
    "closed" BOOLEAN NOT NULL DEFAULT false,
    "evaluatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConversationStreakDay_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ConversationStreakDay_conversationId_businessDay_key" ON "ConversationStreakDay"("conversationId", "businessDay");
CREATE INDEX "ConversationStreakDay_conversationId_closed_businessDay_idx" ON "ConversationStreakDay"("conversationId", "closed", "businessDay");
ALTER TABLE "ConversationStreakDay" ADD CONSTRAINT "ConversationStreakDay_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ConversationStreakContribution" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "businessDay" VARCHAR(10) NOT NULL,
    "executionId" TEXT NOT NULL,
    "questId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConversationStreakContribution_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "conv_streak_contrib_conv_user_day_key" ON "ConversationStreakContribution"("conversationId", "userId", "businessDay");
CREATE INDEX "ConversationStreakContribution_conversationId_businessDay_idx" ON "ConversationStreakContribution"("conversationId", "businessDay");
CREATE INDEX "ConversationStreakContribution_messageId_idx" ON "ConversationStreakContribution"("messageId");
ALTER TABLE "ConversationStreakContribution" ADD CONSTRAINT "ConversationStreakContribution_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 5. Task/Habit Collaboration Invitations
CREATE TABLE "ActivityCollaboration" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "sourceQuestId" TEXT NOT NULL,
    "activityKind" VARCHAR(20) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivityCollaboration_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ActivityCollaboration_conversationId_idx" ON "ActivityCollaboration"("conversationId");
CREATE INDEX "ActivityCollaboration_ownerId_idx" ON "ActivityCollaboration"("ownerId");

CREATE TABLE "ActivityCollaborationParticipant" (
    "id" TEXT NOT NULL,
    "collaborationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" VARCHAR(20) NOT NULL DEFAULT 'INVITEE',
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "completedCount" INTEGER NOT NULL DEFAULT 0,
    "lastCompletedExecutionId" TEXT,
    "lastCompletedAt" TIMESTAMP(3),
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivityCollaborationParticipant_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ActivityCollaborationParticipant_collaborationId_userId_key" ON "ActivityCollaborationParticipant"("collaborationId", "userId");
CREATE INDEX "ActivityCollaborationParticipant_userId_status_idx" ON "ActivityCollaborationParticipant"("userId", "status");
ALTER TABLE "ActivityCollaborationParticipant" ADD CONSTRAINT "ActivityCollaborationParticipant_collaborationId_fkey" FOREIGN KEY ("collaborationId") REFERENCES "ActivityCollaboration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 6. Cooperative Group Quest
CREATE TABLE "GroupQuest" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupQuest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "GroupQuest_conversationId_idx" ON "GroupQuest"("conversationId");
CREATE INDEX "GroupQuest_goalId_idx" ON "GroupQuest"("goalId");

CREATE TABLE "GroupQuestParticipant" (
    "id" TEXT NOT NULL,
    "groupQuestId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" VARCHAR(20) NOT NULL DEFAULT 'MEMBER',
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "assignedQuestIds" JSONB,
    "completedCount" INTEGER NOT NULL DEFAULT 0,
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupQuestParticipant_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GroupQuestParticipant_groupQuestId_userId_key" ON "GroupQuestParticipant"("groupQuestId", "userId");
CREATE INDEX "GroupQuestParticipant_userId_status_idx" ON "GroupQuestParticipant"("userId", "status");
ALTER TABLE "GroupQuestParticipant" ADD CONSTRAINT "GroupQuestParticipant_groupQuestId_fkey" FOREIGN KEY ("groupQuestId") REFERENCES "GroupQuest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
