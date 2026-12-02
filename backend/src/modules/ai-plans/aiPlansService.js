import { aiPlansRepository } from './aiPlansRepository.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { resolveDefaultTaskRewards } from '../gamification/rewardPolicy.js'
import { generateStructuredPlan, getProviderStatus } from './aiProviderClient.js'
import { validateAndNormalizePlan } from './aiPlanSchema.js'

const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh'
const DAY_MS = 24 * 60 * 60 * 1000

const getStatus = () => getProviderStatus()

const listAiPlans = async (userId) => {
  return await aiPlansRepository.findUserAiPlans(userId)
}

const createAiPlan = async (userId, inputData) => {
  const { rawPlan, model } = await generateStructuredPlan(inputData)
  const validatedPlan = validateAndNormalizePlan(rawPlan, inputData)
  return await aiPlansRepository.createAiPlan(userId, inputData, validatedPlan, model)
}

const getAiPlanById = async (userId, planId) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }
  return plan
}

const regenerateAiPlan = async (userId, planId, feedback) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }
  if (plan.status === 'APPLIED') {
    throw new ApiError(409, 'Applied AI plan cannot be regenerated', 'PLAN_ALREADY_APPLIED')
  }

  const baseInput = plan.input && typeof plan.input === 'object' ? plan.input : {}
  const { rawPlan, model } = await generateStructuredPlan({ ...baseInput, feedback })
  const validatedPlan = validateAndNormalizePlan(rawPlan, baseInput)
  if (feedback) {
    validatedPlan.feedbackNote = `Đã điều chỉnh theo góp ý: ${feedback}`
  }

  return await aiPlansRepository.updateAiPlan(planId, {
    generatedPlan: validatedPlan,
    model,
    status: 'DRAFT'
  })
}

const updateAiPlan = async (userId, planId, generatedPlan) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }
  if (plan.status === 'APPLIED') {
    throw new ApiError(409, 'Applied AI plan cannot be modified', 'PLAN_ALREADY_APPLIED')
  }

  const baseInput = plan.input && typeof plan.input === 'object' ? plan.input : {}
  const validatedPlan = validateAndNormalizePlan(generatedPlan, baseInput)

  return await aiPlansRepository.updateAiPlan(planId, {
    generatedPlan: validatedPlan
  })
}

