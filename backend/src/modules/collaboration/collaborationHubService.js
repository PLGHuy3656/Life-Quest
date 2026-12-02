import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { conversationChanged } from '../../realtime/messengerEvents.js'
import { socialStreakService } from './socialStreakService.js'

/**
 * Idempotently provisions ONE participant-owned Quest (and recurring schedule if source was a Habit)
 * strictly upon explicit acceptance. Never clones private owner notes, proofs, or unrelated records.
 */
async function ensureParticipantQuestTx(tx, { userId, existingQuestId = null, sourceQuestId = null, fallbackTitle = 'Hoạt động đồng hành' }) {
  if (existingQuestId) {
    const existing = await tx.quest.findFirst({
      where: { id: existingQuestId, userId, deletedAt: null },
      select: { id: true }
    })
    if (existing) return existing.id
  }

  let title = fallbackTitle
  let type = 'SIMPLE'
  let priority = 2
  let recurringTemplate = null

  if (sourceQuestId) {
    const source = await tx.quest.findFirst({
      where: { id: sourceQuestId, deletedAt: null },
      include: {
        schedules: {
          where: { isActive: true, scheduleType: 'RECURRING' },
          take: 1
        }
      }
    })
    if (source) {
      title = source.title
      type = source.type || 'SIMPLE'
      priority = source.priority || 2
      recurringTemplate = source.schedules[0] || null
    }
  }

  const created = await tx.quest.create({
    data: {
      userId,
      title: String(title).slice(0, 200),
      type,
      status: 'ACTIVE',
      priority
    }
  })

  if (recurringTemplate) {
    await tx.questSchedule.create({
      data: {
        questId: created.id,
        scheduleType: 'RECURRING',
        timezone: recurringTemplate.timezone || 'Asia/Ho_Chi_Minh',
        startAt: new Date(),
        recurrenceRule: recurringTemplate.recurrenceRule ?? undefined,
        isActive: true
      }
    })
  }

  return created.id
}

async function hydrateUserMap(userIds) {
  const unique = [...new Set(userIds.filter(Boolean))]
  if (unique.length === 0) return new Map()
  const users = await prisma.user.findMany({
    where: { id: { in: unique } },
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarUrl: true } }
    }
  })
  return new Map(
    users.map((u) => [
      u.id,
      {
        userId: u.id,
        username: u.username,
        displayName: u.profile?.displayName || u.username,
        avatarUrl: u.profile?.avatarUrl || null
      }
    ])
  )
}

