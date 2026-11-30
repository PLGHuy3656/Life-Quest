-- AlterTable
ALTER TABLE "UserGamification" ADD COLUMN     "currentXp" BIGINT NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "UserProfile" ADD COLUMN     "avatarUrl" TEXT;

-- AlterTable
ALTER TABLE "UserSettings" ADD COLUMN     "emailNotifications" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "theme" VARCHAR(20) NOT NULL DEFAULT 'light';
