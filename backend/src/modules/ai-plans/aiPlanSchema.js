import ApiError from '../../common/errors/ApiError.js'
import { resolveDefaultTaskRewards } from '../gamification/rewardPolicy.js'

const VALID_QUEST_TYPES = new Set(['SIMPLE', 'QUANTITY', 'DURATION', 'PROGRESS', 'FOCUS'])
const VALID_SCHEDULE_TYPES = new Set(['ONE_TIME', 'RECURRING'])
const VALID_RECURRENCE = new Set(['DAILY', 'WEEKLY'])

const MAX_MILESTONES = 8
const MAX_QUESTS_PER_MILESTONE = 10
const MAX_TOTAL_QUESTS = 40

function cleanString(value, maxLen) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLen)
}

function clampInt(value, min, max, fallback) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

/**
 * Validates and normalizes untrusted AI-generated or user-edited plan JSON into
 * LifeQuest's canonical Goal -> Milestone -> Quest (+ QuestSchedule) contract.
 * Strips/overrides any AI-supplied XP/Coin values using authoritative rewardPolicy.
 */
export function validateAndNormalizePlan(rawPlan, inputData = {}) {
  if (!rawPlan || typeof rawPlan !== 'object' || Array.isArray(rawPlan)) {
    throw new ApiError(422, 'Plan structure must be a valid JSON object', 'AI_PLAN_VALIDATION_FAILED')
  }

  const timeframeDays = clampInt(
    rawPlan.timeframeDays ?? inputData.timeframeDays,
    1,
    365,
    30
  )
  const dailyAvailableMinutes = clampInt(
    rawPlan.dailyAvailableMinutes ?? inputData.dailyAvailableMinutes,
    5,
    1440,
    60
  )

  const rawGoal = rawPlan.goal
  if (!rawGoal || typeof rawGoal !== 'object' || Array.isArray(rawGoal)) {
    throw new ApiError(422, 'Plan must include a valid goal object', 'AI_PLAN_VALIDATION_FAILED')
  }

  const goalTitle = cleanString(rawGoal.title, 200)
  if (goalTitle.length < 3) {
    throw new ApiError(422, 'Goal title must be at least 3 characters', 'AI_PLAN_VALIDATION_FAILED')
  }
  const goalDescription = cleanString(rawGoal.description || '', 1000) || null

  if (!Array.isArray(rawPlan.milestones) || rawPlan.milestones.length === 0) {
    throw new ApiError(422, 'Plan must include at least one milestone', 'AI_PLAN_VALIDATION_FAILED')
  }
  if (rawPlan.milestones.length > MAX_MILESTONES) {
    throw new ApiError(422, `Plan cannot exceed ${MAX_MILESTONES} milestones`, 'AI_PLAN_VALIDATION_FAILED')
  }

  let totalQuests = 0
  const milestones = rawPlan.milestones.map((m, mIdx) => {
    if (!m || typeof m !== 'object' || Array.isArray(m)) {
      throw new ApiError(422, `Milestone #${mIdx + 1} is invalid`, 'AI_PLAN_VALIDATION_FAILED')
    }
    const mTitle = cleanString(m.title, 200)
    if (mTitle.length < 2) {
      throw new ApiError(422, `Milestone #${mIdx + 1} title must be at least 2 characters`, 'AI_PLAN_VALIDATION_FAILED')
    }
    const mDescription = cleanString(m.description || '', 1000) || null

    if (!Array.isArray(m.quests) || m.quests.length === 0) {
      throw new ApiError(422, `Milestone "${mTitle}" must contain at least one quest`, 'AI_PLAN_VALIDATION_FAILED')
    }
    if (m.quests.length > MAX_QUESTS_PER_MILESTONE) {
      throw new ApiError(
        422,
        `Milestone "${mTitle}" cannot exceed ${MAX_QUESTS_PER_MILESTONE} quests`,
        'AI_PLAN_VALIDATION_FAILED'
      )
    }

    const quests = m.quests.map((q, qIdx) => {
      totalQuests += 1
      if (totalQuests > MAX_TOTAL_QUESTS) {
        throw new ApiError(422, `Plan cannot exceed ${MAX_TOTAL_QUESTS} total quests`, 'AI_PLAN_VALIDATION_FAILED')
      }
      if (!q || typeof q !== 'object' || Array.isArray(q)) {
        throw new ApiError(422, `Quest #${qIdx + 1} in milestone "${mTitle}" is invalid`, 'AI_PLAN_VALIDATION_FAILED')
      }
      const qTitle = cleanString(q.title, 200)
      if (qTitle.length < 2) {
        throw new ApiError(422, `Quest #${qIdx + 1} title must be at least 2 characters`, 'AI_PLAN_VALIDATION_FAILED')
      }
      const qDescription = cleanString(q.description || '', 1000) || null

      const priority = clampInt(q.priority, 1, 3, 2)
      const rawType = typeof q.type === 'string' ? q.type.trim().toUpperCase() : 'SIMPLE'
      const type = VALID_QUEST_TYPES.has(rawType) ? rawType : 'SIMPLE'

      const estimatedDurationSeconds = clampInt(
        q.estimatedDurationSeconds,
        60,
        14400,
        Math.min(14400, Math.max(300, dailyAvailableMinutes * 60))
      )

      const rawScheduleType = typeof q.scheduleType === 'string' ? q.scheduleType.trim().toUpperCase() : 'ONE_TIME'
      const scheduleType = VALID_SCHEDULE_TYPES.has(rawScheduleType) ? rawScheduleType : 'ONE_TIME'
      const dayOffset = clampInt(q.dayOffset, 0, Math.max(0, timeframeDays - 1), Math.min(mIdx * 3 + qIdx, timeframeDays - 1))

      const rawRecurrence = typeof q.recurrenceFrequency === 'string' ? q.recurrenceFrequency.trim().toUpperCase() : 'DAILY'
      const recurrenceFrequency = scheduleType === 'RECURRING'
        ? (VALID_RECURRENCE.has(rawRecurrence) ? rawRecurrence : 'DAILY')
        : null

      // Authoritative server reward policy (NEVER trust AI-suggested xpReward/coinReward)
      const authoritativeRewards = resolveDefaultTaskRewards(priority)

      return {
        title: qTitle,
        description: qDescription,
        priority,
        type,
        estimatedDurationSeconds,
        scheduleType,
        dayOffset,
        recurrenceFrequency,
        xpReward: authoritativeRewards.xpReward,
        coinReward: authoritativeRewards.coinReward,
        rewardTier: authoritativeRewards.tier
      }
    })

    return {
      title: mTitle,
      description: mDescription,
      position: mIdx + 1,
      quests
    }
  })

  const planTitle = cleanString(rawPlan.title || goalTitle, 200) || goalTitle
  const category = cleanString(rawPlan.category || inputData.targetCategory || 'Phát triển bản thân', 50)
  const feedbackNote = cleanString(rawPlan.feedbackNote || '', 500) || undefined

  return {
    title: planTitle,
    category,
    timeframeDays,
    dailyAvailableMinutes,
    ...(feedbackNote ? { feedbackNote } : {}),
    goal: {
      title: goalTitle,
      description: goalDescription
    },
    milestones
  }
}