async function getWorkHubCollaboration(userId) {
  const now = new Date()

  const [collabs, challenges, groupQuests] = await Promise.all([
    prisma.activityCollaboration.findMany({
      where: {
        participants: { some: { userId } },
        status: { not: 'CANCELED' }
      },
      include: { participants: true },
      orderBy: { updatedAt: 'desc' },
      take: 40
    }),
    prisma.challenge.findMany({
      where: {
        conversationId: { not: null },
        members: { some: { userId } },
        status: { not: 'CANCELLED' }
      },
      include: { members: true },
      orderBy: { updatedAt: 'desc' },
      take: 40
    }),
    prisma.groupQuest.findMany({
      where: {
        participants: { some: { userId } }
      },
      include: { participants: true },
      orderBy: { updatedAt: 'desc' },
      take: 40
    })
  ])

  const allUserIds = []
  const convIds = new Set()
  const goalIds = new Set()
  const sourceQuestIds = new Set()
  for (const c of collabs) {
    convIds.add(c.conversationId)
    if (c.sourceQuestId) sourceQuestIds.add(c.sourceQuestId)
    c.participants.forEach((p) => allUserIds.push(p.userId))
  }
  for (const ch of challenges) {
    if (ch.conversationId) convIds.add(ch.conversationId)
    if (ch.sourceQuestId) sourceQuestIds.add(ch.sourceQuestId)
    ch.members.forEach((m) => allUserIds.push(m.userId))
  }
  for (const gq of groupQuests) {
    convIds.add(gq.conversationId)
    if (gq.goalId) goalIds.add(gq.goalId)
    gq.participants.forEach((p) => allUserIds.push(p.userId))
  }

  const [userMap, conversations, goals, sourceQuests] = await Promise.all([
    hydrateUserMap(allUserIds),
    convIds.size
      ? prisma.conversation.findMany({
        where: { id: { in: [...convIds] } },
        select: { id: true, type: true, name: true }
      })
      : [],
    goalIds.size
      ? prisma.goal.findMany({
        where: { id: { in: [...goalIds] } },
        include: {
          milestones: { where: { deletedAt: null }, select: { id: true, status: true } },
          quests: { where: { deletedAt: null }, select: { id: true, status: true } }
        }
      })
      : [],
    sourceQuestIds.size
      ? prisma.quest.findMany({
        where: { id: { in: [...sourceQuestIds] }, deletedAt: null },
        select: {
          id: true,
          schedules: { where: { isActive: true, scheduleType: 'RECURRING' }, select: { id: true }, take: 1 }
        }
      })
      : []
  ])
  const convMap = new Map(conversations.map((c) => [c.id, c]))
  const goalMap = new Map(goals.map((g) => [g.id, g]))
  const recurringQuestSet = new Set(sourceQuests.filter((q) => q.schedules.length > 0).map((q) => q.id))

  const challengeParticipantQuestIds = []
  const groupQuestParticipantQuestIds = []

  const mappedCollaborations = collabs.map((c) => {
    const me = c.participants.find((p) => p.userId === userId)
    const conv = convMap.get(c.conversationId)
    const hasRecurringSchedule = Boolean(c.sourceQuestId && recurringQuestSet.has(c.sourceQuestId))
    const resolvedKind = hasRecurringSchedule || c.activityKind === 'HABIT' ? 'HABIT' : 'TASK'
    return {
      id: c.id,
      conversationId: c.conversationId,
      conversationType: conv?.type || 'DIRECT',
      conversationName: conv?.name || null,
      title: c.title,
      activityKind: resolvedKind,
      hasRecurringSchedule,
      status: c.status,
      ownerId: c.ownerId,
      sourceQuestId: c.sourceQuestId,
      myRole: me?.role || 'INVITEE',
      myStatus: me?.status || 'PENDING',
      myParticipantQuestId: me?.participantQuestId || (c.ownerId === userId ? c.sourceQuestId : null),
      myCompletedCount: me?.completedCount ?? 0,
      totalCompletedCount: c.participants.reduce((sum, p) => sum + p.completedCount, 0),
      canRespond: Boolean(c.status === 'OPEN' && me?.role === 'INVITEE' && me?.status === 'PENDING'),
      canCancel: Boolean(c.status === 'OPEN' && c.ownerId === userId),
      participants: c.participants.map((p) => ({
        ...(userMap.get(p.userId) || { userId: p.userId, username: 'user', displayName: 'Thành viên', avatarUrl: null }),
        role: p.role,
        status: p.status,
        completedCount: p.completedCount
      })),
      updatedAt: c.updatedAt.toISOString()
    }
  })

  const mappedChallenges = challenges.map((ch) => {
    const me = ch.members.find((m) => m.userId === userId)
    const conv = ch.conversationId ? convMap.get(ch.conversationId) : null
    const remainingMs = Math.max(0, ch.endAt.getTime() - now.getTime())
    const myParticipantQuestId = me?.participantQuestId || (ch.creatorId === userId ? ch.sourceQuestId : null)
    if (me?.participantQuestId) challengeParticipantQuestIds.push(me.participantQuestId)
    const leaderboard = ch.members
      .map((m) => ({
        ...(userMap.get(m.userId) || { userId: m.userId, username: 'user', displayName: 'Thành viên', avatarUrl: null }),
        status: m.status,
        progress: Number(m.progress || 0),
        rank: m.rank
      }))
      .sort((a, b) => b.progress - a.progress)
    return {
      id: ch.id,
      conversationId: ch.conversationId,
      conversationType: conv?.type || 'DIRECT',
      conversationName: conv?.name || null,
      mode: ch.mode,
      title: ch.name,
      description: ch.description,
      status: ch.status,
      outcome: ch.outcome,
      winnerUserId: ch.winnerUserId,
      creatorId: ch.creatorId,
      sourceQuestId: ch.sourceQuestId,
      hasRecurringSchedule: Boolean(ch.sourceQuestId && recurringQuestSet.has(ch.sourceQuestId)),
      targetCount: ch.targetCount,
      startAt: ch.startAt.toISOString(),
      endAt: ch.endAt.toISOString(),
      remainingMs,
      myStatus: me?.status || 'INVITED',
      myParticipantQuestId,
      myProgress: Number(me?.progress || 0),
      canRespond: Boolean(me?.status === 'INVITED' && ch.status !== 'CANCELLED' && ch.status !== 'COMPLETED'),
      canCancel: Boolean(ch.creatorId === userId && ch.status !== 'CANCELLED' && ch.status !== 'COMPLETED'),
      canFinalize: Boolean(ch.status === 'ACTIVE' && now >= ch.endAt),
      members: leaderboard,
      updatedAt: ch.updatedAt.toISOString()
    }
  })

  const mappedGroupQuests = groupQuests.map((gq) => {
    const me = gq.participants.find((p) => p.userId === userId)
    const conv = convMap.get(gq.conversationId)
    const goal = goalMap.get(gq.goalId)
    const owner = userMap.get(gq.ownerId)
    if (me?.participantQuestId) groupQuestParticipantQuestIds.push(me.participantQuestId)
    return {
      id: gq.id,
      conversationId: gq.conversationId,
      conversationType: conv?.type || 'GROUP',
      conversationName: conv?.name || (conv?.type === 'DIRECT' ? (owner?.displayName || 'Bạn bè') : 'Nhóm trò chuyện'),
      goalId: gq.goalId,
      ownerId: gq.ownerId,
      ownerDisplayName: owner?.displayName || 'Thành viên',
      ownerUsername: owner?.username || 'user',
      title: goal?.title || gq.title,
      description: goal?.description || null,
      goalStatus: goal?.status || 'ACTIVE',
      startDate: goal?.startDate?.toISOString() ?? gq.createdAt.toISOString(),
      dueDate: goal?.dueDate?.toISOString() ?? gq.updatedAt.toISOString(),
      milestoneCount: goal?.milestones?.length ?? 0,
      authorizedTaskCount: gq.ownerId === userId ? (goal?.quests?.length ?? 0) : (me?.participantQuestId ? 1 : 0),
      status: gq.status,
      myRole: me?.role || 'MEMBER',
      myStatus: me?.status || 'PENDING',
      myParticipantQuestId: me?.participantQuestId || null,
      myCompletedCount: me?.completedCount ?? 0,
      totalCompletedCount: gq.participants.reduce((sum, p) => sum + p.completedCount, 0),
      canRespond: Boolean(gq.status === 'ACTIVE' && me?.status === 'PENDING'),
      participants: gq.participants.map((p) => ({
        ...(userMap.get(p.userId) || { userId: p.userId, username: 'user', displayName: 'Thành viên', avatarUrl: null }),
        role: p.role,
        status: p.status,
        completedCount: p.completedCount
      })),
      updatedAt: gq.updatedAt.toISOString()
    }
  })

  return {
    collaborations: mappedCollaborations,
    challenges: mappedChallenges,
    groupQuests: mappedGroupQuests,
    excludedFromPersonalTasksQuestIds: [...new Set([...challengeParticipantQuestIds, ...groupQuestParticipantQuestIds])]
  }
}

