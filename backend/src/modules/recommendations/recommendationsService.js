import { recommendationsRepository } from './recommendationsRepository.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { aiPipelineClient } from '../../common/clients/aiPipelineClient.js'

const REFRESH_COOLDOWN_MS = 15 * 60 * 1000
const lastRefreshByUser = new Map()

export const clearRefreshCooldownForTests = () => {
  lastRefreshByUser.clear()
}

export const checkRefreshCooldown = (userId, options = {}) => {
  const nowMs = options.nowMs ?? Date.now()
  const force = Boolean(options.force)
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV
  const cooldownMs = options.cooldownMs ?? REFRESH_COOLDOWN_MS

  if (force && nodeEnv !== 'production') {
    lastRefreshByUser.set(userId, nowMs)
    return { allowed: true, retryAfterSeconds: 0 }
  }

  const lastMs = lastRefreshByUser.get(userId)
  if (lastMs && nowMs - lastMs < cooldownMs) {
    const retryAfterSeconds = Math.ceil((cooldownMs - (nowMs - lastMs)) / 1000)
    throw new ApiError(
      429,
      `Vui lòng chờ ${Math.ceil(retryAfterSeconds / 60)} phút trước khi làm mới gợi ý lại.`,
      'RECOMMENDATION_REFRESH_COOLDOWN',
      [{ retryAfterSeconds }]
    )
  }

  lastRefreshByUser.set(userId, nowMs)
  return { allowed: true, retryAfterSeconds: 0 }
}

const formatRecommendationRecord = (rec) => {
  const p = rec.payload && typeof rec.payload === 'object' ? rec.payload : {}
  return {
    ...rec,
    title: p.title || rec.type,
    reason: p.reason || '',
    priorityScore: Number(p.priorityScore ?? 50),
    expiresAt: p.expiresAt || null,
    dataSource: p.dataSource || 'LIVE',
    actionPayload: p.actionPayload || null
  }
}

export const sortAndFormatRecommendations = (records, statusFilter = 'PENDING', now = new Date()) => {
  const nowMs = now.getTime()
  return records
    .map(formatRecommendationRecord)
    .filter((item) => {
      if (statusFilter === 'PENDING' && item.expiresAt) {
        const expMs = new Date(item.expiresAt).getTime()
        if (!Number.isNaN(expMs) && expMs <= nowMs) {
          return false
        }
      }
      return true
    })
    .sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) {
        return b.priorityScore - a.priorityScore
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
}

// Fallback cục bộ 0-token khi ai-pipeline chưa khởi chạy
const buildLocalFallbackCandidates = (allowMockFallback) => {
  if (!allowMockFallback) return []
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  return [
    {
      type: 'SCHEDULE_OPTIMIZATION',
      source: 'BACKEND_LOCAL_FALLBACK',
      title: 'Dời lịch về khung giờ vàng 20:00–22:00',
      reason: 'Fox gợi ý ưu tiên khung tối 20:00–22:00 vì đây thường là lúc dễ tập trung sâu nhất.',
      priorityScore: 86,
      expiresAt,
      dataSource: 'MOCK',
      actionPayload: {
        kind: 'RESCHEDULE_QUEST',
        recommendedTimeOfDay: '20:00'
      }
    }
  ]
}

// Lấy danh sách gợi ý (sắp theo priorityScore DESC)
const getRecommendations = async (userId, query = {}) => {
  const status = query.status || 'PENDING'
  const raw = await recommendationsRepository.findUserRecommendations(userId, status)
  return sortAndFormatRecommendations(raw, status)
}

