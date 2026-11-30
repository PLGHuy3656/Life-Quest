import assert from 'node:assert/strict'
import {
  DEFAULT_BASE_COIN,
  DEFAULT_BASE_XP,
  DAILY_BONUS_COIN,
  DAILY_BONUS_XP,
  MAX_DAILY_BONUS_COUNT,
  getStreakBonusPct,
  calculateExecutionRewards,
  calculateSocialBonusTarget
} from '../src/modules/gamification/rewardFormula.js'

// 1. Default base rewards & Bonus constants
assert.equal(DEFAULT_BASE_COIN, 20)
assert.equal(DEFAULT_BASE_XP, 25)
assert.equal(DAILY_BONUS_COIN, 50)
assert.equal(DAILY_BONUS_XP, 50)
assert.equal(MAX_DAILY_BONUS_COUNT, 2)

const def = calculateExecutionRewards({ questXpReward: 0, questCoinReward: 0, currentStreak: 1 })
assert.equal(def.baseXp, 25)
assert.equal(def.baseCoin, 20)
assert.equal(def.streakBonusPct, 1)
assert.equal(def.xp, 25)
assert.equal(def.coin, 20)

// Custom quest reward takes precedence when > 0
const custom = calculateExecutionRewards({ questXpReward: 100, questCoinReward: 50, currentStreak: 3 })
assert.equal(custom.baseXp, 100)
assert.equal(custom.baseCoin, 50)
assert.equal(custom.streakBonusPct, 5)
assert.equal(custom.xp, 105)
assert.equal(custom.coin, 53)

// Journey Quest (goalId != null) does NOT multiply by Streak
const journey = calculateExecutionRewards({
  questXpReward: 100,
  questCoinReward: 100,
  currentStreak: 10,
  isJourneyQuest: true
})
assert.equal(journey.streakBonusPct, 0)
assert.equal(journey.xp, 100)
assert.equal(journey.coin, 100)

// 2. Streak bonus curve & 50% cap
assert.equal(getStreakBonusPct(1, false), 1)
assert.equal(getStreakBonusPct(2, false), 3)
assert.equal(getStreakBonusPct(3, false), 5)
assert.equal(getStreakBonusPct(4, false), 7)
assert.equal(getStreakBonusPct(30, false), 50)

// Broken streak -> locked at 1 (0%), then unlocks when +1 -> 2 (3%)
assert.equal(getStreakBonusPct(1, true), 0)
const broken = calculateExecutionRewards({ questXpReward: 100, questCoinReward: 100, currentStreak: 1, streakMultiplierLocked: true })
assert.equal(broken.xp, 100)
assert.equal(broken.coin, 100)
assert.equal(getStreakBonusPct(2, false), 3)

// 3. Social bonus: normal (0.3% / 0.03%, cap 7%) vs Journey Quest (0.6% / 0.06%, cap 15%)
const s1 = calculateSocialBonusTarget({ baseXp: 1000, baseCoin: 1000, otherLikes: 1, otherComments: 1 })
assert.ok(Math.abs(s1.rawSocialPct - 0.0033) < 1e-9)
assert.equal(s1.targetXp, 3)
assert.equal(s1.targetCoin, 3)

const sCap = calculateSocialBonusTarget({ baseXp: 100, baseCoin: 100, otherLikes: 50, otherComments: 100 })
assert.equal(sCap.cappedSocialPct, 0.07)
assert.equal(sCap.targetXp, 7)
assert.equal(sCap.targetCoin, 7)

const j1 = calculateSocialBonusTarget({
  baseXp: 1000,
  baseCoin: 1000,
  otherLikes: 1,
  otherComments: 1,
  isJourneyQuest: true
})
assert.ok(Math.abs(j1.rawSocialPct - 0.0066) < 1e-9)
assert.equal(j1.targetXp, 7)
assert.equal(j1.targetCoin, 7)

const jCap = calculateSocialBonusTarget({
  baseXp: 100,
  baseCoin: 100,
  otherLikes: 50,
  otherComments: 100,
  isJourneyQuest: true
})
assert.equal(jCap.cappedSocialPct, 0.15)
assert.equal(jCap.targetXp, 15)
assert.equal(jCap.targetCoin, 15)

console.log('✅ All rewardFormula unit assertions passed!')
