import { aiPlansRepository } from './aiPlansRepository.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { aiPipelineClient } from '../../common/clients/aiPipelineClient.js'
import { getBusinessDayBoundaries } from '../../common/utils/businessDay.js'

const VALID_QUEST_TYPES = new Set(['SIMPLE', 'QUANTITY', 'DURATION', 'PROGRESS', 'FOCUS'])

export const normalizeAiPlanInput = (input = {}) => {
  const durationDays = Number(input.durationDays ?? input.timeframeDays ?? 30)
  const availableMinutesPerDay = Number(input.availableMinutesPerDay ?? input.dailyAvailableMinutes ?? 60)
  return {
    prompt: String(input.prompt || '').trim(),
    timeframeDays: durationDays,
    durationDays,
    dailyAvailableMinutes: availableMinutesPerDay,
    availableMinutesPerDay,
    level: input.level || 'BEGINNER',
    targetCategory: input.targetCategory || 'Phát triển bản thân',
    timezone: input.timezone || process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh'
  }
}

// Fallback cục bộ khi ai-pipeline chưa khởi chạy (giữ nguyên contract cũ)
const synthesizePlanFallback = (normalizedInput, feedback = null) => {
  const {
    prompt,
    durationDays,
    availableMinutesPerDay,
    targetCategory,
    level
  } = normalizedInput

  return {
    title: `Lộ trình chinh phục: ${prompt}`,
    category: targetCategory,
    timeframeDays: durationDays,
    dailyAvailableMinutes: availableMinutesPerDay,
    level,
    feedbackNote: feedback ? `Đã điều chỉnh theo góp ý: ${feedback}` : undefined,
    goal: {
      title: `Hoàn thành mục tiêu: ${prompt}`.slice(0, 100),
      description: `Lộ trình chi tiết do AI thiết kế tối ưu trong ${durationDays} ngày, mỗi ngày dành khoảng ${availableMinutesPerDay} phút.`,
      durationDays
    },
    milestones: [
      {
        title: 'Giai đoạn 1: Khởi động & Xây dựng nền tảng',
        description: 'Làm quen và tạo nhịp thực hiện ổn định.',
        position: 1,
        quests: [
          {
            title: `Tìm hiểu kiến thức tổng quan về ${prompt}`.slice(0, 120),
            description: 'Đọc tài liệu, tìm hiểu các nguyên tắc cơ bản và chuẩn bị công cụ cần thiết.',
            priority: 2,
            type: 'SIMPLE',
            estimatedDurationSeconds: availableMinutesPerDay * 60,
            xpReward: 50,
            coinReward: 20,
            scheduleSuggestion: {
              scheduleType: 'RECURRING',
              timeOfDay: '20:00',
              daysOfWeek: [1, 2, 3, 4, 5]
            }
          },
          {
            title: 'Lập danh sách việc cần làm cụ thể cho tuần đầu tiên',
            description: 'Lên checklist các hành động nhỏ cần thực hiện hằng ngày.',
            priority: 1,
            type: 'SIMPLE',
            estimatedDurationSeconds: 30 * 60,
            xpReward: 30,
            coinReward: 10,
            scheduleSuggestion: {
              scheduleType: 'ONE_TIME',
              timeOfDay: '20:30'
            }
          }
        ]
      },
      {
        title: 'Giai đoạn 2: Thực hành & Tăng tốc',
        description: 'Thực hành chuyên sâu mỗi ngày.',
        position: 2,
        quests: [
          {
            title: `Luyện tập chuyên sâu hàng ngày về ${prompt}`.slice(0, 120),
            description: 'Thực hành đều đặn theo khung giờ cố định.',
            priority: 3,
            type: 'FOCUS',
            estimatedDurationSeconds: availableMinutesPerDay * 60,
            xpReward: 100,
            coinReward: 50,
            scheduleSuggestion: {
              scheduleType: 'RECURRING',
              timeOfDay: '20:00',
              daysOfWeek: [1, 3, 5, 6]
            }
          }
        ]
      },
      {
        title: 'Giai đoạn 3: Đánh giá & Hoàn thiện mục tiêu',
        description: 'Tổng kết tiến độ và chốt thành quả.',
        position: 3,
        quests: [
          {
            title: 'Tổng kết kết quả và ghi nhận thành tựu',
            description: 'Đối chiếu kết quả đạt được so với mục tiêu ban đầu đặt ra.',
            priority: 2,
            type: 'PROGRESS',
            estimatedDurationSeconds: 45 * 60,
            xpReward: 150,
            coinReward: 80
          }
        ]
      }
    ],
    generationMeta: {
      provider: 'deterministic-fallback',
      model: 'backend-local-fallback-v1',
      fallbackUsed: true
    }
  }
}

