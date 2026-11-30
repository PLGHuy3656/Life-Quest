import prisma from '../../config/database.js'
import { aiPipelineClient } from '../../common/clients/aiPipelineClient.js'

const buildLocalGroupAssistFallback = (input, actorName) => {
  const groupTitle = input.groupContext?.groupTitle || 'Nhóm Học Tập LifeQuest'
  if (input.mode === 'STREAK_RISK_NUDGE') {
    const streak = input.groupContext?.currentStreak ?? 9
    return {
      conversationId: input.conversationId,
      mode: input.mode,
      messageKind: 'STREAK_NOTICE',
      content: `🔥 [${groupTitle}] Chuỗi nhóm ${streak} ngày đang cần bạn hoàn thành 1 nhiệm vụ hôm nay!`,
      metadata: { type: 'GROUP_STREAK_AT_RISK', groupTitle, currentStreak: streak, generatedBy: 'backend-fallback' },
      targetPendingUserIds: input.groupContext?.pendingMemberIds || [],
      dataSource: 'MOCK'
    }
  }
  return {
    conversationId: input.conversationId,
    mode: input.mode,
    messageKind: 'QUEST_INVITE',
    content: `🗺️ ${actorName} vừa gửi một gợi ý đồng hành AI vào ${groupTitle}.`,
    metadata: { type: input.mode, groupTitle, generatedBy: 'backend-fallback' },
    targetPendingUserIds: [],
    dataSource: 'MOCK'
  }
}

export const buildGroupAssist = async (userId, actorName, input, deps = {}) => {
  const client = deps.aiPipelineClient || aiPipelineClient
  const db = deps.prismaClient || prisma

  const pipelineRes = await client.requestGroupChatAssist({
    conversationId: input.conversationId,
    mode: input.mode,
    actorName,
    groupContext: input.groupContext
  })

  const messagePayload = pipelineRes.ok
    ? pipelineRes.data
    : buildLocalGroupAssistFallback(input, actorName)

  // Lưu vết phía server qua BehaviorEvent (sẵn sàng nối vào bảng messages/Socket.IO khi Nhánh 1-2 merge)
  const eventRecord = await db.behaviorEvent.create({
    data: {
      userId,
      eventType: 'AI_GROUP_ASSIST',
      source: pipelineRes.ok ? 'AI_PIPELINE' : 'BACKEND_FALLBACK',
      entityType: 'CONVERSATION',
      entityId: input.conversationId,
      metadata: messagePayload,
      occurredAt: new Date()
    }
  })

  return {
    persistedEventId: eventRecord.id,
    messagePayload,
    dataSource: messagePayload.dataSource || 'MOCK',
    contractNote: 'Đã xác thực JWT & lưu BehaviorEvent trên Backend; sẵn sàng nối bảng messages + Socket.IO khi Nhánh 1/2 merge.'
  }
}

export const getFriendSuggestions = async (userId, deps = {}) => {
  const client = deps.aiPipelineClient || aiPipelineClient
  const pipelineRes = await client.requestFriendSuggestions({
    currentUser: { userId, username: 'current_user', displayName: 'Bạn' },
    useMockIfEmpty: true,
    limit: 6
  })
  return {
    ...(pipelineRes.ok ? pipelineRes.data : { userId, suggestions: [], dataSource: 'BACKEND_FALLBACK' }),
    contractNote: 'Đã xác thực JWT & nối qua ai-pipeline /v1/social/friend-suggestions.'
  }
}

export const buildMemoriesCollage = async (userId, actorName, input, deps = {}) => {
  const client = deps.aiPipelineClient || aiPipelineClient
  const db = deps.prismaClient || prisma
  const pipelineRes = await client.requestMemoriesCollage({
    viewerUserId: userId,
    viewerName: actorName,
    collageMode: input?.collageMode || 'FRIENDS_SOCIAL',
    title: input?.title,
    subtitle: input?.subtitle,
    useMockIfEmpty: input?.useMockIfEmpty ?? true
  })
  const data = pipelineRes.ok
    ? pipelineRes.data
    : { eligible: false, skipReason: 'AI_PIPELINE_UNAVAILABLE', excludedPhotos: [] }

  await db.behaviorEvent.create({
    data: {
      userId,
      eventType: 'AI_MEMORIES_COLLAGE',
      source: pipelineRes.ok ? 'AI_PIPELINE' : 'BACKEND_FALLBACK',
      entityType: 'SOCIAL_COLLAGE',
      entityId: userId,
      metadata: { eligible: Boolean(data.eligible), mode: data.collageMode },
      occurredAt: new Date()
    }
  })
  return data
}

export const evaluateChallengeRescue = async (userId, actorName, input, deps = {}) => {
  const client = deps.aiPipelineClient || aiPipelineClient
  const db = deps.prismaClient || prisma
  const pipelineRes = await client.requestChallengeRescue({
    userId,
    userName: actorName,
    ...(input || {})
  })
  const data = pipelineRes.ok
    ? pipelineRes.data
    : { riskLevel: 'AT_RISK', recommendedAction: 'QUICK_RESCUE_QUEST', foxAdvice: 'Chốt nhanh 10 phút để giữ chuỗi!' }

  await db.behaviorEvent.create({
    data: {
      userId,
      eventType: 'AI_CHALLENGE_RESCUE',
      source: pipelineRes.ok ? 'AI_PIPELINE' : 'BACKEND_FALLBACK',
      entityType: 'CHALLENGE',
      entityId: userId,
      metadata: { riskLevel: data.riskLevel, recommendedAction: data.recommendedAction },
      occurredAt: new Date()
    }
  })
  return data
}

export const aiSocialService = {
  buildGroupAssist,
  getFriendSuggestions,
  buildMemoriesCollage,
  evaluateChallengeRescue
}
