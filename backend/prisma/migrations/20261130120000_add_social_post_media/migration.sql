CREATE TABLE "SocialPostMedia" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SocialPostMedia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SocialPostMedia_postId_mediaId_key"
ON "SocialPostMedia"("postId", "mediaId");

CREATE UNIQUE INDEX "SocialPostMedia_postId_position_key"
ON "SocialPostMedia"("postId", "position");

ALTER TABLE "SocialPostMedia"
ADD CONSTRAINT "SocialPostMedia_postId_fkey"
FOREIGN KEY ("postId") REFERENCES "SocialPost"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SocialPostMedia"
ADD CONSTRAINT "SocialPostMedia_mediaId_fkey"
FOREIGN KEY ("mediaId") REFERENCES "Media"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