export const getDailyAiPlanLimit = () => {
  const parsed = Number(process.env.AI_PLAN_DAILY_LIMIT || 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10
}

// Kiểm tra giới hạn lượt sinh + tái tạo trong ngày theo múi giờ vận hành
export const enforceDailyAiPlanLimit = async (userId, deps = {}) => {
  const db = deps.prismaClient || prisma
  const limit = deps.dailyLimit || getDailyAiPlanLimit()
  const timezone = deps.timezone || process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh'
  const { todayStartUtc } = getBusinessDayBoundaries(deps.now || new Date(), timezone)

  const usedToday = await db.behaviorEvent.count({
    where: {
      userId,
      eventType: { in: ['AI_PLAN_GENERATED', 'AI_PLAN_REGENERATED'] },
      occurredAt: { gte: todayStartUtc }
    }
  })

  if (usedToday >= limit) {
    throw new ApiError(
      429,
      `Bạn đã dùng hết ${limit} lượt sinh/tái tạo kế hoạch AI trong hôm nay. Hãy quay lại vào ngày mai.`,
      'AI_PLAN_RATE_LIMITED'
    )
  }

  return { usedToday, limit }
}

const recordAiPlanEvent = async (userId, eventType, planId, metadata = {}) => {
  try {
    await prisma.behaviorEvent.create({
      data: {
        userId,
        eventType,
        source: 'AI_PLANS_SERVICE',
        entityType: 'AI_PLAN',
        entityId: planId,
        metadata,
        occurredAt: new Date()
      }
    })
  } catch {
    // Do not break user flow if audit logging fails
  }
}

// Xây dựng payload hợp lệ 100% với Prisma schema (Goal có startDate/dueDate, không có priority)
export const buildApplyTransactionPayload = (planData, fallbackInput = {}, now = new Date()) => {
  const durationDays = Math.max(
    1,
    Number(planData?.goal?.durationDays || planData?.timeframeDays || fallbackInput?.durationDays || fallbackInput?.timeframeDays || 30)
  )
  const startDate = new Date(now)
  const dueDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000)
  const timezone = fallbackInput?.timezone || process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh'

  const goal = {
    title: String(planData?.goal?.title || planData?.title || 'Hành trình AI').slice(0, 120),
    description: planData?.goal?.description || null,
    startDate,
    dueDate,
    status: 'ACTIVE'
  }

  const milestones = Array.isArray(planData?.milestones)
    ? planData.milestones.map((m, idx) => ({
      title: String(m.title || `Giai đoạn ${idx + 1}`).slice(0, 120),
      description: m.description || null,
      position: Number.isInteger(m.position) && m.position > 0 ? m.position : idx + 1,
      status: 'ACTIVE',
      quests: Array.isArray(m.quests)
        ? m.quests.map((q) => {
          const safeType = VALID_QUEST_TYPES.has(q.type) ? q.type : 'SIMPLE'
          const sched = q.scheduleSuggestion
          let schedule = null
          if (sched && typeof sched.timeOfDay === 'string') {
            const scheduleType = sched.scheduleType === 'ONE_TIME' ? 'ONE_TIME' : 'RECURRING'
            schedule = {
              scheduleType,
              timezone,
              startAt: startDate,
              endAt: dueDate,
              recurrenceRule: scheduleType === 'RECURRING'
                ? {
                  frequency: 'WEEKLY',
                  daysOfWeek: Array.isArray(sched.daysOfWeek) && sched.daysOfWeek.length > 0
                    ? sched.daysOfWeek
                    : [1, 2, 3, 4, 5],
                  timeOfDay: sched.timeOfDay
                }
                : null,
              isActive: true
            }
          }
          return {
            title: String(q.title || 'Nhiệm vụ mới').slice(0, 120),
            description: q.description || null,
            priority: Math.max(0, Math.min(3, Number(q.priority || 1))),
            type: safeType,
            status: 'ACTIVE',
            estimatedDurationSeconds: q.estimatedDurationSeconds ? Number(q.estimatedDurationSeconds) : null,
            xpReward: Number(q.xpReward || 50),
            coinReward: Number(q.coinReward || 20),
            schedule
          }
        })
        : []
    }))
    : []

  return { goal, milestones }
}

// Danh sách kế hoạch AI của user
const listAiPlans = async (userId) => {
  return await aiPlansRepository.findUserAiPlans(userId)
}

// Yêu cầu AI sinh kế hoạch
const createAiPlan = async (userId, inputData) => {
  await enforceDailyAiPlanLimit(userId)

  const normalized = normalizeAiPlanInput(inputData)
  const pipelineRes = await aiPipelineClient.generatePlan(normalized)
  const generatedPlan = pipelineRes.ok
    ? pipelineRes.data
    : synthesizePlanFallback(normalized)

  const modelName = generatedPlan?.generationMeta?.model || 'gemini-2.5-flash'
  const created = await aiPlansRepository.createAiPlan(userId, normalized, generatedPlan, modelName)

  await recordAiPlanEvent(userId, 'AI_PLAN_GENERATED', created.id, {
    provider: generatedPlan?.generationMeta?.provider || 'deterministic-fallback',
    model: modelName
  })

  return created
}

