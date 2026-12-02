-- CreateTable
CREATE TABLE "HeartAccount" (
    "userId" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 3,
    "maxBalance" INTEGER NOT NULL DEFAULT 3,
    "consecutiveFailedDays" INTEGER NOT NULL DEFAULT 0,
    "lastEvaluatedDate" CHAR(10),
    "activatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "policyVersion" VARCHAR(32) NOT NULL DEFAULT 'HEART_V1',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HeartAccount_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "HeartDailyEvaluation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "businessDate" CHAR(10) NOT NULL,
    "policyVersion" VARCHAR(32) NOT NULL DEFAULT 'HEART_V1',
    "requiredCount" INTEGER NOT NULL,
    "completedCount" INTEGER NOT NULL,
    "outcome" VARCHAR(32) NOT NULL,
    "consecutiveFailedAfter" INTEGER NOT NULL,
    "heartDelta" INTEGER NOT NULL DEFAULT 0,
    "heartBalanceAfter" INTEGER NOT NULL,
    "evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HeartDailyEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HeartLedger" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "evaluationId" TEXT,
    "delta" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "reason" VARCHAR(64) NOT NULL,
    "businessDate" CHAR(10),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HeartLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HeartDailyEvaluation_userId_businessDate_idx" ON "HeartDailyEvaluation"("userId", "businessDate" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "HeartDailyEvaluation_userId_businessDate_key" ON "HeartDailyEvaluation"("userId", "businessDate");

-- CreateIndex
CREATE UNIQUE INDEX "HeartLedger_evaluationId_key" ON "HeartLedger"("evaluationId");

-- CreateIndex
CREATE INDEX "HeartLedger_userId_createdAt_idx" ON "HeartLedger"("userId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "HeartAccount" ADD CONSTRAINT "HeartAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HeartDailyEvaluation" ADD CONSTRAINT "HeartDailyEvaluation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HeartLedger" ADD CONSTRAINT "HeartLedger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HeartLedger" ADD CONSTRAINT "HeartLedger_evaluationId_fkey" FOREIGN KEY ("evaluationId") REFERENCES "HeartDailyEvaluation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
