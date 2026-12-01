import ApiError from "../../common/errors/ApiError.js";

/**
 * Centralized Server-Authoritative Reward Policy V1 (INT-02B.2).
 *
 * Maps the existing Prisma Quest.priority (SmallInt) contract used by Frontend & Backend:
 *   1 -> HIGH   (Ưu tiên cao)  : 30 XP, 15 Coin
 *   2 -> MEDIUM (Trung bình)   : 20 XP, 10 Coin
 *   3 -> LOW    (Nhẹ nhàng)    : 10 XP, 5 Coin
 *   0 -> DEFAULT (unspecified) : 10 XP, 5 Coin (LOW tier, matches existing Prisma @default(0) & UI fallback)
 *
 * NOTE: Prisma schema has no URGENT enum value; no schema migration is introduced here.
 * Any valid positive SmallInt > 3 safely falls back to LOW (10 XP, 5 Coin) to prevent reward inflation.
 */
export const DEFAULT_QUEST_PRIORITY = 0;
export const REWARD_TIERS = Object.freeze({
  LOW: Object.freeze({
    tier: 'LOW',
    xpReward: 10,
    coinReward: 5
  }),
  MEDIUM: Object.freeze({
    tier: 'MEDIUM',
    xpReward: 20,
    coinReward: 10
  }),
  HIGH: Object.freeze({
    tier: 'HIGH',
    xpReward: 30,
    coinReward: 15
  })
});
export const PRIORITY_TO_REWARD_TIER = Object.freeze({
  0: REWARD_TIERS.LOW,
  1: REWARD_TIERS.HIGH,
  2: REWARD_TIERS.MEDIUM,
  3: REWARD_TIERS.LOW
});
export function resolveDefaultTaskRewards(priority = DEFAULT_QUEST_PRIORITY) {
  const effectivePriority = priority === undefined || priority === null ? DEFAULT_QUEST_PRIORITY : priority;
  if (!Number.isInteger(effectivePriority) || effectivePriority < 0 || effectivePriority > 32767) {
    throw new ApiError(400, 'Invalid quest priority for reward calculation', 'INVALID_QUEST_PRIORITY');
  }
  const resolved = PRIORITY_TO_REWARD_TIER[effectivePriority] ?? REWARD_TIERS.LOW;
  return {
    priority: effectivePriority,
    tier: resolved.tier,
    xpReward: resolved.xpReward,
    coinReward: resolved.coinReward
  };
}

/**
 * Authoritative Level Policy (preserved 100 XP per level).
 * Level 1: 0..99 XP, Level 2: 100..199 XP, etc.
 */
export function calculateLevelFromXp(totalXp) {
  const numericXp = Math.max(0, Number(totalXp) || 0);
  return Math.floor(numericXp / 100) + 1;
}