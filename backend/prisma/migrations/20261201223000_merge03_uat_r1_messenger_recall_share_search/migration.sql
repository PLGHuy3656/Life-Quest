-- Additive MERGE-03-UAT-R1 Migration (#18)
-- Preserves all 17 canonical MERGE-03 migrations byte-identically.
-- Adds:
--   1. MessageType.POST_SHARE for structured Social post references in Messenger
--   2. Message.sharedPostId (FK to SocialPost with ON DELETE SET NULL)
--   3. Message.recalledAt & Message.recalledById for persistent tombstone message recall

ALTER TYPE "MessageType" ADD VALUE IF NOT EXISTS 'POST_SHARE';

ALTER TABLE "Message"
  ADD COLUMN IF NOT EXISTS "sharedPostId" TEXT,
  ADD COLUMN IF NOT EXISTS "recalledAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "recalledById" TEXT;

CREATE INDEX IF NOT EXISTS "Message_sharedPostId_idx" ON "Message"("sharedPostId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Message_sharedPostId_fkey'
  ) THEN
    ALTER TABLE "Message"
      ADD CONSTRAINT "Message_sharedPostId_fkey"
      FOREIGN KEY ("sharedPostId") REFERENCES "SocialPost"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
