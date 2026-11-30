-- AlterTable
ALTER TABLE "Duo" ADD COLUMN     "title" VARCHAR(200),
ADD COLUMN     "durationDays" INTEGER DEFAULT 7;

-- AlterTable
ALTER TABLE "Streak" ADD COLUMN     "multiplierLocked" BOOLEAN NOT NULL DEFAULT false;