async function getAuthorizedSharedDetail(viewerId, messageId) {
  if (!messageId || typeof messageId !== 'string') {
    throw new ApiError(400, 'messageId is required', 'VALIDATION_ERROR')
  }

  const msg = await prisma.message.findFirst({
    where: {
      id: messageId,
      deletedAt: null,
      recalledAt: null,
      activityRefType: { not: null },
      activityRefId: { not: null },
      conversation: { dissolvedAt: null }
    },
    include: {
      conversation: true,
      sender: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
    }
  })
  if (!msg) throw new ApiError(404, 'Shared activity unavailable', 'SHARED_ACTIVITY_NOT_FOUND')

  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId: msg.conversationId, userId: viewerId } }
  })
  if (!member || member.leftAt || (msg.conversation.type === 'GROUP' && msg.createdAt < member.joinedAt)) {
    throw new ApiError(403, 'Not authorized to view this shared activity', 'FORBIDDEN')
  }

  if (msg.conversation.type === 'DIRECT' && msg.senderId !== viewerId) {
    const rel = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: viewerId, receiverId: msg.senderId },
          { requesterId: msg.senderId, receiverId: viewerId }
        ]
      }
    })
    if (rel?.status === 'BLOCKED') {
      throw new ApiError(403, 'Not authorized to view this shared activity', 'FORBIDDEN')
    }
  }

  const base = {
    messageId: msg.id,
    conversationId: msg.conversationId,
    refType: msg.activityRefType,
    refId: msg.activityRefId,
    sharedAt: msg.createdAt.toISOString(),
    sender: {
      userId: msg.sender.id,
      username: msg.sender.username,
      displayName: msg.sender.profile?.displayName || msg.sender.username
    }
  }

  if (msg.activityRefType === 'TASK' || msg.activityRefType === 'HABIT') {
    const q = await prisma.quest.findFirst({
      where: { id: msg.activityRefId, deletedAt: null },
      include: { schedules: { where: { isActive: true }, select: { id: true, scheduleType: true } } }
    })
    if (!q) throw new ApiError(404, 'Shared activity unavailable', 'SHARED_ACTIVITY_NOT_FOUND')
    return {
      ...base,
      isOwner: q.userId === viewerId,
      ownerRoute: q.userId === viewerId ? `/work/tasks/${q.id}` : null,
      title: q.title,
      status: q.status,
      priority: q.priority,
      dueAt: q.dueAt?.toISOString() ?? null,
      isHabit: q.schedules.some((s) => s.scheduleType === 'RECURRING')
    }
  }

  if (msg.activityRefType === 'QUEST') {
    const g = await prisma.goal.findFirst({
      where: { id: msg.activityRefId },
      include: {
        milestones: { where: { deletedAt: null }, select: { id: true, title: true, position: true, status: true }, orderBy: { position: 'asc' } }
      }
    })
    if (!g) throw new ApiError(404, 'Shared quest unavailable', 'SHARED_ACTIVITY_NOT_FOUND')
    return {
      ...base,
      isOwner: g.userId === viewerId,
      ownerRoute: g.userId === viewerId ? `/work/quests/${g.id}` : null,
      title: g.title,
      description: g.description,
      status: g.status,
      startDate: g.startDate.toISOString(),
      dueDate: g.dueDate.toISOString(),
      milestones: g.milestones
    }
  }

  if (msg.activityRefType === 'COMPLETED_EXECUTION') {
    const e = await prisma.questExecution.findFirst({
      where: { id: msg.activityRefId, status: 'COMPLETED', quest: { deletedAt: null } },
      include: {
        quest: { select: { id: true, userId: true, title: true, schedules: { where: { isActive: true }, select: { id: true } } } },
        proofs: { where: { deletedAt: null }, select: { mediaId: true }, take: 1 }
      }
    })
    if (!e) throw new ApiError(404, 'Shared completion unavailable', 'SHARED_ACTIVITY_NOT_FOUND')
    const includeProof = Boolean(msg.metadata && typeof msg.metadata === 'object' && msg.metadata.includeProof)
    const proofMediaId = includeProof ? (e.proofs[0]?.mediaId ?? null) : null
    return {
      ...base,
      isOwner: e.userId === viewerId,
      ownerRoute: e.userId === viewerId ? `/work/tasks/${e.questId}` : null,
      title: e.quest.title,
      activityKind: e.quest.schedules.length > 0 ? 'HABIT' : 'TASK',
      completedAt: e.completedAt?.toISOString() ?? null,
      proofUrl: proofMediaId ? `/api/v1/media/proofs/${proofMediaId}?messageId=${msg.id}` : null
    }
  }

  if (msg.activityRefType === 'COLLABORATION') {
    const c = await prisma.activityCollaboration.findUnique({
      where: { id: msg.activityRefId },
      include: { participants: true }
    })
    if (!c) throw new ApiError(404, 'Collaboration unavailable', 'SHARED_ACTIVITY_NOT_FOUND')
    const userMap = await hydrateUserMap(c.participants.map((p) => p.userId))
    const me = c.participants.find((p) => p.userId === viewerId)
    const myParticipantQuestId = me?.participantQuestId || (c.ownerId === viewerId ? c.sourceQuestId : null)
    const isAcceptedParticipant = c.ownerId === viewerId || me?.status === 'ACCEPTED'
    return {
      ...base,
      isOwner: c.ownerId === viewerId,
      ownerRoute: isAcceptedParticipant
        ? (c.activityKind === 'HABIT'
          ? '/work/habits'
          : (myParticipantQuestId ? `/work/tasks/${myParticipantQuestId}` : '/work'))
        : null,
      title: c.title,
      activityKind: c.activityKind,
      status: c.status,
      myStatus: me?.status || null,
      myParticipantQuestId,
      participants: c.participants.map((p) => ({
        ...(userMap.get(p.userId) || { userId: p.userId, username: 'user', displayName: 'Thành viên', avatarUrl: null }),
        role: p.role,
        status: p.status,
        completedCount: p.completedCount
      }))
    }
  }

  if (msg.activityRefType === 'CHALLENGE') {
    const ch = await prisma.challenge.findUnique({
      where: { id: msg.activityRefId },
      include: { members: true }
    })
    if (!ch) throw new ApiError(404, 'Challenge unavailable', 'SHARED_ACTIVITY_NOT_FOUND')
    const userMap = await hydrateUserMap(ch.members.map((m) => m.userId))
    const me = ch.members.find((m) => m.userId === viewerId)
    const isAcceptedMember = ch.creatorId === viewerId || me?.status === 'ACCEPTED'
    return {
      ...base,
      isOwner: ch.creatorId === viewerId,
      ownerRoute: isAcceptedMember ? `/work/habits?filter=challenges&challengeId=${ch.id}` : null,
      mode: ch.mode,
      title: ch.name,
      description: ch.description,
      status: ch.status,
      outcome: ch.outcome,
      winnerUserId: ch.winnerUserId,
      targetCount: ch.targetCount,
      startAt: ch.startAt.toISOString(),
      endAt: ch.endAt.toISOString(),
      myStatus: me?.status || null,
      myParticipantQuestId: me?.participantQuestId || (ch.creatorId === viewerId ? ch.sourceQuestId : null),
      members: ch.members.map((m) => ({
        ...(userMap.get(m.userId) || { userId: m.userId, username: 'user', displayName: 'Thành viên', avatarUrl: null }),
        status: m.status,
        progress: Number(m.progress || 0),
        rank: m.rank
      }))
    }
  }

  if (msg.activityRefType === 'GROUP_QUEST') {
    const gq = await prisma.groupQuest.findUnique({
      where: { id: msg.activityRefId },
      include: { participants: true }
    })
    if (!gq) throw new ApiError(404, 'Group Quest unavailable', 'SHARED_ACTIVITY_NOT_FOUND')
    const userMap = await hydrateUserMap(gq.participants.map((p) => p.userId))
    const me = gq.participants.find((p) => p.userId === viewerId)
    const isAcceptedParticipant = gq.ownerId === viewerId || me?.status === 'ACCEPTED'
    return {
      ...base,
      isOwner: gq.ownerId === viewerId,
      ownerRoute: isAcceptedParticipant ? `/work/quests/${gq.goalId}` : null,
      title: gq.title,
      status: gq.status,
      myStatus: me?.status || null,
      myParticipantQuestId: me?.participantQuestId || null,
      totalCompletedCount: gq.participants.reduce((s, p) => s + p.completedCount, 0),
      participants: gq.participants.map((p) => ({
        ...(userMap.get(p.userId) || { userId: p.userId, username: 'user', displayName: 'Thành viên', avatarUrl: null }),
        role: p.role,
        status: p.status,
        completedCount: p.completedCount
      }))
    }
  }

  throw new ApiError(404, 'Shared activity unavailable', 'SHARED_ACTIVITY_NOT_FOUND')
}

