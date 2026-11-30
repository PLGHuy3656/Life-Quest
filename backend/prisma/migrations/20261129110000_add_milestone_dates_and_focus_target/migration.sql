ALTER TABLE "Milestone"
ADD COLUMN "startDate" TIMESTAMP(3),
ADD COLUMN "dueDate" TIMESTAMP(3);

ALTER TABLE "FocusSession"
ADD COLUMN "targetDurationSeconds" INTEGER;
