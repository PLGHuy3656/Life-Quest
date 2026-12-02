-- INT-01E: Additive Transactional Outbox, Dead Letter Queue & Notification V2 Idempotency
-- Preserves all historical Notification V1 rows (eventId NULL) and readAt states intact.

CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'CLAIMED', 'DELIVERED', 'FAILED', 'DEAD_LETTERED');

ALTER TABLE "Notification"
  ADD COLUMN "eventId" VARCHAR(120),
  ADD COLUMN "deliveryVersion" VARCHAR(10) NOT NULL DEFAULT 'V1';

CREATE UNIQUE INDEX "Notification_eventId_userId_key" ON "Notification"("eventId", "userId");
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

CREATE TABLE "OutboxEvent" (
  "id" TEXT NOT NULL,
  "eventType" VARCHAR(80) NOT NULL,
  "schemaVersion" INTEGER NOT NULL DEFAULT 1,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actorId" VARCHAR(80),
  "audienceUserIds" JSONB NOT NULL,
  "resourceType" VARCHAR(60),
  "resourceId" VARCHAR(120),
  "idempotencyKey" VARCHAR(160) NOT NULL,
  "privacyClass" VARCHAR(40) NOT NULL DEFAULT 'INTERNAL_MINIMAL',
  "payload" JSONB NOT NULL,
  "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "claimedBy" VARCHAR(100),
  "claimedAt" TIMESTAMP(3),
  "leaseExpiresAt" TIMESTAMP(3),
  "lastErrorCode" VARCHAR(80),
  "lastErrorMessage" VARCHAR(500),
  "deliveredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OutboxEvent_idempotencyKey_key" ON "OutboxEvent"("idempotencyKey");
CREATE INDEX "OutboxEvent_status_nextAttemptAt_idx" ON "OutboxEvent"("status", "nextAttemptAt");
CREATE INDEX "OutboxEvent_status_leaseExpiresAt_idx" ON "OutboxEvent"("status", "leaseExpiresAt");
CREATE INDEX "OutboxEvent_eventType_createdAt_idx" ON "OutboxEvent"("eventType", "createdAt");

CREATE TABLE "OutboxDeadLetter" (
  "id" TEXT NOT NULL,
  "eventId" VARCHAR(120) NOT NULL,
  "eventType" VARCHAR(80) NOT NULL,
  "schemaVersion" INTEGER NOT NULL DEFAULT 1,
  "failureCategory" VARCHAR(60) NOT NULL,
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "lastErrorCode" VARCHAR(80),
  "lastErrorMessage" VARCHAR(500),
  "envelope" JSONB NOT NULL,
  "failedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "replayedAt" TIMESTAMP(3),
  "replayCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OutboxDeadLetter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OutboxDeadLetter_eventId_key" ON "OutboxDeadLetter"("eventId");
CREATE INDEX "OutboxDeadLetter_failureCategory_failedAt_idx" ON "OutboxDeadLetter"("failureCategory", "failedAt");
