-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "contentSha256" CHAR(64),
ADD COLUMN     "normalizedSha256" CHAR(64),
ADD COLUMN     "perceptualAlgo" VARCHAR(32),
ADD COLUMN     "perceptualHash" CHAR(16);

-- CreateTable
CREATE TABLE "ProofConsumption" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "executionId" TEXT NOT NULL,
    "proofId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "contentSha256" CHAR(64) NOT NULL,
    "normalizedSha256" CHAR(64),
    "uniqueScopeKey" CHAR(64),
    "normalizedUniqueKey" CHAR(64),
    "perceptualHash" CHAR(16),
    "perceptualAlgo" VARCHAR(32),
    "isHistoricalDuplicate" BOOLEAN NOT NULL DEFAULT false,
    "consumedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProofConsumption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Media_ownerUserId_contentSha256_idx" ON "Media"("ownerUserId", "contentSha256");

-- CreateIndex
CREATE INDEX "Media_ownerUserId_normalizedSha256_idx" ON "Media"("ownerUserId", "normalizedSha256");

-- CreateIndex
CREATE UNIQUE INDEX "ProofConsumption_executionId_key" ON "ProofConsumption"("executionId");

-- CreateIndex
CREATE UNIQUE INDEX "ProofConsumption_proofId_key" ON "ProofConsumption"("proofId");

-- CreateIndex
CREATE INDEX "ProofConsumption_userId_contentSha256_idx" ON "ProofConsumption"("userId", "contentSha256");

-- CreateIndex
CREATE INDEX "ProofConsumption_userId_normalizedSha256_idx" ON "ProofConsumption"("userId", "normalizedSha256");

-- CreateIndex
CREATE INDEX "ProofConsumption_userId_consumedAt_idx" ON "ProofConsumption"("userId", "consumedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ProofConsumption_userId_uniqueScopeKey_key" ON "ProofConsumption"("userId", "uniqueScopeKey");

-- CreateIndex
CREATE UNIQUE INDEX "ProofConsumption_userId_normalizedUniqueKey_key" ON "ProofConsumption"("userId", "normalizedUniqueKey");

-- AddForeignKey
ALTER TABLE "ProofConsumption" ADD CONSTRAINT "ProofConsumption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofConsumption" ADD CONSTRAINT "ProofConsumption_executionId_fkey" FOREIGN KEY ("executionId") REFERENCES "QuestExecution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofConsumption" ADD CONSTRAINT "ProofConsumption_proofId_fkey" FOREIGN KEY ("proofId") REFERENCES "QuestProof"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofConsumption" ADD CONSTRAINT "ProofConsumption_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
