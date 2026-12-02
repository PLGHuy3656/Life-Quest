-- INT-01H.1: Additive Heart Recovery columns on HeartAccount and idempotencyKey on HeartLedger
ALTER TABLE "HeartAccount" ADD COLUMN "consecutiveSuccessDays" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "HeartAccount" ADD COLUMN "naturalRecoveryAnchorAt" TIMESTAMP(3);
ALTER TABLE "HeartAccount" ADD COLUMN "lastCoinRecoveryDate" CHAR(10);

ALTER TABLE "HeartLedger" ADD COLUMN "idempotencyKey" VARCHAR(150);
CREATE UNIQUE INDEX "HeartLedger_idempotencyKey_key" ON "HeartLedger"("idempotencyKey");