// Lấy chi tiết kế hoạch theo ID
const getAiPlanById = async (userId, planId) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }
  return plan
}

// Yêu cầu tái tạo kế hoạch dựa trên phản hồi
const regenerateAiPlan = async (userId, planId, feedback) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }

  await enforceDailyAiPlanLimit(userId)

  const normalized = normalizeAiPlanInput(plan.input || {})
  const pipelineRes = await aiPipelineClient.regeneratePlan({
    ...normalized,
    feedback: feedback || ''
  })

  const newGeneratedPlan = pipelineRes.ok
    ? pipelineRes.data
    : synthesizePlanFallback(normalized, feedback)

  const updated = await aiPlansRepository.updateAiPlan(planId, {
    generatedPlan: newGeneratedPlan,
    model: newGeneratedPlan?.generationMeta?.model || plan.model,
    status: 'DRAFT'
  })

  await recordAiPlanEvent(userId, 'AI_PLAN_REGENERATED', planId, {
    provider: newGeneratedPlan?.generationMeta?.provider || 'deterministic-fallback',
    hasFeedback: Boolean(feedback)
  })

  return updated
}

// Cập nhật bản nháp kế hoạch
const updateAiPlan = async (userId, planId, generatedPlan) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }

  return await aiPlansRepository.updateAiPlan(planId, {
    generatedPlan
  })
}

// Chấp nhận và áp dụng kế hoạch vào Goal, Milestone, Quest, QuestSchedule thực tế (Atomic)
const acceptAiPlan = async (userId, planId) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }

  if (plan.status === 'APPLIED') {
    throw new ApiError(400, 'AI Plan has already been applied', 'PLAN_ALREADY_APPLIED')
  }

  const planData = plan.generatedPlan
  if (!planData || !planData.goal) {
    throw new ApiError(400, 'Invalid generated plan structure', 'INVALID_PLAN')
  }

  const applyPayload = buildApplyTransactionPayload(planData, plan.input || {})

  const summary = await prisma.$transaction(async (tx) => {
    // 1. Tạo Goal hợp lệ theo Prisma schema
    const goal = await tx.goal.create({
      data: {
        userId,
        ...applyPayload.goal
      }
    })

    let milestoneCount = 0
    let questCount = 0
    let scheduleCount = 0

    // 2. Tạo Milestones, Quests và QuestSchedules
    for (const m of applyPayload.milestones) {
      const milestone = await tx.milestone.create({
        data: {
          goalId: goal.id,
          title: m.title,
          description: m.description,
          position: m.position,
          status: m.status
        }
      })
      milestoneCount += 1

      for (const q of m.quests) {
        const createdQuest = await tx.quest.create({
          data: {
            userId,
            goalId: goal.id,
            milestoneId: milestone.id,
            title: q.title,
            description: q.description,
            priority: q.priority,
            type: q.type,
            status: q.status,
            estimatedDurationSeconds: q.estimatedDurationSeconds,
            xpReward: q.xpReward,
            coinReward: q.coinReward
          }
        })
        questCount += 1

        if (q.schedule) {
          await tx.questSchedule.create({
            data: {
              questId: createdQuest.id,
              ...q.schedule
            }
          })
          scheduleCount += 1
        }
      }
    }

    // 3. Đánh dấu AI Plan là APPLIED và gắn appliedGoalId vào JSON generatedPlan
    await tx.aiPlan.update({
      where: { id: planId },
      data: {
        status: 'APPLIED',
        generatedPlan: {
          ...planData,
          appliedGoalId: goal.id
        }
      }
    })

    return { goalId: goal.id, milestoneCount, questCount, scheduleCount }
  })

  return {
    success: true,
    message: 'AI plan applied successfully to your goals, quests, and schedules',
    goalId: summary.goalId,
    data: summary
  }
}

// Từ chối / hủy kế hoạch AI
const rejectAiPlan = async (userId, planId) => {
  const plan = await aiPlansRepository.findAiPlanById(planId)
  if (!plan || plan.userId !== userId) {
    throw new ApiError(404, 'AI Plan not found', 'PLAN_NOT_FOUND')
  }

  await aiPlansRepository.updateAiPlan(planId, { status: 'REJECTED' })
  return {
    success: true,
    message: 'AI Plan rejected',
    data: { id: planId, status: 'REJECTED' }
  }
}

export const aiPlansService = {
  listAiPlans,
  createAiPlan,
  getAiPlanById,
  regenerateAiPlan,
  updateAiPlan,
  acceptAiPlan,
  rejectAiPlan
}
