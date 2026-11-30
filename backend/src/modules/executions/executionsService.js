import { executionsRepository } from './executionsRepository.js'
import { questsRepository } from '../quests/questsRepository.js'
import { proofsRepository } from '../proofs/proofsRepository.js'
import { schedulesRepository } from '../schedules/schedulesRepository.js'
import { streaksService } from '../streaks/streaksService.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'

// Lấy danh sách Execution của User theo bộ lọc
const getExecutions = async (userId, filters = {}) => {
  return await executionsRepository.findExecutions(userId, filters)
}

// Lấy chi tiết một Execution theo ID
const getExecutionById = async (userId, executionId) => {
  const execution = await executionsRepository.findExecutionById(executionId)

  if (!execution) {
    throw new ApiError(404, 'Execution not found', 'EXECUTION_NOT_FOUND')
  }

  if (execution.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to access this execution', 'EXECUTION_ACCESS_DENIED')
  }

  return execution
}

const formatOccurrenceDateKey = (dateValue, timezone = 'UTC') => {
  const d = dateValue instanceof Date ? dateValue : new Date(dateValue)
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(d)
  } catch {
    return d.toISOString().slice(0, 10)
  }
}

const getWeekdayForDateKey = (dateKey) => {
  return new Date(`${dateKey}T12:00:00.000Z`).getUTCDay()
}

const validateScheduleOccurrenceEligibility = (schedule, targetDate) => {
  if (!schedule.isActive) {
    throw new ApiError(400, 'Schedule is inactive and cannot create executions', 'SCHEDULE_INACTIVE')
  }

  const tz = schedule.timezone || 'UTC'
  const targetKey = formatOccurrenceDateKey(targetDate, tz)
  const startKey = formatOccurrenceDateKey(schedule.startAt, tz)
  const endKey = schedule.endAt ? formatOccurrenceDateKey(schedule.endAt, tz) : null

  if (targetKey < startKey || (endKey && targetKey > endKey)) {
    throw new ApiError(
      400,
      'Occurrence date is outside the schedule active window',
      'INVALID_OCCURRENCE_DATE'
    )
  }

  if (schedule.scheduleType === 'RECURRING') {
    const rule = schedule.recurrenceRule || {}
    if (rule.frequency === 'WEEKLY' && Array.isArray(rule.daysOfWeek) && rule.daysOfWeek.length > 0) {
      const targetDow = getWeekdayForDateKey(targetKey)
      if (!rule.daysOfWeek.includes(targetDow)) {
        throw new ApiError(
          400,
          'Occurrence date does not match scheduled weekdays',
          'INVALID_OCCURRENCE_DATE'
        )
      }
    }
  }
}