/**
 * Automatically credits linked accepted Collaboration, active Challenge, and accepted Group Quest
 * when a participant completes their own linked participantQuestId. Idempotent per executionId.
 */
async function syncLinkedCollaborationProgress(userId, questId, executionId) {
  if (!userId || !questId || !executionId) return
  const now = new Date()
  const businessDay = socialStreakService.getSocialBusinessDay(now)
  const touchedConversations = new Set()

  await prisma.$transaction(async (tx) => {
    // 1. Accepted Collaboration participants linked to this questId (either as participantQuestId or owner sourceQuestId)
    const collabParts = await tx.activityCollaborationParticipant.findMany({
      where: {
        userId,
        status: 'ACCEPTED',
        collaboration: { status: 'OPEN' },
        OR: [
          { participantQuestId: questId },
          { role: 'OWNER', collaboration: { sourceQuestId: questId } }
        ]
      },
      include: { collaboration: { select: { conversationId: true } } }
    })
    for (const part of collabParts) {
      if (part.lastCompletedExecutionId === executionId) continue
      await tx.activityCollaborationParticipant.update({
        where: { id: part.id },
        data: {
          completedCount: { increment: 1 },
          lastCompletedExecutionId: executionId,
          lastCompletedAt: now
        }
      })
      touchedConversations.add(part.collaboration.conversationId)
    }

    // 2. Active Challenge members linked to this questId (execution-level idempotency via ChallengeProgressLog)
    const challengeMembers = await tx.challengeMember.findMany({
      where: {
        userId,
        status: 'ACCEPTED',
        challenge: { status: 'ACTIVE', endAt: { gte: now } },
        OR: [
          { participantQuestId: questId },
          { challenge: { creatorId: userId, sourceQuestId: questId } }
        ]
      },
      include: { challenge: { select: { id: true, conversationId: true } } }
    })
    for (const mem of challengeMembers) {
      const existingLog = await tx.challengeProgressLog.findFirst({
        where: {
          challengeId: mem.challengeId,
          userId,
          OR: [{ executionId }, { businessDay }]
        }
      })
      if (existingLog) continue
      await tx.challengeProgressLog.create({
        data: { challengeId: mem.challengeId, userId, executionId, businessDay }
      })
      const total = await tx.challengeProgressLog.count({ where: { challengeId: mem.challengeId, userId } })
      await tx.challengeMember.update({
        where: { id: mem.id },
        data: { progress: total }
      })
      if (mem.challenge.conversationId) touchedConversations.add(mem.challenge.conversationId)
    }

    // 3. Accepted Group Quest participants linked to this questId
    const gqParts = await tx.groupQuestParticipant.findMany({
      where: {
        userId,
        status: 'ACCEPTED',
        participantQuestId: questId,
        groupQuest: { status: 'ACTIVE' }
      },
      include: { groupQuest: { select: { conversationId: true } } }
    })
    for (const part of gqParts) {
      await tx.groupQuestParticipant.update({
        where: { id: part.id },
        data: { completedCount: { increment: 1 } }
      })
      touchedConversations.add(part.groupQuest.conversationId)
    }
  })

  for (const cid of touchedConversations) {
    conversationChanged(cid)
  }
}

