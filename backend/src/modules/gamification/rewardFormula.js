export const DEFAULT_BASE_COIN = 20
export const DEFAULT_BASE_XP = 25
export const MAX_STREAK_BONUS_PCT = 50
export const DAILY_BONUS_COIN = 50
export const DAILY_BONUS_XP = 50
export const MAX_DAILY_BONUS_COUNT = 2
export const SOCIAL_LIKE_BONUS_RATE = 0.003
export const SOCIAL_COMMENT_BONUS_RATE = 0.0003
export const MAX_SOCIAL_BONUS_RATE = 0.07
export const JOURNEY_SOCIAL_LIKE_BONUS_RATE = 0.006
export const JOURNEY_SOCIAL_COMMENT_BONUS_RATE = 0.0006
export const MAX_JOURNEY_SOCIAL_BONUS_RATE = 0.15

/**
 * Tính phần trăm thưởng thêm theo chuỗi hiện tại:
 * - streak = 1 -> +1%, 2 -> +3%, 3 -> +5%, 4 -> +7%, ..., tối đa 50% (Math.min(50, 2 * streak - 1)).
 * - Nếu vừa mất chuỗi về 1 (streakMultiplierLocked = true) -> 0% cho tới khi tăng +1 lên ngày tiếp theo.
 */
export const getStreakBonusPct = (currentStreak, streakMultiplierLocked = false) => {
  if (streakMultiplierLocked) return 0
  const streak = Math.floor(Number(currentStreak) || 0)
  if (streak <= 0) return 0
  return Math.min(MAX_STREAK_BONUS_PCT, 2 * streak - 1)
}

/**
 * Tính XP & Coin khi hoàn thành 1 execution.
 * - Nếu nhiệm vụ chưa set thưởng (null/0) -> áp mặc định 25 XP và 20 Coin.
 * - Quest Hành trình (isJourneyQuest = true) KHÔNG nhân hệ số Streak.
 */
export const calculateExecutionRewards = ({
  questXpReward = 0,
  questCoinReward = 0,
  currentStreak = 1,
  streakMultiplierLocked = false,
  isJourneyQuest = false
} = {}) => {
  const baseXp = Number(questXpReward) > 0 ? Number(questXpReward) : DEFAULT_BASE_XP
  const baseCoin = Number(questCoinReward) > 0 ? Number(questCoinReward) : DEFAULT_BASE_COIN
  const streakBonusPct = isJourneyQuest
    ? 0
    : getStreakBonusPct(currentStreak, streakMultiplierLocked)
  const multiplier = Number((1 + streakBonusPct / 100).toFixed(4))

  return {
    baseXp,
    baseCoin,
    streakBonusPct,
    multiplier,
    xp: Math.round(baseXp * multiplier),
    coin: Math.round(baseCoin * multiplier)
  }
}

/**
 * Tính tổng Social Bonus mục tiêu cho 1 bài minh chứng trên Social:
 * - Task/Habit thường: 0.3%/tim + 0.03%/bình luận, trần tối đa 7%.
 * - Quest Hành trình (isJourneyQuest = true): 0.6%/tim + 0.06%/bình luận, trần tối đa 15%.
 */
export const calculateSocialBonusTarget = ({
  baseXp = DEFAULT_BASE_XP,
  baseCoin = DEFAULT_BASE_COIN,
  otherLikes = 0,
  otherComments = 0,
  isJourneyQuest = false
} = {}) => {
  const effectiveBaseXp = Number(baseXp) > 0 ? Number(baseXp) : DEFAULT_BASE_XP
  const effectiveBaseCoin = Number(baseCoin) > 0 ? Number(baseCoin) : DEFAULT_BASE_COIN
  const likes = Math.max(0, Math.floor(Number(otherLikes) || 0))
  const comments = Math.max(0, Math.floor(Number(otherComments) || 0))

  const likeRate = isJourneyQuest ? JOURNEY_SOCIAL_LIKE_BONUS_RATE : SOCIAL_LIKE_BONUS_RATE
  const commentRate = isJourneyQuest ? JOURNEY_SOCIAL_COMMENT_BONUS_RATE : SOCIAL_COMMENT_BONUS_RATE
  const capRate = isJourneyQuest ? MAX_JOURNEY_SOCIAL_BONUS_RATE : MAX_SOCIAL_BONUS_RATE

  const rawSocialPct = likes * likeRate + comments * commentRate
  const cappedSocialPct = Math.min(capRate, rawSocialPct)

  return {
    rawSocialPct,
    cappedSocialPct,
    targetXp: Math.round(effectiveBaseXp * cappedSocialPct),
    targetCoin: Math.round(effectiveBaseCoin * cappedSocialPct)
  }
}
