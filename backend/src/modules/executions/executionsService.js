import { executionsRepository } from './executionsRepository.js'
import { questsRepository } from '../quests/questsRepository.js'
import { proofsRepository } from '../proofs/proofsRepository.js'
import { calculateExecutionRewards } from '../gamification/rewardFormula.js'
import { gamificationService } from '../gamification/gamificationService.js'
import { notificationsService } from '../notifications/notificationsService.js'
import { emitToUser } from '../../realtime/socketServer.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'

const getBusinessTodayStr = () => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  return formatter.format(new Date())
}

const getBusinessTodayDateOnly = () => {
  return new Date(`${getBusinessTodayStr()}T00:00:00.000Z`)
}

const getBusinessDayStart = () => {
  return new Date(`${getBusinessTodayStr()}T00:00:00.000+07:00`)
}

const ensureNotCompletedToday = async (userId, questId, excludeExecutionId = null) => {
  const existing = await prisma.questExecution.findFirst({
    where: {
      userId,
      questId,
      status: 'COMPLETED',
      completedAt: { gte: getBusinessDayStart() },
      ...(excludeExecutionId ? { id: { not: excludeExecutionId } } : {})
    },
    select: { id: true }
  })
  if (existing) {
    throw new ApiError(
      409,
      'Nhiệm vụ này đã hoàn thành trong ngày hôm nay, hãy quay lại sau 00:00',
      'ALREADY_COMPLETED_TODAY'
    )
  }
}

const recordDailyExecutionStreak = async (userId, tx) => {
  let rule = await tx.streakRule.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'asc' }
  })

  if (!rule) {
    rule = await tx.streakRule.create({
      data: {
        userId,
        ruleType: 'DAILY_QUEST',
        frequency: 'DAILY',
        isActive: true
      }
    })
  }

  const today = getBusinessTodayDateOnly()
  const existing = await tx.streak.findUnique({
    where: { userId_ruleId: { userId, ruleId: rule.id } }
  })

  if (!existing) {
    return await tx.streak.create({
      data: {
        userId,
        ruleId: rule.id,
        currentCount: 1,
        longestCount: 1,
        multiplierLocked: false,
        lastQualifiedDate: today,
        startedAt: today
      }
    })
  }

  if (existing.lastQualifiedDate) {
    const lastDate = new Date(`${existing.lastQualifiedDate.toISOString().slice(0, 10)}T00:00:00.000Z`)
    const diffDays = Math.round((today.getTime() - lastDate.getTime()) / (1000 * 3600 * 24))

    if (diffDays <= 0) {
      return existing
    }

    if (diffDays === 1 && existing.currentCount > 0) {
      const nextCount = existing.currentCount + 1
      return await tx.streak.update({
        where: { id: existing.id },
        data: {
          currentCount: nextCount,
          longestCount: Math.max(existing.longestCount, nextCount),
          multiplierLocked: false,
          lastQualifiedDate: today
        }
      })
    }
  }

  // Bị mất chuỗi (currentCount === 0 hoặc bỏ lỡ ngày diffDays > 1):
  // Đặt về 1 và khóa nhân thưởng (0%) cho đến khi hoàn thành thêm ngày tiếp theo (+1).
  return await tx.streak.update({
    where: { id: existing.id },
    data: {
      currentCount: 1,
      longestCount: Math.max(existing.longestCount, 1),
      multiplierLocked: true,
      lastQualifiedDate: today,
      startedAt: today
    }
  })
}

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

  await ensureNotCompletedToday(userId, executionData.questId)

  const startImmediately = executionData.startImmediately === true
  const status = startImmediately ? 'IN_PROGRESS' : 'PLANNED'
  const startedAt = startImmediately ? new Date() : null
  const scheduledAt = executionData.scheduledAt ? new Date(executionData.scheduledAt) : (startImmediately ? null : new Date())

  return await executionsRepository.createExecution({
    questId: executionData.questId,
    userId,
    scheduleId: executionData.scheduleId || null,
    status,
    scheduledAt,
    startedAt,
    progressValue: 0,
    durationSeconds: 0
  })
}