// Tạo mới một Execution (PLANNED hoặc bắt đầu ngay IN_PROGRESS)
const createExecution = async (userId, executionData) => {
  const quest = await questsRepository.findQuestById(executionData.questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to create an execution for this quest', 'QUEST_ACCESS_DENIED')
  }

  // Chỉ Quest đang ACTIVE mới được tạo Execution
  if (quest.status !== 'ACTIVE') {
    throw new ApiError(400, 'Only active quests can have executions created', 'QUEST_CANNOT_EXECUTE')
  }

  const startImmediately = executionData.startImmediately === true
  const status = startImmediately ? 'IN_PROGRESS' : 'PLANNED'
  const startedAt = startImmediately ? new Date() : null
  const scheduledAt = executionData.scheduledAt ? new Date(executionData.scheduledAt) : (startImmediately ? null : new Date())
  const targetOccurrenceRef = scheduledAt || startedAt || new Date()

  // Giao dịch có khóa PostgreSQL advisory lock theo questId -> chống race condition khi tạo Execution đồng thời
  return await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quest_exec:${executionData.questId}`}))`

    let explicitSchedule = null
    if (executionData.scheduleId) {
      explicitSchedule = await schedulesRepository.findScheduleById(executionData.scheduleId, tx)
      if (!explicitSchedule || explicitSchedule.questId !== executionData.questId) {
        throw new ApiError(404, 'Schedule not found for this quest', 'SCHEDULE_NOT_FOUND')
      }
      validateScheduleOccurrenceEligibility(explicitSchedule, targetOccurrenceRef)
    }

    const [existingExecutions, activeRecurringSchedule] = await Promise.all([
      executionsRepository.findQuestExecutionsByStatuses(executionData.questId, ['IN_PROGRESS', 'COMPLETED'], tx),
      executionsRepository.findActiveRecurringSchedule(executionData.questId, tx)
    ])

    const effectiveRecurringSchedule =
      (explicitSchedule && explicitSchedule.scheduleType === 'RECURRING' ? explicitSchedule : null) ||
      activeRecurringSchedule

    if (effectiveRecurringSchedule && !explicitSchedule) {
      validateScheduleOccurrenceEligibility(effectiveRecurringSchedule, targetOccurrenceRef)
    }

    if (existingExecutions.some((ex) => ex.status === 'IN_PROGRESS')) {
      throw new ApiError(
        409,
        'An execution for this quest is already in progress',
        'EXECUTION_ALREADY_IN_PROGRESS'
      )
    }

    const completedExecutions = existingExecutions.filter((ex) => ex.status === 'COMPLETED')
    if (completedExecutions.length > 0) {
      if (!effectiveRecurringSchedule) {
        throw new ApiError(
          409,
          'This non-recurring quest has already been completed',
          'QUEST_ALREADY_COMPLETED'
        )
      }

      const tz = effectiveRecurringSchedule.timezone || 'UTC'
      const targetOccurrenceKey = formatOccurrenceDateKey(targetOccurrenceRef, tz)
      const alreadyCompletedOccurrence = completedExecutions.some((ex) => {
        const refDate = ex.scheduledAt || ex.completedAt || ex.startedAt
        return refDate ? formatOccurrenceDateKey(refDate, tz) === targetOccurrenceKey : false
      })

      if (alreadyCompletedOccurrence) {
        throw new ApiError(
          409,
          'This recurring quest occurrence has already been completed',
          'EXECUTION_OCCURRENCE_ALREADY_COMPLETED'
        )
      }
    }

    return await executionsRepository.createExecution({
      questId: executionData.questId,
      userId,
      scheduleId: executionData.scheduleId || null,
      status,
      scheduledAt,
      startedAt,
      progressValue: 0,
      durationSeconds: 0
    }, tx)
  })
}

// Bắt đầu thực hiện Execution (PLANNED -> IN_PROGRESS)
const startExecution = async (userId, executionId) => {
  const execution = await getExecutionById(userId, executionId)

  if (execution.status === 'IN_PROGRESS') {
    return execution
  }

  if (execution.status !== 'PLANNED') {
    throw new ApiError(400, `Cannot start an execution with status ${execution.status}`, 'INVALID_STATE_TRANSITION')
  }

  return await executionsRepository.updateExecution(executionId, {
    status: 'IN_PROGRESS',
    startedAt: new Date()
  })
}

// Cập nhật tiến độ của Execution đang IN_PROGRESS
const updateProgress = async (userId, executionId, progressData) => {
  const execution = await getExecutionById(userId, executionId)

  if (execution.status !== 'IN_PROGRESS') {
    throw new ApiError(400, 'Progress can only be updated for executions in progress', 'EXECUTION_NOT_IN_PROGRESS')
  }

  const updateFields = {
    progressValue: progressData.progressValue
  }

  if (progressData.durationSeconds !== undefined) {
    updateFields.durationSeconds = progressData.durationSeconds
  }

  return await executionsRepository.updateExecution(executionId, updateFields)
}

// Kiểm tra điều kiện hoàn thành chỉ tiêu mục tiêu
const checkTargetMet = async (quest, execution) => {
  if (!quest.targetValue) {
    return true
  }

  const target = Number(quest.targetValue)

  switch (quest.type) {
  case 'SIMPLE':
    return true

  case 'QUANTITY':
  case 'PROGRESS':
    return Number(execution.progressValue) >= target

  case 'DURATION': {
    // Nếu targetUnit là minutes thì đổi ra giây
    const targetSec = quest.targetUnit === 'minutes' ? target * 60 : target
    return execution.durationSeconds >= targetSec || Number(execution.progressValue) >= target
  }

  case 'FOCUS': {
    const completedFocusSec = await executionsRepository.sumCompletedFocusSeconds(execution.id)
    const targetSec = quest.targetUnit === 'minutes' ? target * 60 : target
    return completedFocusSec >= targetSec || execution.durationSeconds >= targetSec
  }

  default:
    return true
  }
}