/**
 * Complete authorized shared Quest (Goal) detail for any ACCEPTED GroupQuest member
 * (OWNER, MANAGER, or MEMBER) — returns ALL authorized Milestones, ALL shared Tasks,
 * assignee identities, real shared/milestone/member progress, and RBAC permission flags.
 * Strictly rejects pending, rejected, removed, left, or non-member users with 403 GOAL_ACCESS_DENIED.
 */
async function getAuthorizedSharedGoal(viewerId, goalId) {
  if (!goalId || !/^[0-9a-f-]{36}$/i.test(goalId)) {
    throw new ApiError(400, 'Invalid goalId', 'VALIDATION_ERROR')
  }

  const goal = await prisma.goal.findUnique({
    where: { id: goalId },
    include: {
      milestones: {
        where: { deletedAt: null },
        orderBy: { position: 'asc' }
      }
    }
  })
  if (!goal) {
    throw new ApiError(404, 'Goal not found', 'GOAL_NOT_FOUND')
  }

  const groupQuests = await prisma.groupQuest.findMany({
    where: { goalId: goal.id },
    include: { participants: true },
    orderBy: { createdAt: 'asc' }
  })

  const primaryGroupQuest = groupQuests[0] || null
  const acceptedGroupQuests = groupQuests.filter((gq) => {
    const me = gq.participants.find((p) => p.userId === viewerId)
    return Boolean(me && me.status === 'ACCEPTED')
  })

  const myPrimaryParticipant = primaryGroupQuest?.participants.find((p) => p.userId === viewerId) || null
  const isPersonalOwner = !primaryGroupQuest && goal.userId === viewerId
  const isAcceptedMember = acceptedGroupQuests.length > 0

  if (!isPersonalOwner && !isAcceptedMember) {
    throw new ApiError(403, 'You do not have permission to access this shared quest', 'GOAL_ACCESS_DENIED')
  }

  const myRole = isPersonalOwner
    ? 'OWNER'
    : (myPrimaryParticipant?.role === 'OWNER' || primaryGroupQuest?.ownerId === viewerId
      ? 'OWNER'
      : (myPrimaryParticipant?.role === 'MANAGER' ? 'MANAGER' : 'MEMBER'))

  const isOwner = myRole === 'OWNER'
  const isManager = myRole === 'MANAGER'
  const permissions = {
    role: myRole,
    canRead: true,
    canManageStructure: isOwner || isManager,
    canAssignTasks: isOwner || isManager,
    canManageRoles: isOwner,
    canTransferOwnership: isOwner,
    canInvite: isOwner,
    canArchiveGoal: isOwner
  }

  const allUserIds = [goal.userId]
  const convIds = new Set()
  for (const gq of acceptedGroupQuests) {
    convIds.add(gq.conversationId)
    for (const p of gq.participants) {
      allUserIds.push(p.userId)
    }
  }

  const sharedTasksRaw = await prisma.quest.findMany({
    where: {
      goalId: goal.id,
      deletedAt: null,
      status: { not: 'ARCHIVED' }
    },
    include: {
      executions: {
        where: { status: 'COMPLETED' },
        orderBy: { completedAt: 'desc' },
        take: 1,
        include: {
          proofs: { where: { deletedAt: null }, select: { mediaId: true }, take: 1 }
        }
      }
    },
    orderBy: [{ createdAt: 'asc' }]
  })

  for (const t of sharedTasksRaw) {
    if (t.assigneeUserId) allUserIds.push(t.assigneeUserId)
    if (t.completedByUserId) allUserIds.push(t.completedByUserId)
  }

  const [userMap, conversations] = await Promise.all([
    hydrateUserMap(allUserIds),
    convIds.size
      ? prisma.conversation.findMany({
        where: { id: { in: [...convIds] } },
        select: { id: true, type: true, name: true }
      })
      : []
  ])

  const convMap = new Map(conversations.map((c) => [c.id, c]))
  const owner = userMap.get(primaryGroupQuest?.ownerId || goal.userId)

  const sharedTasks = sharedTasksRaw.map((t) => {
    const completedExec = t.executions[0] || null
    const completedAt = t.completedAt || completedExec?.completedAt || null
    const isCompleted = Boolean(completedAt)
    const completedBy = t.completedByUserId || completedExec?.userId || null
    const assignee = t.assigneeUserId ? (userMap.get(t.assigneeUserId) || null) : null
    const isAssignedToMe = t.assigneeUserId === viewerId
    const myProofMediaId = completedBy === viewerId ? (completedExec?.proofs?.[0]?.mediaId ?? null) : null
    return {
      id: t.id,
      userId: t.userId,
      goalId: t.goalId,
      milestoneId: t.milestoneId,
      title: t.title,
      description: t.description,
      type: t.type,
      priority: t.priority,
      proofRequirement: t.proofRequirement,
      xpReward: t.xpReward,
      coinReward: t.coinReward,
      status: t.status,
      startAt: t.startAt?.toISOString() ?? null,
      dueAt: t.dueAt?.toISOString() ?? null,
      completedAt: completedAt ? completedAt.toISOString() : null,
      completedByUserId: completedBy,
      assigneeUserId: t.assigneeUserId || null,
      assignedAt: t.assignedAt?.toISOString() ?? null,
      assignee,
      isCompleted,
      canExecute: Boolean(
        t.status === 'ACTIVE' &&
        !isCompleted &&
        (primaryGroupQuest ? isAssignedToMe : (t.userId === viewerId))
      ),
      myProofUrl: myProofMediaId ? `/api/v1/media/${myProofMediaId}` : null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString()
    }
  })

  const totalTasks = sharedTasks.length
  const completedTasks = sharedTasks.filter((t) => t.isCompleted).length
  const questProgress = {
    completedTasks,
    totalTasks,
    percentage: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
  }

  const milestones = goal.milestones.map((m) => {
    const msTasks = sharedTasks.filter((t) => t.milestoneId === m.id)
    const msCompleted = msTasks.filter((t) => t.isCompleted).length
    return {
      id: m.id,
      goalId: m.goalId,
      title: m.title,
      description: m.description,
      position: m.position,
      status: m.status,
      totalTasks: msTasks.length,
      completedTasks: msCompleted,
      percentage: msTasks.length > 0 ? Math.round((msCompleted / msTasks.length) * 100) : 0,
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString()
    }
  })

  const mapParticipantWithProgress = (p) => {
    const assigned = sharedTasks.filter((t) => t.assigneeUserId === p.userId)
    const completedAssigned = assigned.filter((t) => t.isCompleted).length
    return {
      ...(userMap.get(p.userId) || { userId: p.userId, username: 'user', displayName: 'Thành viên', avatarUrl: null }),
      role: p.role,
      status: p.status,
      completedCount: completedAssigned,
      assignedCount: assigned.length,
      completedAssignedCount: completedAssigned,
      percentage: assigned.length > 0 ? Math.round((completedAssigned / assigned.length) * 100) : 0
    }
  }

  const myTasks = sharedTasks.filter((t) => t.assigneeUserId === viewerId)

  return {
    isOwner,
    permissions,
    questProgress,
    goal: {
      id: goal.id,
      userId: primaryGroupQuest?.ownerId || goal.userId,
      title: goal.title,
      description: goal.description,
      status: goal.status,
      startDate: goal.startDate.toISOString(),
      dueDate: goal.dueDate.toISOString(),
      createdAt: goal.createdAt.toISOString(),
      updatedAt: goal.updatedAt.toISOString(),
      ownerDisplayName: owner?.displayName || 'Thành viên',
      ownerUsername: owner?.username || 'user'
    },
    milestones,
    sharedTasks,
    groupQuests: acceptedGroupQuests.map((gq) => {
      const me = gq.participants.find((p) => p.userId === viewerId)
      const conv = convMap.get(gq.conversationId)
      const activeParticipants = gq.participants.filter((p) => p.status !== 'REMOVED' && p.status !== 'LEFT')
      return {
        id: gq.id,
        conversationId: gq.conversationId,
        conversationType: conv?.type || 'GROUP',
        conversationName: conv?.name || (conv?.type === 'DIRECT' ? (owner?.displayName || 'Bạn bè') : 'Nhóm trò chuyện'),
        goalId: gq.goalId,
        ownerId: gq.ownerId,
        title: goal.title,
        status: gq.status,
        myRole: me?.role || 'MEMBER',
        myStatus: me?.status || 'ACCEPTED',
        myParticipantQuestId: me?.participantQuestId || null,
        myCompletedCount: myTasks.filter((t) => t.isCompleted).length,
        totalCompletedCount: completedTasks,
        totalTaskCount: totalTasks,
        participants: activeParticipants.map(mapParticipantWithProgress)
      }
    }),
    myTasks
  }
}

export const collaborationHubService = {
  ensureParticipantQuestTx,
  getWorkHubCollaboration,
  getAuthorizedSharedDetail,
  getAuthorizedSharedGoal,
  syncLinkedCollaborationProgress
}