// Bắt đầu thực hiện Execution (PLANNED -> IN_PROGRESS)
const startExecution = async (userId, executionId) => {
  const execution = await getExecutionById(userId, executionId)
  await ensureNotCompletedToday(userId, execution.questId, executionId)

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

  await ensureNotCompletedToday(userId, execution.questId, executionId)

  if (execution.status === 'PLANNED') {
    throw new ApiError(400, 'Execution must be started before it can be completed', 'EXECUTION_NOT_STARTED')
  }

  if (execution.status === 'ABANDONED') {
    throw new ApiError(400, 'Task execution has been cancelled', 'TASK_CANCELLED_OR_EXPIRED')
  }

  if (execution.status !== 'IN_PROGRESS') {
    throw new ApiError(400, `Cannot complete an execution with status ${execution.status}`, 'INVALID_STATE_TRANSITION')
  }

  const quest = execution.quest
  if (quest.dueAt && new Date(quest.dueAt).getTime() < Date.now()) {
    throw new ApiError(400, 'Task has expired past its due date', 'TASK_CANCELLED_OR_EXPIRED')
  }

  // 1. Kiểm tra chỉ tiêu mục tiêu
  const isTargetMet = await checkTargetMet(quest, execution)
  if (!isTargetMet) {
    throw new ApiError(400, 'Target condition for this quest has not been met yet', 'TARGET_NOT_MET')
  }

  // 2. Bắt buộc có ít nhất 1 ảnh xác thực (QuestProof) trước khi hoàn thành
  const hasProof = await proofsRepository.hasValidProof(executionId)
  if (!hasProof) {
    throw new ApiError(400, 'Cần nộp ảnh xác thực trước khi hoàn thành nhiệm vụ', 'PROOF_REQUIRED')
  }

  // 3. Transaction hoàn thành nguyên tử, cập nhật Streak & cộng thưởng (idempotent)
  const result = await prisma.$transaction(async (tx) => {
    const completedAt = new Date()
    const claimed = await executionsRepository.completeExecutionAtomically(
      executionId,
      completedAt,
      tx
    )

    if (claimed.count === 0) {
      throw new ApiError(409, 'Execution is already completed', 'EXECUTION_ALREADY_COMPLETED')
    }

    const completedExecution = await executionsRepository.findExecutionById(executionId, tx)
    const isJourneyQuest = Boolean(quest.goalId)
    const streakRecord = isJourneyQuest
      ? { currentCount: 0, multiplierLocked: false }
      : await recordDailyExecutionStreak(userId, tx)

    const rewards = calculateExecutionRewards({
      questXpReward: quest.xpReward,
      questCoinReward: quest.coinReward,
      currentStreak: streakRecord.currentCount,
      streakMultiplierLocked: Boolean(streakRecord.multiplierLocked),
      isJourneyQuest
    })

    const xpKey = `exec_xp_${executionId}`
    const coinKey = `exec_coin_${executionId}`
    const existingXpTx = await tx.xpTransaction.findUnique({ where: { idempotencyKey: xpKey } })
    let updatedGamification = null

    if (!existingXpTx && (rewards.xp > 0 || rewards.coin > 0)) {
      if (rewards.xp > 0) {
        await tx.xpTransaction.create({
          data: {
            userId,
            amount: rewards.xp,
            sourceType: 'QUEST_EXECUTION',
            sourceId: executionId,
            idempotencyKey: xpKey,
            description: `Hoàn thành "${quest.title}" (Chuỗi ${streakRecord.currentCount} ngày, +${rewards.streakBonusPct}%)`
          }
        })
      }
      if (rewards.coin > 0) {
        await tx.coinTransaction.create({
          data: {
            userId,
            amount: BigInt(rewards.coin),
            transactionType: 'EARNED',
            sourceType: 'QUEST_EXECUTION',
            sourceId: executionId,
            idempotencyKey: coinKey,
            description: `Hoàn thành "${quest.title}" (Chuỗi ${streakRecord.currentCount} ngày, +${rewards.streakBonusPct}%)`
          }
        })
      }
      updatedGamification = await executionsRepository.awardRewards(userId, rewards.xp, rewards.coin, tx)
    }

    return {
      execution: completedExecution,
      rewardsEarned: {
        xp: rewards.xp,
        coin: rewards.coin,
        baseXp: rewards.baseXp,
        baseCoin: rewards.baseCoin,
        streakBonusPct: rewards.streakBonusPct,
        currentStreak: streakRecord.currentCount,
        streakMultiplierLocked: Boolean(streakRecord.multiplierLocked)
      },
      gamification: updatedGamification
        ? {
          totalXp: Number(updatedGamification.totalXp),
          level: updatedGamification.level,
          coinBalance: Number(updatedGamification.coinBalance),
          streak: streakRecord.currentCount
        }
        : null
    }
  })

  if (result.gamification) {
    emitToUser(userId, 'gamification:updated', {
      ...result.gamification,
      rewardsEarned: result.rewardsEarned
    })
  }

  if (result.rewardsEarned.xp > 0 || result.rewardsEarned.coin > 0) {
    void notificationsService.notifyUser(userId, {
      type: 'QUEST_REWARD',
      title: `+${result.rewardsEarned.xp} XP • +${result.rewardsEarned.coin} Coin từ ${quest.title}`,
      body:
        !quest.goalId && result.rewardsEarned.currentStreak > 0
          ? `Hoàn thành "${quest.title}" (Chuỗi ${result.rewardsEarned.currentStreak} ngày, +${result.rewardsEarned.streakBonusPct}%)`
          : `Hoàn thành "${quest.title}"`,
      data: { executionId, questId: quest.id }
    })
  }

  let bonusEarned = null
  if (!quest.goalId && (quest.targetUnit === 'habit' || quest.targetUnit === 'daily')) {
    const completedTodayOfType = await prisma.questExecution.count({
      where: {
        userId,
        status: 'COMPLETED',
        completedAt: { gte: getBusinessDayStart() },
        quest: { targetUnit: quest.targetUnit, goalId: null }
      }
    })
    const threshold = quest.targetUnit === 'habit' ? 2 : 5
    if (completedTodayOfType > threshold) {
      bonusEarned = await gamificationService.claimDailyBonus(userId, {
        reason: `Vượt mức Daily: ${quest.title}`,
        sourceId: executionId
      })
    }
  }

  return {
    execution: result.execution,
    rewardsEarned: result.rewardsEarned,
    ...(bonusEarned ? { bonusEarned } : {})
  }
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

  return await prisma.$transaction(async (tx) => {
    // Trả Daily/Habit về nguyên trạng ban đầu sạch sẽ: xóa execution vừa hủy & tắt QuestSchedule active
    if (!execution.quest?.goalId) {
      await tx.questExecution.delete({
        where: { id: executionId }
      })
      await tx.questSchedule.updateMany({
        where: {
          questId: execution.questId,
          isActive: true
        },
        data: { isActive: false }
      })
      return { id: executionId, questId: execution.questId, status: 'ABANDONED', deleted: true }
    }

    return await executionsRepository.updateExecution(
      executionId,
      {
        status: 'ABANDONED',
        abandonedAt: new Date()
      },
      tx
    )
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
