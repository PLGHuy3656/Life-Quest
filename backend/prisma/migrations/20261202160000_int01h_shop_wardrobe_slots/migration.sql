-- INT-01H: Additive equipment slot & verified asset reference columns for RewardItem
ALTER TABLE "RewardItem" ADD COLUMN "equipSlot" VARCHAR(32);
ALTER TABLE "RewardItem" ADD COLUMN "assetRef" VARCHAR(255);

CREATE INDEX "RewardItem_equipSlot_idx" ON "RewardItem"("equipSlot");
