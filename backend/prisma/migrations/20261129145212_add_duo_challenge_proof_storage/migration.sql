-- CreateEnum
CREATE TYPE "ProofScopeType" AS ENUM ('DUO', 'CHALLENGE');

-- CreateTable
CREATE TABLE "DuoChallengeProof" (
    "id" TEXT NOT NULL,
    "scopeType" "ProofScopeType" NOT NULL,
    "scopeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "dayKey" VARCHAR(10) NOT NULL,
    "caption" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DuoChallengeProof_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DuoChallengeProof_scopeType_scopeId_dayKey_idx" ON "DuoChallengeProof"("scopeType", "scopeId", "dayKey");

-- AddForeignKey
ALTER TABLE "DuoChallengeProof" ADD CONSTRAINT "DuoChallengeProof_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DuoChallengeProof" ADD CONSTRAINT "DuoChallengeProof_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;