// Làm mới gợi ý từ phân tích 14 ngày + ai-pipeline (hoặc dùng trong Cron 06:00)
const refreshRecommendations = async (userId, options = {}) => {
  const isCron = Boolean(options.isCron)
  if (!isCron) {
    checkRefreshCooldown(userId, { force: options.force })
  }

  const allowMockFallback = isCron
    ? false
    : (process.env.AI_ALLOW_MOCK_RECOMMENDATIONS !== 'false' && process.env.NODE_ENV !== 'production')

  const snapshot = await recommendationsRepository.collectBehavioralSnapshot14d(userId, allowMockFallback)
  const pipelineRes = await aiPipelineClient.analyzeRecommendations(snapshot)

  const candidates = pipelineRes.ok
    ? (pipelineRes.data?.recommendations || [])
    : buildLocalFallbackCandidates(allowMockFallback)

  if (candidates.length === 0) {
    return {
      recommendations: [],
      dataSource: 'LIVE',
      tonePolishMode: 'deterministic'
    }
  }

  const createdRecords = await prisma.$transaction(async (tx) => {
    const types = [...new Set(candidates.map((c) => c.type))]
    await recommendationsRepository.expirePendingByTypes(userId, types, tx)

    const inserted = []
    for (const c of candidates) {
      const row = await recommendationsRepository.createRecommendation(
        userId,
        {
          type: c.type,
          source: c.source || 'AI_PIPELINE',
          payload: {
            title: c.title,
            reason: c.reason,
            priorityScore: c.priorityScore,
            expiresAt: c.expiresAt,
            dataSource: c.dataSource,
            actionPayload: c.actionPayload
          }
        },
        tx
      )
      inserted.push(row)
    }
    return inserted
  })

  return {
    recommendations: sortAndFormatRecommendations(createdRecords, 'PENDING'),
    dataSource: pipelineRes.ok ? (pipelineRes.data?.dataSource || 'MOCK') : 'MOCK',
    tonePolishMode: pipelineRes.ok ? (pipelineRes.data?.tonePolishMode || 'deterministic') : 'deterministic'
  }
}

// Thực thi hành động tương ứng khi chấp nhận Recommendation (bảo vệ rollback cho LIVE)
export const executeRecommendationAction = async (userId, rec, tx) => {
  const p = rec.payload && typeof rec.payload === 'object' ? rec.payload : {}
  const action = p.actionPayload || null
  const isMock = p.dataSource === 'MOCK'

  if (!action) {
    return { mode: 'NO_ACTION', summary: 'Đã ghi nhận chấp nhận gợi ý.' }
  }

  if (action.kind === 'BUY_STREAK_FREEZE') {
    return {
      mode: isMock ? 'MOCK_SIMULATED' : 'DEEP_LINK',
      targetRoute: action.targetRoute || '/wardrobe/shop',
      summary: 'Mở Cửa hàng Fox để mua Khiên Đóng Băng Chuỗi bảo vệ streak của bạn.'
    }
  }

  if (isMock) {
    return {
      mode: 'MOCK_SIMULATED',
      summary: `Đã mô phỏng thực thi gợi ý (${action.kind}) trên dữ liệu mẫu.`
    }
  }

  if (action.kind === 'RESCHEDULE_QUEST' && action.scheduleId && action.recommendedTimeOfDay) {
    const existing = await tx.questSchedule.findUnique({
      where: { id: action.scheduleId },
      include: { quest: true }
    })
    if (!existing || existing.quest.userId !== userId) {
      throw new ApiError(404, 'Schedule to optimize no longer exists', 'SCHEDULE_NOT_FOUND')
    }
    const nextRule = existing.recurrenceRule && typeof existing.recurrenceRule === 'object'
      ? { ...existing.recurrenceRule, timeOfDay: action.recommendedTimeOfDay }
      : { frequency: 'DAILY', timeOfDay: action.recommendedTimeOfDay }

    await tx.questSchedule.update({
      where: { id: existing.id },
      data: { recurrenceRule: nextRule }
    })
    return {
      mode: 'LIVE',
      summary: `Đã cập nhật lịch sang khung giờ ${action.recommendedTimeOfDay}.`
    }
  }

  if (action.kind === 'SPLIT_QUEST' && action.questId && Array.isArray(action.suggestedSubQuests)) {
    const parentQuest = await tx.quest.findUnique({ where: { id: action.questId } })
    if (!parentQuest || parentQuest.userId !== userId || parentQuest.deletedAt) {
      throw new ApiError(404, 'Parent quest to split no longer exists', 'QUEST_NOT_FOUND')
    }

    // Giữ nguyên Quest gốc ở trạng thái ACTIVE, chỉ thêm các micro-quests hỗ trợ
    for (const sub of action.suggestedSubQuests) {
      await tx.quest.create({
        data: {
          userId,
          goalId: parentQuest.goalId,
          milestoneId: parentQuest.milestoneId,
          title: String(sub.title || 'Bước nhỏ').slice(0, 120),
          description: `Tách từ nhiệm vụ "${parentQuest.title}" bởi Fox AI.`,
          type: sub.type || 'SIMPLE',
          priority: parentQuest.priority,
          status: 'ACTIVE',
          estimatedDurationSeconds: sub.estimatedDurationSeconds || 600,
          xpReward: 25,
          coinReward: 10
        }
      })
    }
    return {
      mode: 'LIVE',
      summary: `Đã tạo ${action.suggestedSubQuests.length} nhiệm vụ nhỏ (nhiệm vụ gốc vẫn được giữ nguyên).`
    }
  }

  if (action.kind === 'JOIN_CHALLENGE' && action.challengeId) {
    const challenge = await tx.challenge.findUnique({ where: { id: action.challengeId } })
    if (!challenge || challenge.status === 'CANCELLED' || challenge.status === 'COMPLETED') {
      throw new ApiError(400, 'Challenge is no longer active', 'CHALLENGE_INACTIVE')
    }
    const existingMember = await tx.challengeMember.findUnique({
      where: { challengeId_userId: { challengeId: challenge.id, userId } }
    })
    if (existingMember && existingMember.status === 'ACCEPTED') {
      throw new ApiError(400, 'Already participating in this challenge', 'ALREADY_JOINED')
    }
    await tx.challengeMember.upsert({
      where: { challengeId_userId: { challengeId: challenge.id, userId } },
      update: { status: 'ACCEPTED', joinedAt: new Date() },
      create: { challengeId: challenge.id, userId, status: 'ACCEPTED', joinedAt: new Date(), progress: 0 }
    })
    return {
      mode: 'LIVE',
      summary: `Đã tham gia thử thách "${challenge.name}".`
    }
  }

  return { mode: 'NO_ACTION', summary: 'Đã chấp nhận gợi ý.' }
}