// Hoàn thành Execution (IN_PROGRESS -> COMPLETED)
const completeExecution = async (userId, executionId) => {
  const execution = await getExecutionById(userId, executionId)

  if (execution.status === 'COMPLETED') {
    throw new ApiError(409, 'Execution is already completed', 'EXECUTION_ALREADY_COMPLETED')
  }

  if (execution.status === 'PLANNED') {
    throw new ApiError(400, 'Execution must be started before it can be completed', 'EXECUTION_NOT_STARTED')
  }

  if (execution.status !== 'IN_PROGRESS') {
    throw new ApiError(400, `Cannot complete an execution with status ${execution.status}`, 'INVALID_STATE_TRANSITION')
  }

  const quest = execution.quest

  // 1. Kiểm tra chỉ tiêu mục tiêu
  const isTargetMet = await checkTargetMet(quest, execution)
  if (!isTargetMet) {
    throw new ApiError(400, 'Target condition for this quest has not been met yet', 'TARGET_NOT_MET')
  }

  // 2. Kiểm tra điều kiện bằng chứng bắt buộc (nếu có)
  if (quest.proofRequirement === 'REQUIRED') {
    const hasProof = await proofsRepository.hasValidProof(executionId)
    if (!hasProof) {
      throw new ApiError(400, 'This quest requires at least one proof before completion', 'PROOF_REQUIRED')
    }
  }

  // 3. Transaction hoàn thành nguyên tử, chống trùng thưởng (advisory lock) và cập nhật Streak
  return await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quest_exec:${execution.questId}`}))`

    const completedAt = new Date()

    // Kiểm tra lại xem có execution nào khác cùng occurrence (hoặc non-recurring) đã COMPLETED chưa
    const [completedList, activeRecurringSchedule] = await Promise.all([
      executionsRepository.findQuestExecutionsByStatuses(execution.questId, ['COMPLETED'], tx),
      executionsRepository.findActiveRecurringSchedule(execution.questId, tx)
    ])

    if (completedList.length > 0) {
      if (!activeRecurringSchedule) {
        throw new ApiError(409, 'This non-recurring quest has already been completed', 'QUEST_ALREADY_COMPLETED')
      }
      const tz = activeRecurringSchedule.timezone || 'UTC'
      const targetRef = execution.scheduledAt || execution.startedAt || completedAt
      const targetKey = formatOccurrenceDateKey(targetRef, tz)
      const dupOccurrence = completedList.some((ex) => {
        const ref = ex.scheduledAt || ex.completedAt || ex.startedAt
        return ref ? formatOccurrenceDateKey(ref, tz) === targetKey : false
      })
      if (dupOccurrence) {
        throw new ApiError(
          409,
          'This recurring quest occurrence has already been completed',
          'EXECUTION_OCCURRENCE_ALREADY_COMPLETED'
        )
      }
    }

    const claimed = await executionsRepository.completeExecutionAtomically(
      executionId,
      completedAt,
      tx
    )

    if (claimed.count === 0) {
      throw new ApiError(409, 'Execution is already completed', 'EXECUTION_ALREADY_COMPLETED')
    }

    const completedExecution = await executionsRepository.findExecutionById(executionId, tx)

    // Trao thưởng XP & Coins nếu có cấu hình
    const xpReward = quest.xpReward || 0
    const coinReward = quest.coinReward || 0

    if (xpReward > 0 || coinReward > 0) {
      await executionsRepository.awardRewards(userId, xpReward, coinReward, tx, executionId)
    }

    // Ghi nhận tiến trình Streak (idempotent theo ngày nghiệp vụ của User)
    await streaksService.recordQualifyingCompletion(userId, completedAt, tx)

    return {
      execution: completedExecution,
      rewardsEarned: {
        xp: xpReward,
        coin: coinReward
      }
    }
  })
}

// Bỏ qua Execution (PLANNED -> SKIPPED)
const skipExecution = async (userId, executionId) => {
  const execution = await getExecutionById(userId, executionId)

  if (execution.status !== 'PLANNED') {
    throw new ApiError(400, 'Only planned executions can be skipped', 'CANNOT_SKIP_EXECUTION')
  }

  return await executionsRepository.updateExecution(executionId, {
    status: 'SKIPPED'
  })
}

// Từ bỏ Execution giữa chừng (IN_PROGRESS -> ABANDONED)
const abandonExecution = async (userId, executionId) => {
  const execution = await getExecutionById(userId, executionId)

  if (execution.status !== 'IN_PROGRESS') {
    throw new ApiError(400, 'Only in-progress executions can be abandoned', 'CANNOT_ABANDON_EXECUTION')
  }

  return await executionsRepository.updateExecution(executionId, {
    status: 'ABANDONED',
    abandonedAt: new Date()
  })
}

export const executionsService = {
  getExecutions,
  getExecutionById,
  createExecution,
  startExecution,
  updateProgress,
  completeExecution,
  skipExecution,
  abandonExecution
}
