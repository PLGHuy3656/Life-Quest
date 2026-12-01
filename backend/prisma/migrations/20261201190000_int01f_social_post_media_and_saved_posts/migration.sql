-- INT-01F: SocialPostMedia, SavedPost & Authorized Post Sharing (sharedPostId)
-- Preserves all 15 canonical migrations unchanged.

ALTER TABLE "SocialPost" ADD COLUMN "sharedPostId" TEXT;

CREATE TABLE "SocialPostMedia" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SocialPostMedia_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SavedPost" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedPost_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SocialPost_sharedPostId_idx" ON "SocialPost"("sharedPostId");

CREATE UNIQUE INDEX "SocialPostMedia_postId_mediaId_key" ON "SocialPostMedia"("postId", "mediaId");
CREATE UNIQUE INDEX "SocialPostMedia_postId_position_key" ON "SocialPostMedia"("postId", "position");
CREATE INDEX "SocialPostMedia_mediaId_idx" ON "SocialPostMedia"("mediaId");

CREATE UNIQUE INDEX "SavedPost_userId_postId_key" ON "SavedPost"("userId", "postId");
CREATE INDEX "SavedPost_userId_createdAt_idx" ON "SavedPost"("userId", "createdAt");

ALTER TABLE "SocialPost" ADD CONSTRAINT "SocialPost_sharedPostId_fkey" FOREIGN KEY ("sharedPostId") REFERENCES "SocialPost"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SocialPostMedia" ADD CONSTRAINT "SocialPostMedia_postId_fkey" FOREIGN KEY ("postId") REFERENCES "SocialPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SocialPostMedia" ADD CONSTRAINT "SocialPostMedia_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SavedPost" ADD CONSTRAINT "SavedPost_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedPost" ADD CONSTRAINT "SavedPost_postId_fkey" FOREIGN KEY ("postId") REFERENCES "SocialPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