// Chấp nhận gợi ý (Atomic: nếu thao tác LIVE thất bại -> rollback và giữ PENDING)
const acceptRecommendation = async (userId, recommendationId) => {
  const { updated, executionResult } = await prisma.$transaction(async (tx) => {
    const rec = await recommendationsRepository.findRecommendationById(recommendationId, tx)
    if (!rec || rec.userId !== userId) {
      throw new ApiError(404, 'Recommendation not found', 'RECOMMENDATION_NOT_FOUND')
    }

    if (rec.status !== 'PENDING') {
      throw new ApiError(400, 'Recommendation is not pending', 'INVALID_STATUS')
    }

    const result = await executeRecommendationAction(userId, rec, tx)
    const saved = await recommendationsRepository.updateRecommendationStatus(
      recommendationId,
      'ACCEPTED',
      { acceptedAt: new Date() },
      tx
    )
    return { updated: saved, executionResult: result }
  })

  return {
    success: true,
    data: {
      ...formatRecommendationRecord(updated),
      executionResult
    },
    executionResult,
    message: 'Recommendation accepted successfully'
  }
}

// Từ chối / bỏ qua gợi ý (hỗ trợ cả /reject và /dismiss)
const rejectRecommendation = async (userId, recommendationId, dismissed = false) => {
  const rec = await recommendationsRepository.findRecommendationById(recommendationId)
  if (!rec || rec.userId !== userId) {
    throw new ApiError(404, 'Recommendation not found', 'RECOMMENDATION_NOT_FOUND')
  }

  if (rec.status !== 'PENDING') {
    throw new ApiError(400, 'Recommendation is not pending', 'INVALID_STATUS')
  }

  const nextPayload = rec.payload && typeof rec.payload === 'object'
    ? { ...rec.payload, dismissed }
    : { dismissed }

  const updated = await recommendationsRepository.updateRecommendationStatus(recommendationId, 'REJECTED', {
    rejectedAt: new Date(),
    payload: nextPayload
  })

  return {
    success: true,
    data: formatRecommendationRecord(updated),
    message: dismissed ? 'Recommendation dismissed' : 'Recommendation rejected'
  }
}

export const recommendationsService = {
  getRecommendations,
  refreshRecommendations,
  acceptRecommendation,
  rejectRecommendation
}