const acceptAiPlan = async (userId, planId) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }
  if (plan.status === 'REJECTED') {
    throw new ApiError(409, 'Rejected AI plan cannot be applied', 'PLAN_REJECTED')
  }

  // Fast-path idempotent replay when already applied
  if (plan.status === 'APPLIED') {
    const meta = plan.generatedPlan && typeof plan.generatedPlan === 'object'
      ? plan.generatedPlan._appliedMeta || null
      : null
    return {
      success: true,
      idempotentReplay: true,
      message: 'AI plan was already applied',
      goalId: meta?.goalId || null,
      milestoneCount: meta?.milestoneCount ?? 0,
      questCount: meta?.questCount ?? 0,
      scheduleCount: meta?.scheduleCount ?? 0
    }
  }

  const baseInput = plan.input && typeof plan.input === 'object' ? plan.input : {}
  const validatedPlan = validateAndNormalizePlan(plan.generatedPlan, baseInput)

  const applied = await prisma.$transaction(async (tx) => {
    // Atomic CAS guard against concurrent double-click apply
    const claimed = await tx.aiPlan.updateMany({
      where: {
        id: planId,
        userId,
        status: { in: ['DRAFT', 'ACCEPTED'] }
      },
      data: { status: 'APPLIED' }
    })

    if (claimed.count === 0) {
      const current = await tx.aiPlan.findUnique({ where: { id: planId } })
      const meta = current?.generatedPlan && typeof current.generatedPlan === 'object'
        ? current.generatedPlan._appliedMeta || null
        : null
      return {
        idempotentReplay: true,
        goalId: meta?.goalId || null,
        milestoneCount: meta?.milestoneCount ?? 0,
        questCount: meta?.questCount ?? 0,
        scheduleCount: meta?.scheduleCount ?? 0
      }
    }

    const startDate = new Date()
    startDate.setUTCHours(0, 0, 0, 0)
    const timeframeDays = Math.max(1, validatedPlan.timeframeDays || 30)
    const dueDate = new Date(startDate.getTime() + timeframeDays * DAY_MS)

    const goal = await tx.goal.create({
      data: {
        userId,
        title: validatedPlan.goal.title,
        description: validatedPlan.goal.description,
        startDate,
        dueDate,
        status: 'ACTIVE'
      }
    })

    let milestoneCount = 0
    let questCount = 0
    let scheduleCount = 0

    for (const m of validatedPlan.milestones) {
      const milestone = await tx.milestone.create({
        data: {
          goalId: goal.id,
          title: m.title,
          description: m.description,
          position: m.position,
          status: 'ACTIVE'
        }
      })
      milestoneCount += 1

      for (const q of m.quests) {
        // Authoritative backend reward policy (never trust AI/client XP or Coin)
        const authoritativeRewards = resolveDefaultTaskRewards(q.priority)

        const questStart = new Date(startDate.getTime() + (q.dayOffset || 0) * DAY_MS)
        questStart.setUTCHours(2, 0, 0, 0) // 09:00 Asia/Ho_Chi_Minh
        const questDue = q.scheduleType === 'RECURRING'
          ? new Date(dueDate.getTime())
          : new Date(Math.max(questStart.getTime() + 2 * 60 * 60 * 1000, questStart.getTime() + (q.estimatedDurationSeconds || 1800) * 1000))

        const quest = await tx.quest.create({
          data: {
            userId,
            goalId: goal.id,
            milestoneId: milestone.id,
            title: q.title,
            description: q.description,
            priority: authoritativeRewards.priority,
            type: q.type,
            status: 'ACTIVE',
            estimatedDurationSeconds: q.estimatedDurationSeconds,
            xpReward: authoritativeRewards.xpReward,
            coinReward: authoritativeRewards.coinReward,
            startAt: questStart,
            dueAt: questDue
          }
        })
        questCount += 1

        await tx.questSchedule.create({
          data: {
            questId: quest.id,
            scheduleType: q.scheduleType,
            timezone: DEFAULT_TIMEZONE,
            startAt: questStart,
            endAt: questDue,
            recurrenceRule: q.scheduleType === 'RECURRING'
              ? { frequency: q.recurrenceFrequency || 'DAILY', interval: 1 }
              : null,
            isActive: true
          }
        })
        scheduleCount += 1
      }
    }

    const appliedMeta = {
      goalId: goal.id,
      milestoneCount,
      questCount,
      scheduleCount,
      appliedAt: new Date().toISOString()
    }

    await tx.aiPlan.update({
      where: { id: planId },
      data: {
        generatedPlan: {
          ...validatedPlan,
          _appliedMeta: appliedMeta
        }
      }
    })

    return {
      idempotentReplay: false,
      ...appliedMeta
    }
  })

  return {
    success: true,
    idempotentReplay: applied.idempotentReplay,
    message: applied.idempotentReplay
      ? 'AI plan was already applied'
      : 'AI plan applied successfully to your goals, quests, habits, and calendar',
    goalId: applied.goalId,
    milestoneCount: applied.milestoneCount,
    questCount: applied.questCount,
    scheduleCount: applied.scheduleCount
  }
}

const rejectAiPlan = async (userId, planId) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }
  if (plan.status === 'APPLIED') {
    throw new ApiError(409, 'Applied AI plan cannot be rejected', 'PLAN_ALREADY_APPLIED')
  }

  await aiPlansRepository.updateAiPlan(planId, { status: 'REJECTED' })
  return { success: true, message: 'AI Plan rejected' }
}

export const aiPlansService = {
  getStatus,
  listAiPlans,
  createAiPlan,
  getAiPlanById,
  regenerateAiPlan,
  updateAiPlan,
  acceptAiPlan,
  rejectAiPlan
}
