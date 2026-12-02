-- MERGE-03B-UAT-R1 Additive Migration #20: Participant Quest linking for Work Hub Collaboration, Group Quest & Challenge lifecycle
-- Preserves all 19 canonical migrations byte-identically.

ALTER TABLE "ChallengeMember" ADD COLUMN IF NOT EXISTS "participantQuestId" TEXT;
CREATE INDEX IF NOT EXISTS "ChallengeMember_participantQuestId_idx" ON "ChallengeMember"("participantQuestId");

ALTER TABLE "ActivityCollaborationParticipant" ADD COLUMN IF NOT EXISTS "participantQuestId" TEXT;
CREATE INDEX IF NOT EXISTS "ActivityCollaborationParticipant_participantQuestId_idx" ON "ActivityCollaborationParticipant"("participantQuestId");

ALTER TABLE "GroupQuestParticipant" ADD COLUMN IF NOT EXISTS "participantQuestId" TEXT;
CREATE INDEX IF NOT EXISTS "GroupQuestParticipant_participantQuestId_idx" ON "GroupQuestParticipant"("participantQuestId");
