import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { eventBus } from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'
import { conversationChanged } from '../../realtime/messengerEvents.js'
import { socialStreakService } from './socialStreakService.js'
import { collaborationHubService } from './collaborationHubService.js'
import { challengeExecutionService } from './challengeExecutionService.js'

const pairKey = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`)

async function lockFriendshipPair(tx, a, b) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`friendship:${pairKey(a, b)}`}))`
}

async function lockConversation(tx, conversationId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`conversation:${conversationId}`}))`
}

async function assertConversationAccessTx(tx, userId, conversationId, { requireWritable = true } = {}) {
  const conv = await tx.conversation.findUnique({
    where: { id: conversationId },
    include: { members: { where: { leftAt: null }, include: { user: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } } } } }
  })
  if (!conv) throw new ApiError(404, 'Conversation not found', 'CONVERSATION_NOT_FOUND')
  const myMember = conv.members.find((m) => m.userId === userId)
  if (!myMember) throw new ApiError(403, 'Not a member of this conversation', 'FORBIDDEN')
  if (requireWritable && conv.dissolvedAt) {
    throw new ApiError(403, 'Conversation has been dissolved', 'CONVERSATION_DISSOLVED')
  }

  if (conv.type === 'DIRECT') {
    const peer = conv.members.find((m) => m.userId !== userId)
    if (!peer) throw new ApiError(403, 'Direct conversation peer not found', 'FORBIDDEN')
    if (requireWritable) {
      await lockFriendshipPair(tx, userId, peer.userId)
      const friendship = await tx.friendship.findFirst({
        where: {
          OR: [
            { requesterId: userId, receiverId: peer.userId },
            { requesterId: peer.userId, receiverId: userId }
          ]
        }
      })
      if (!friendship || friendship.status !== 'ACCEPTED') {
        throw new ApiError(403, 'Direct conversation requires accepted friendship', 'NOT_FRIENDS')
      }
    }
  }
  return { conversation: conv, myMember }
}

async function assertAcceptedFriendshipTx(tx, userA, userB) {
  await lockFriendshipPair(tx, userA, userB)
  const friendship = await tx.friendship.findFirst({
    where: {
      OR: [
        { requesterId: userA, receiverId: userB },
        { requesterId: userB, receiverId: userA }
      ]
    }
  })
  if (!friendship || friendship.status !== 'ACCEPTED') {
    throw new ApiError(403, 'Users must be accepted friends', 'NOT_FRIENDS')
  }
}

function emitSafe(type, payload) {
  try {
    eventBus.emit(type, payload)
  } catch {
    // Domain state already committed
  }
}

function resolveNow(nowOverride) {
  if (!nowOverride) return new Date()
  const dt = nowOverride instanceof Date ? nowOverride : new Date(nowOverride)
  if (Number.isNaN(dt.getTime())) throw new ApiError(400, 'Invalid clock timestamp', 'INVALID_CLOCK')
  return dt
}

// =========================================================================
// 1. LIST SHAREABLE ACTIVITIES (Clearly distinguishes eligible vs ineligible)
// =========================================================================
async function listShareableActivities(userId, nowOverride) {
  const now = resolveNow(nowOverride)
  const todayKey = socialStreakService.getSocialBusinessDay(now)

  const [quests, goals, completedExecutions] = await Promise.all([
    prisma.quest.findMany({
      where: { userId, deletedAt: null },
      include: { schedules: { where: { isActive: true }, select: { id: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 40
    }),
    prisma.goal.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 25
    }),
    prisma.questExecution.findMany({
      where: {
        userId,
        status: 'COMPLETED',
        completedAt: { not: null },
        quest: { deletedAt: null }
      },
      include: {
        quest: { select: { id: true, title: true, type: true, schedules: { where: { isActive: true }, select: { id: true } } } },
        proofs: { where: { deletedAt: null }, select: { id: true, mediaId: true }, take: 1 }
      },
      orderBy: { completedAt: 'desc' },
      take: 30
    })
  ])

  const tasks = []
  const habits = []
  for (const q of quests) {
    const isHabit = q.schedules.length > 0
    const item = {
      id: q.id,
      title: q.title,
      kind: isHabit ? 'HABIT' : 'TASK',
      status: q.status,
      priority: q.priority,
      dueAt: q.dueAt
    }
    if (isHabit) habits.push(item)
    else tasks.push(item)
  }

  const completedToday = completedExecutions.map((exec) => {
    const execDay = socialStreakService.getSocialBusinessDay(exec.completedAt)
    const isToday = execDay === todayKey
    const isHabit = (exec.quest.schedules?.length || 0) > 0
    return {
      executionId: exec.id,
      questId: exec.questId,
      title: exec.quest.title,
      activityKind: isHabit ? 'HABIT' : 'TASK',
      completedAt: exec.completedAt.toISOString(),
      businessDay: execDay,
      streakEligible: isToday,
      ineligibleReason: isToday ? null : 'Hoạt động thuộc ngày trước, không tính cho Chuỗi hôm nay.',
      hasProof: exec.proofs.length > 0,
      proofMediaId: exec.proofs[0]?.mediaId ?? null
    }
  })

  return {
    businessDay: todayKey,
    timezone: socialStreakService.SOCIAL_STREAK_TIMEZONE,
    tasks,
    habits,
    quests: goals.map((g) => ({ id: g.id, title: g.title, status: g.status, progress: Number(g.progress || 0) })),
    completedActivities: completedToday
  }
}

// =========================================================================
// 2. INT-01I.1 ACTIVITY SHARING + INT-01I.2 AUTOMATIC SOCIAL STREAK
// =========================================================================
async function shareActivityToConversation(userId, payload, nowOverride) {
  const { conversationId, refType, refId, content, clientTempId, includeProof = false } = payload
  const now = resolveNow(nowOverride)
  const todayKey = socialStreakService.getSocialBusinessDay(now)

  const result = await prisma.$transaction(async (tx) => {
    await lockConversation(tx, conversationId)
    const { conversation } = await assertConversationAccessTx(tx, userId, conversationId, { requireWritable: true })

    // Idempotency check on clientTempId
    if (clientTempId) {
      const existing = await tx.message.findUnique({
        where: { conversationId_senderId_clientTempId: { conversationId, senderId: userId, clientTempId } }
      })
      if (existing) {
        return { message: existing, streakResult: null, duplicate: true }
      }
    }

    let messageType = 'QUEST_INVITE'
    let activityRefType = refType
    let activityRefId = refId
    let summaryText = content?.trim() || null
    let streakContributionInput = null
    let sharedProofMediaId = null

    if (refType === 'TASK' || refType === 'HABIT') {
      const quest = await tx.quest.findFirst({
        where: { id: refId, userId, deletedAt: null },
        include: { schedules: { where: { isActive: true }, select: { id: true } } }
      })
      if (!quest) throw new ApiError(404, 'Activity not found or not owned by sender', 'ACTIVITY_NOT_FOUND')
      const actualKind = quest.schedules.length > 0 ? 'HABIT' : 'TASK'
      activityRefType = actualKind
      messageType = 'QUEST_INVITE'
      if (!summaryText) summaryText = `Đã chia sẻ ${actualKind === 'HABIT' ? 'Thói quen' : 'Nhiệm vụ'}: ${quest.title}`
    } else if (refType === 'QUEST') {
      const goal = await tx.goal.findFirst({ where: { id: refId, userId } })
      if (!goal) throw new ApiError(404, 'Quest (Goal) not found or not owned by sender', 'QUEST_NOT_FOUND')
      activityRefType = 'QUEST'
      messageType = 'QUEST_INVITE'
      if (!summaryText) summaryText = `Đã chia sẻ Hành trình: ${goal.title}`
    } else if (refType === 'COMPLETED_EXECUTION') {
      const exec = await tx.questExecution.findFirst({
        where: { id: refId, userId, quest: { deletedAt: null } },
        include: {
          quest: { select: { id: true, title: true, deletedAt: true } },
          proofs: { where: { deletedAt: null }, select: { id: true, mediaId: true }, take: 1 }
        }
      })
      if (!exec) throw new ApiError(404, 'Execution not found or not owned by sender', 'EXECUTION_NOT_FOUND')
      if (exec.status !== 'COMPLETED' || !exec.completedAt) {
        throw new ApiError(400, 'Only completed activities can be shared as completed', 'ACTIVITY_NOT_COMPLETED')
      }
      const execDay = socialStreakService.getSocialBusinessDay(exec.completedAt)
      if (execDay !== todayKey) {
        throw new ApiError(400, 'Completed activity must belong to the current business day', 'RETROSPECTIVE_CONTRIBUTION_REJECTED')
      }
      if (includeProof && exec.proofs.length > 0) {
        sharedProofMediaId = exec.proofs[0].mediaId
        messageType = 'PROOF_SHARE'
      } else {
        messageType = 'SHARED_COMPLETED_ACTIVITY'
      }
      activityRefType = 'COMPLETED_EXECUTION'
      activityRefId = exec.id
      if (!summaryText) summaryText = `Đã hoàn thành: ${exec.quest.title}`
      streakContributionInput = { executionId: exec.id, questId: exec.questId }
    } else {
      throw new ApiError(400, 'Unsupported activity reference type', 'INVALID_REF_TYPE')
    }

    const message = await tx.message.create({
      data: {
        conversationId,
        senderId: userId,
        type: messageType,
        content: summaryText,
        clientTempId: clientTempId || null,
        activityRefType,
        activityRefId,
        metadata: sharedProofMediaId ? { includeProof: true, proofMediaId: sharedProofMediaId } : null
      }
    })

    await tx.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: message.createdAt }
    })

    let streakResult = null
    if (streakContributionInput) {
      streakResult = await socialStreakService.recordContributionTx(tx, {
        conversation,
        userId,
        executionId: streakContributionInput.executionId,
        questId: streakContributionInput.questId,
        messageId: message.id,
        now
      })
    }

    const recipientIds = conversation.members.map((m) => m.userId).filter((id) => id !== userId)
    return { message, streakResult, recipientIds, title: summaryText, duplicate: false }
  })

  if (!result.duplicate) {
    emitSafe(EVENT_TYPES.ACTIVITY_SHARED, {
      eventId: `activity_shared:${result.message.id}`,
      conversationId,
      senderId: userId,
      recipientIds: result.recipientIds,
      title: result.title,
      messageId: result.message.id,
      refType: result.message.activityRefType,
      refId: result.message.activityRefId
    })
    if (result.streakResult?.eventsToEmit?.length) {
      socialStreakService.emitStreakEvents(result.streakResult.eventsToEmit)
    }
    conversationChanged(conversationId)
  }

  const streakStatus = await socialStreakService.getConversationStreakStatus(conversationId, userId, now)
  return {
    message: result.message,
    socialStreak: streakStatus
  }
}

// =========================================================================
// 3. INT-01I.3 COLLABORATION INVITATIONS (Task / Habit)
// =========================================================================
async function createCollaboration(userId, { conversationId, sourceQuestId, inviteeIds, clientTempId, expiresInHours = 72 }) {
  const uniqueInvitees = [...new Set(inviteeIds.filter((id) => id !== userId))]
  if (uniqueInvitees.length === 0) {
    throw new ApiError(400, 'At least one invitee is required', 'INVALID_INVITEES')
  }

  const result = await prisma.$transaction(async (tx) => {
    await lockConversation(tx, conversationId)
    const { conversation } = await assertConversationAccessTx(tx, userId, conversationId, { requireWritable: true })

    const quest = await tx.quest.findFirst({
      where: { id: sourceQuestId, userId, deletedAt: null },
      include: { schedules: { where: { isActive: true }, select: { id: true } } }
    })
    if (!quest) throw new ApiError(404, 'Task or Habit not found or not owned by inviter', 'ACTIVITY_NOT_FOUND')

    // Validate all invitees are active conversation members (and accepted friends for direct)
    const activeMemberIds = new Set(conversation.members.map((m) => m.userId))
    for (const invId of uniqueInvitees) {
      if (!activeMemberIds.has(invId)) {
        throw new ApiError(403, 'Invitee is not an active member of this conversation', 'INVITEE_NOT_MEMBER')
      }
      if (conversation.type === 'DIRECT') {
        await assertAcceptedFriendshipTx(tx, userId, invId)
      }
    }

    // Prevent duplicate open collaboration for same sourceQuestId & invitee in this conversation
    const duplicate = await tx.activityCollaborationParticipant.findFirst({
      where: {
        userId: { in: uniqueInvitees },
        status: { in: ['PENDING', 'ACCEPTED'] },
        collaboration: { conversationId, sourceQuestId, status: 'OPEN' }
      }
    })
    if (duplicate) {
      throw new ApiError(409, 'Active or pending collaboration invitation already exists', 'DUPLICATE_COLLABORATION')
    }

    const activityKind = quest.schedules.length > 0 ? 'HABIT' : 'TASK'
    const expiresAt = expiresInHours ? new Date(Date.now() + expiresInHours * 3600_000) : null

    const collab = await tx.activityCollaboration.create({
      data: {
        conversationId,
        ownerId: userId,
        sourceQuestId: quest.id,
        activityKind,
        title: quest.title,
        status: 'OPEN',
        expiresAt,
        participants: {
          create: [
            { userId, role: 'OWNER', status: 'ACCEPTED', respondedAt: new Date() },
            ...uniqueInvitees.map((id) => ({ userId: id, role: 'INVITEE', status: 'PENDING' }))
          ]
        }
      },
      include: { participants: true }
    })

    const message = await tx.message.create({
      data: {
        conversationId,
        senderId: userId,
        type: 'TASK_COLLAB_INVITE',
        content: `Mời đồng hành ${activityKind === 'HABIT' ? 'Thói quen' : 'Nhiệm vụ'}: ${quest.title}`,
        clientTempId: clientTempId || null,
        activityRefType: 'COLLABORATION',
        activityRefId: collab.id
      }
    })

    await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: message.createdAt } })
    return { collab, message }
  })

  emitSafe(EVENT_TYPES.COLLAB_INVITED, {
    eventId: `collab_invited:${result.collab.id}`,
    collaborationId: result.collab.id,
    conversationId,
    ownerId: userId,
    inviteeIds: uniqueInvitees
  })
  conversationChanged(conversationId)
  return result
}

async function respondCollaboration(userId, collaborationId, accept, nowOverride) {
  const now = resolveNow(nowOverride)
  const result = await prisma.$transaction(async (tx) => {
    const collab = await tx.activityCollaboration.findUnique({
      where: { id: collaborationId },
      include: { participants: true }
    })
    if (!collab) throw new ApiError(404, 'Collaboration not found', 'COLLABORATION_NOT_FOUND')
    await lockConversation(tx, collab.conversationId)

    const participant = collab.participants.find((p) => p.userId === userId)
    if (!participant || participant.role !== 'INVITEE') {
      throw new ApiError(403, 'Only invited participants can respond', 'FORBIDDEN')
    }
    if (collab.status !== 'OPEN' || participant.status !== 'PENDING') {
      throw new ApiError(409, 'Invitation is no longer pending', 'INVITATION_NOT_PENDING')
    }
    if (collab.expiresAt && now > collab.expiresAt) {
      await tx.activityCollaborationParticipant.update({
        where: { id: participant.id },
        data: { status: 'EXPIRED', respondedAt: now }
      })
      throw new ApiError(409, 'Invitation has expired', 'INVITATION_EXPIRED')
    }

    let participantQuestId = participant.participantQuestId || null
    if (accept) {
      const { conversation } = await assertConversationAccessTx(tx, userId, collab.conversationId, { requireWritable: true })
      if (conversation.type === 'DIRECT') {
        await assertAcceptedFriendshipTx(tx, collab.ownerId, userId)
      }
      participantQuestId = await collaborationHubService.ensureParticipantQuestTx(tx, {
        userId,
        existingQuestId: participantQuestId,
        sourceQuestId: collab.sourceQuestId,
        fallbackTitle: collab.title
      })
    }

    const updated = await tx.activityCollaborationParticipant.update({
      where: { id: participant.id },
      data: {
        status: accept ? 'ACCEPTED' : 'REJECTED',
        participantQuestId,
        respondedAt: now
      }
    })
    return { collab, participant: updated }
  })

  emitSafe(EVENT_TYPES.COLLAB_RESPONDED, {
    eventId: `collab_responded:${collaborationId}:${userId}:${accept ? 'accept' : 'reject'}`,
    collaborationId,
    conversationId: result.collab.conversationId,
    ownerId: result.collab.ownerId,
    title: result.collab.title,
    userId,
    status: result.participant.status
  })
  conversationChanged(result.collab.conversationId)
  return result.participant
}

async function cancelCollaboration(userId, collaborationId) {
  const collab = await prisma.$transaction(async (tx) => {
    const row = await tx.activityCollaboration.findUnique({ where: { id: collaborationId } })
    if (!row) throw new ApiError(404, 'Collaboration not found', 'COLLABORATION_NOT_FOUND')
    if (row.ownerId !== userId) throw new ApiError(403, 'Only owner can cancel collaboration', 'FORBIDDEN')
    await tx.activityCollaborationParticipant.updateMany({
      where: { collaborationId, status: 'PENDING' },
      data: { status: 'CANCELED', respondedAt: new Date() }
    })
    return tx.activityCollaboration.update({
      where: { id: collaborationId },
      data: { status: 'CANCELED' },
      include: { participants: true }
    })
  })
  conversationChanged(collab.conversationId)
  return collab
}

async function recordCollaborationCompletion(userId, collaborationId, { executionId }) {
  const result = await prisma.$transaction(async (tx) => {
    const collab = await tx.activityCollaboration.findUnique({
      where: { id: collaborationId },
      include: { participants: true }
    })
    if (!collab || collab.status !== 'OPEN') {
      throw new ApiError(404, 'Open collaboration not found', 'COLLABORATION_NOT_FOUND')
    }
    const participant = collab.participants.find((p) => p.userId === userId && p.status === 'ACCEPTED')
    if (!participant) {
      throw new ApiError(403, 'You are not an accepted participant', 'FORBIDDEN')
    }
    // Strict ownership: one participant can NEVER complete another participant's activity
    const exec = await tx.questExecution.findFirst({
      where: { id: executionId, userId, status: 'COMPLETED' }
    })
    if (!exec) {
      throw new ApiError(400, 'Completed execution owned by participant is required', 'INVALID_EXECUTION')
    }
    if (participant.lastCompletedExecutionId === executionId) {
      return { collab, participant, duplicate: true }
    }
    const updated = await tx.activityCollaborationParticipant.update({
      where: { id: participant.id },
      data: {
        completedCount: { increment: 1 },
        lastCompletedExecutionId: executionId,
        lastCompletedAt: exec.completedAt || new Date()
      }
    })
    return { collab, participant: updated, duplicate: false }
  })

  if (!result.duplicate) {
    conversationChanged(result.collab.conversationId)
  }
  return result.participant
}

// =========================================================================
// 4. INT-01I.4 & INT-01I.5 NON-WAGERING DUO & GROUP CHALLENGE
// =========================================================================
async function createConversationChallenge(userId, payload, nowOverride) {
  const { conversationId, mode, name, description, sourceQuestId, targetCount = 3, startAt, endAt, inviteeIds = [], clientTempId } = payload
  const now = resolveNow(nowOverride)
  const startDate = new Date(startAt || now)
  const endDate = new Date(endAt || new Date(startDate.getTime() + 7 * 86_400_000))
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
    throw new ApiError(400, 'Invalid challenge start/end dates', 'INVALID_DATES')
  }
  const eligibleDays = challengeExecutionService.getEligibleBusinessDays(startDate, endDate)
  if (targetCount < 1 || targetCount > eligibleDays.length) {
    throw new ApiError(
      400,
      `Target count (${targetCount}) must be between 1 and available challenge days (${eligibleDays.length})`,
      'INVALID_TARGET_COUNT'
    )
  }

  const result = await prisma.$transaction(async (tx) => {
    await lockConversation(tx, conversationId)
    const { conversation } = await assertConversationAccessTx(tx, userId, conversationId, { requireWritable: true })

    if (mode === 'DUO' && conversation.type !== 'DIRECT') {
      throw new ApiError(400, 'Duo challenge must be created in a direct conversation', 'INVALID_CONVERSATION_TYPE')
    }
    if (mode === 'GROUP' && conversation.type !== 'GROUP') {
      throw new ApiError(400, 'Group challenge must be created in a group conversation', 'INVALID_CONVERSATION_TYPE')
    }

    if (sourceQuestId) {
      const q = await tx.quest.findFirst({ where: { id: sourceQuestId, userId, deletedAt: null } })
      if (!q) throw new ApiError(404, 'Source activity not found', 'ACTIVITY_NOT_FOUND')
    }

    const activeMemberIds = conversation.members.map((m) => m.userId)
    const targets = mode === 'DUO'
      ? activeMemberIds.filter((id) => id !== userId)
      : [...new Set(inviteeIds.filter((id) => id !== userId && activeMemberIds.includes(id)))]

    if (targets.length === 0) {
      throw new ApiError(400, 'At least one eligible participant must be invited', 'INVALID_INVITEES')
    }

    const challenge = await tx.challenge.create({
      data: {
        creatorId: userId,
        conversationId,
        mode,
        sourceQuestId: sourceQuestId || null,
        targetCount,
        name: name.trim(),
        description: description?.trim() || null,
        conditionType: 'VERIFIED_EXECUTION_COUNT',
        conditionConfig: { targetCount, nonWagering: true },
        startAt: startDate,
        endAt: endDate,
        status: 'UPCOMING',
        rewardConfig: null, // Strictly non-wagering: no Coin stakes/escrow/transfers
        members: {
          create: [
            { userId, status: 'ACCEPTED', joinedAt: now, progress: 0 },
            ...targets.map((id) => ({ userId: id, status: 'INVITED', progress: 0 }))
          ]
        }
      },
      include: { members: true }
    })

    // Immediately provision creator's daily executable quest & schedule
    const creatorMember = challenge.members.find((m) => m.userId === userId)
    if (creatorMember) {
      await challengeExecutionService.ensureChallengeParticipantActivityTx(tx, {
        challenge,
        member: creatorMember
      })
    }

    const msgType = mode === 'DUO' ? 'HABIT_DUEL_INVITE' : 'CHALLENGE'
    const message = await tx.message.create({
      data: {
        conversationId,
        senderId: userId,
        type: msgType,
        content: mode === 'DUO' ? `Lời mời Thách đấu Duo: ${challenge.name}` : `Thách đấu nhóm: ${challenge.name}`,
        clientTempId: clientTempId || null,
        activityRefType: 'CHALLENGE',
        activityRefId: challenge.id
      }
    })

    await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: message.createdAt } })
    return { challenge, message, inviteeIds: targets }
  })

  if (mode === 'DUO') {
    emitSafe(EVENT_TYPES.DUO_CREATED, {
      eventId: `duo_created:${result.challenge.id}`,
      challengeId: result.challenge.id,
      conversationId,
      creatorId: userId,
      title: result.challenge.name,
      inviteeIds: result.inviteeIds
    })
  } else {
    emitSafe(EVENT_TYPES.CHALLENGE_INVITED, {
      eventId: `group_challenge_created:${result.challenge.id}`,
      challengeId: result.challenge.id,
      conversationId,
      creatorId: userId,
      title: result.challenge.name,
      inviteeIds: result.inviteeIds
    })
  }
  conversationChanged(conversationId)
  return result
}

async function respondChallenge(userId, challengeId, accept, nowOverride) {
  const now = resolveNow(nowOverride)
  const result = await prisma.$transaction(async (tx) => {
    const challenge = await tx.challenge.findUnique({
      where: { id: challengeId },
      include: { members: true }
    })
    if (!challenge) throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
    if (challenge.conversationId) await lockConversation(tx, challenge.conversationId)

    const member = challenge.members.find((m) => m.userId === userId)
    if (!member || member.status !== 'INVITED') {
      throw new ApiError(409, 'Challenge invitation is not pending', 'INVITATION_NOT_PENDING')
    }
    if (challenge.status === 'CANCELLED' || challenge.status === 'COMPLETED' || now > challenge.endAt) {
      throw new ApiError(409, 'Challenge is no longer open for acceptance', 'CHALLENGE_CLOSED')
    }

    let participantQuestId = member.participantQuestId || null
    if (accept) {
      if (challenge.conversationId) {
        await assertConversationAccessTx(tx, userId, challenge.conversationId, { requireWritable: true })
      }
      const ensured = await challengeExecutionService.ensureChallengeParticipantActivityTx(tx, {
        challenge,
        member
      })
      participantQuestId = ensured.questId
    }

    await tx.challengeMember.update({
      where: { id: member.id },
      data: {
        status: accept ? 'ACCEPTED' : 'DECLINED',
        participantQuestId,
        joinedAt: accept ? now : null
      }
    })

    let started = false
    if (accept && challenge.status === 'UPCOMING') {
      await tx.challenge.update({ where: { id: challengeId }, data: { status: 'ACTIVE' } })
      started = true
    } else if (!accept && challenge.mode === 'DUO') {
      await tx.challenge.update({
        where: { id: challengeId },
        data: { status: 'CANCELLED', outcome: 'CANCELED' }
      })
    }

    const updated = await tx.challenge.findUnique({ where: { id: challengeId }, include: { members: true } })
    return { challenge: updated, started }
  })

  if (result.started) {
    emitSafe(EVENT_TYPES.DUO_STARTED, {
      eventId: `duo_started:${challengeId}`,
      challengeId,
      conversationId: result.challenge.conversationId,
      creatorId: result.challenge.creatorId,
      actorId: userId,
      title: result.challenge.name
    })
  }
  if (result.challenge.conversationId) conversationChanged(result.challenge.conversationId)
  return result.challenge
}

async function recordChallengeProgress(userId, challengeId, { executionId }, nowOverride) {
  const now = resolveNow(nowOverride)
  const businessDay = socialStreakService.getSocialBusinessDay(now)

  const result = await prisma.$transaction(async (tx) => {
    const challenge = await tx.challenge.findUnique({
      where: { id: challengeId },
      include: { members: true }
    })
    if (!challenge) throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
    if (challenge.status !== 'ACTIVE') {
      throw new ApiError(400, 'Challenge is not active', 'CHALLENGE_NOT_ACTIVE')
    }
    if (now > challenge.endAt) {
      throw new ApiError(400, 'Challenge has ended', 'CHALLENGE_ENDED')
    }

    const member = challenge.members.find((m) => m.userId === userId && m.status === 'ACCEPTED')
    if (!member) throw new ApiError(403, 'Not an accepted challenge participant', 'FORBIDDEN')

    const exec = await tx.questExecution.findFirst({
      where: { id: executionId, userId, status: 'COMPLETED' }
    })
    if (!exec) throw new ApiError(400, 'Verified completed execution owned by participant is required', 'INVALID_EXECUTION')

    // Execution-level and daily-level idempotency: max 1 qualifying execution per business day
    const existingLog = await tx.challengeProgressLog.findFirst({
      where: {
        challengeId,
        userId,
        OR: [{ executionId }, { businessDay }]
      }
    })
    if (existingLog) {
      return { challenge, member, duplicate: true }
    }

    await tx.challengeProgressLog.create({
      data: { challengeId, userId, executionId, businessDay }
    })

    const totalLogs = await tx.challengeProgressLog.count({ where: { challengeId, userId } })
    const updatedMember = await tx.challengeMember.update({
      where: { id: member.id },
      data: { progress: totalLogs }
    })

    return { challenge, member: updatedMember, duplicate: false }
  })

  if (!result.duplicate && result.challenge.conversationId) {
    conversationChanged(result.challenge.conversationId)
  }
  return result.member
}

async function finalizeChallenge(userId, challengeId, nowOverride) {
  const now = resolveNow(nowOverride)
  const result = await prisma.$transaction(async (tx) => {
    const challenge = await tx.challenge.findUnique({
      where: { id: challengeId },
      include: { members: true }
    })
    if (!challenge) throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
    const isParticipant = challenge.members.some((m) => m.userId === userId)
    if (!isParticipant) throw new ApiError(403, 'Forbidden', 'FORBIDDEN')
    if (challenge.status === 'COMPLETED' || challenge.status === 'CANCELLED') {
      return { challenge, alreadyFinalized: true }
    }
    if (now < challenge.endAt) {
      throw new ApiError(400, 'Challenge cannot be finalized before endAt', 'CHALLENGE_NOT_ENDED')
    }

    const accepted = challenge.members
      .filter((m) => m.status === 'ACCEPTED')
      .map((m) => ({ ...m, score: Number(m.progress || 0) }))
      .sort((a, b) => b.score - a.score)

    let outcome = 'INCOMPLETE'
    let winnerUserId = null

    if (challenge.status === 'UPCOMING' && now > challenge.endAt) {
      outcome = 'EXPIRED'
    } else if (accepted.length >= 2) {
      const top = accepted[0]
      const second = accepted[1]
      if (top.score === 0 && second.score === 0) {
        outcome = 'INCOMPLETE'
      } else if (top.score === second.score) {
        outcome = 'DRAW'
      } else {
        outcome = 'WIN'
        winnerUserId = top.userId
      }
    }

    for (let i = 0; i < accepted.length; i += 1) {
      await tx.challengeMember.update({
        where: { id: accepted[i].id },
        data: { finalScore: accepted[i].score, rank: i + 1 }
      })
    }

    const updated = await tx.challenge.update({
      where: { id: challengeId },
      data: { status: 'COMPLETED', outcome, winnerUserId },
      include: { members: true }
    })

    if (challenge.conversationId) {
      const msg = await tx.message.create({
        data: {
          conversationId: challenge.conversationId,
          senderId: userId,
          type: 'DUEL_RESULT',
          content: `Kết quả thử thách "${challenge.name}": ${outcome}`,
          activityRefType: 'CHALLENGE',
          activityRefId: challenge.id
        }
      })
      await tx.conversation.update({
        where: { id: challenge.conversationId },
        data: { lastMessageAt: msg.createdAt }
      })
    }

    return { challenge: updated, alreadyFinalized: false }
  })

  if (!result.alreadyFinalized) {
    emitSafe(EVENT_TYPES.CHALLENGE_COMPLETED, {
      eventId: `challenge_completed:${challengeId}`,
      challengeId,
      conversationId: result.challenge.conversationId,
      outcome: result.challenge.outcome,
      winnerUserId: result.challenge.winnerUserId
    })
    if (result.challenge.conversationId) conversationChanged(result.challenge.conversationId)
  }
  return result.challenge
}

async function cancelChallenge(userId, challengeId) {
  const updated = await prisma.$transaction(async (tx) => {
    const challenge = await tx.challenge.findUnique({ where: { id: challengeId } })
    if (!challenge) throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
    if (challenge.creatorId !== userId) throw new ApiError(403, 'Only creator can cancel challenge', 'FORBIDDEN')
    return tx.challenge.update({
      where: { id: challengeId },
      data: { status: 'CANCELLED', outcome: 'CANCELED' },
      include: { members: true }
    })
  })
  if (updated.conversationId) conversationChanged(updated.conversationId)
  return updated
}

// =========================================================================
// 5. INT-01I.5 COOPERATIVE GROUP QUEST (Goal-backed, Explicit Acceptance)
// =========================================================================
async function createGroupQuest(userId, { conversationId, goalId, inviteeIds = [], clientTempId }) {
  const result = await prisma.$transaction(async (tx) => {
    await lockConversation(tx, conversationId)
    const { conversation } = await assertConversationAccessTx(tx, userId, conversationId, { requireWritable: true })
    if (conversation.type !== 'GROUP' && conversation.type !== 'DIRECT') {
      throw new ApiError(400, 'Quest collaboration requires a direct or group conversation', 'INVALID_CONVERSATION_TYPE')
    }
    const goal = await tx.goal.findFirst({ where: { id: goalId, userId } })
    if (!goal) throw new ApiError(404, 'Quest (Goal) not found or not owned by creator', 'QUEST_NOT_FOUND')

    const activeMemberIds = new Set(conversation.members.map((m) => m.userId))
    const targets = [...new Set(inviteeIds.filter((id) => id !== userId && activeMemberIds.has(id)))]
    if (targets.length === 0) {
      throw new ApiError(400, 'At least one conversation member must be invited', 'INVALID_INVITEES')
    }

    const gq = await tx.groupQuest.create({
      data: {
        conversationId,
        goalId: goal.id,
        ownerId: userId,
        title: goal.title,
        status: 'ACTIVE',
        participants: {
          create: [
            { userId, role: 'OWNER', status: 'ACCEPTED', respondedAt: new Date() },
            ...targets.map((id) => ({ userId: id, role: 'MEMBER', status: 'PENDING' }))
          ]
        }
      },
      include: { participants: true }
    })

    const isGroupConv = conversation.type === 'GROUP'
    const message = await tx.message.create({
      data: {
        conversationId,
        senderId: userId,
        type: 'QUEST_INVITE',
        content: isGroupConv
          ? `Mời cùng chinh phục Quest nhóm: ${goal.title}`
          : `Mời cùng đồng hành Hành trình: ${goal.title}`,
        clientTempId: clientTempId || null,
        activityRefType: 'GROUP_QUEST',
        activityRefId: gq.id
      }
    })
    await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: message.createdAt } })
    return { groupQuest: gq, message, inviteeIds: targets }
  })

  emitSafe(EVENT_TYPES.COLLAB_INVITED, {
    eventId: `group_quest_invited:${result.groupQuest.id}`,
    groupQuestId: result.groupQuest.id,
    conversationId,
    ownerId: userId,
    title: `Quest nhóm: ${result.groupQuest.title}`,
    inviteeIds: result.inviteeIds
  })
  conversationChanged(conversationId)
  return { groupQuest: result.groupQuest, message: result.message }
}

async function respondGroupQuest(userId, groupQuestId, accept) {
  const updated = await prisma.$transaction(async (tx) => {
    const gq = await tx.groupQuest.findUnique({
      where: { id: groupQuestId },
      include: { participants: true }
    })
    if (!gq) throw new ApiError(404, 'Group Quest not found', 'GROUP_QUEST_NOT_FOUND')
    await lockConversation(tx, gq.conversationId)
    const p = gq.participants.find((item) => item.userId === userId && item.status === 'PENDING')
    if (!p) throw new ApiError(409, 'Group Quest invitation is not pending', 'INVITATION_NOT_PENDING')
    const participantQuestId = p.participantQuestId || null
    if (accept) {
      await assertConversationAccessTx(tx, userId, gq.conversationId, { requireWritable: true })
    }
    await tx.groupQuestParticipant.update({
      where: { id: p.id },
      data: {
        status: accept ? 'ACCEPTED' : 'REJECTED',
        participantQuestId,
        respondedAt: new Date()
      }
    })
    return tx.groupQuest.findUnique({ where: { id: groupQuestId }, include: { participants: true } })
  })
  conversationChanged(updated.conversationId)
  return updated
}

async function recordGroupQuestContribution(userId, groupQuestId, { executionId }) {
  const result = await prisma.$transaction(async (tx) => {
    const gq = await tx.groupQuest.findUnique({
      where: { id: groupQuestId },
      include: { participants: true }
    })
    if (!gq || gq.status !== 'ACTIVE') throw new ApiError(404, 'Active Group Quest not found', 'GROUP_QUEST_NOT_FOUND')
    const p = gq.participants.find((item) => item.userId === userId && item.status === 'ACCEPTED')
    if (!p) throw new ApiError(403, 'Only accepted participants can log progress', 'FORBIDDEN')
    const exec = await tx.questExecution.findFirst({ where: { id: executionId, userId, status: 'COMPLETED' } })
    if (!exec) throw new ApiError(400, 'Verified completed execution owned by participant is required', 'INVALID_EXECUTION')

    await tx.groupQuestParticipant.update({
      where: { id: p.id },
      data: { completedCount: { increment: 1 } }
    })
    return tx.groupQuest.findUnique({ where: { id: groupQuestId }, include: { participants: true } })
  })
  conversationChanged(result.conversationId)
  return result
}

// =========================================================================
// 6. DYNAMIC VIEWER-AUTHORIZED HYDRATION FOR MESSENGER CARDS (INT-01I.6)
// =========================================================================
async function hydrateActivityCards(viewerId, messages) {
  const refs = messages.filter((m) => !m.recalledAt && m.activityRefType && m.activityRefId)
  if (refs.length === 0) return new Map()

  const taskIds = refs.filter((m) => m.activityRefType === 'TASK' || m.activityRefType === 'HABIT').map((m) => m.activityRefId)
  const questIds = refs.filter((m) => m.activityRefType === 'QUEST').map((m) => m.activityRefId)
  const execIds = refs.filter((m) => m.activityRefType === 'COMPLETED_EXECUTION').map((m) => m.activityRefId)
  const collabIds = refs.filter((m) => m.activityRefType === 'COLLABORATION').map((m) => m.activityRefId)
  const challengeIds = refs.filter((m) => m.activityRefType === 'CHALLENGE').map((m) => m.activityRefId)
  const gqIds = refs.filter((m) => m.activityRefType === 'GROUP_QUEST').map((m) => m.activityRefId)

  const [tasks, goals, execs, collabs, challenges, groupQuests] = await Promise.all([
    taskIds.length
      ? prisma.quest.findMany({ where: { id: { in: taskIds }, deletedAt: null }, select: { id: true, title: true, status: true, priority: true, dueAt: true } })
      : [],
    questIds.length
      ? prisma.goal.findMany({ where: { id: { in: questIds } }, select: { id: true, title: true, status: true } })
      : [],
    execIds.length
      ? prisma.questExecution.findMany({
        where: { id: { in: execIds }, status: 'COMPLETED', quest: { deletedAt: null } },
        select: {
          id: true,
          questId: true,
          completedAt: true,
          quest: { select: { title: true, schedules: { where: { isActive: true }, select: { id: true } } } },
          proofs: { where: { deletedAt: null }, select: { mediaId: true }, take: 1 }
        }
      })
      : [],
    collabIds.length
      ? prisma.activityCollaboration.findMany({
        where: { id: { in: collabIds } },
        include: { participants: true }
      })
      : [],
    challengeIds.length
      ? prisma.challenge.findMany({
        where: { id: { in: challengeIds } },
        include: { members: true }
      })
      : [],
    gqIds.length
      ? prisma.groupQuest.findMany({
        where: { id: { in: gqIds } },
        include: { participants: true }
      })
      : []
  ])

  const taskMap = new Map(tasks.map((t) => [t.id, t]))
  const goalMap = new Map(goals.map((g) => [g.id, g]))
  const execMap = new Map(execs.map((e) => [e.id, e]))
  const collabMap = new Map(collabs.map((c) => [c.id, c]))
  const challengeMap = new Map(challenges.map((c) => [c.id, c]))
  const gqMap = new Map(groupQuests.map((g) => [g.id, g]))

  const cards = new Map()
  for (const m of refs) {
    if (m.activityRefType === 'TASK' || m.activityRefType === 'HABIT') {
      const t = taskMap.get(m.activityRefId)
      cards.set(
        m.id,
        t
          ? {
            refType: m.activityRefType,
            refId: t.id,
            title: t.title,
            status: t.status,
            priority: t.priority,
            dueAt: t.dueAt,
            unavailable: false
          }
          : { refType: m.activityRefType, refId: m.activityRefId, unavailable: true }
      )
    } else if (m.activityRefType === 'QUEST') {
      const g = goalMap.get(m.activityRefId)
      cards.set(
        m.id,
        g
          ? {
            refType: 'QUEST',
            refId: g.id,
            title: g.title,
            status: g.status,
            progress: Number(g.progress || 0),
            unavailable: false
          }
          : { refType: 'QUEST', refId: m.activityRefId, unavailable: true }
      )
    } else if (m.activityRefType === 'COMPLETED_EXECUTION') {
      const e = execMap.get(m.activityRefId)
      const includeProof = Boolean(m.metadata && typeof m.metadata === 'object' && m.metadata.includeProof)
      const proofMediaId = includeProof ? (e?.proofs?.[0]?.mediaId ?? null) : null
      cards.set(
        m.id,
        e
          ? {
            refType: 'COMPLETED_EXECUTION',
            refId: e.id,
            questId: e.questId,
            title: e.quest.title,
            activityKind: e.quest.schedules.length > 0 ? 'HABIT' : 'TASK',
            completedAt: e.completedAt?.toISOString() ?? null,
            proofMediaId,
            proofUrl: proofMediaId ? `/api/v1/media/proofs/${proofMediaId}?messageId=${m.id}` : null,
            unavailable: false
          }
          : { refType: 'COMPLETED_EXECUTION', refId: m.activityRefId, unavailable: true }
      )
    } else if (m.activityRefType === 'COLLABORATION') {
      const c = collabMap.get(m.activityRefId)
      const myPart = c?.participants.find((p) => p.userId === viewerId)
      cards.set(
        m.id,
        c
          ? {
            refType: 'COLLABORATION',
            refId: c.id,
            title: c.title,
            activityKind: c.activityKind,
            status: c.status,
            ownerId: c.ownerId,
            myStatus: myPart?.status ?? null,
            canRespond: Boolean(c.status === 'OPEN' && myPart?.role === 'INVITEE' && myPart?.status === 'PENDING'),
            canCancel: Boolean(c.status === 'OPEN' && c.ownerId === viewerId),
            participants: c.participants.map((p) => ({
              userId: p.userId,
              role: p.role,
              status: p.status,
              completedCount: p.completedCount
            })),
            unavailable: false
          }
          : { refType: 'COLLABORATION', refId: m.activityRefId, unavailable: true }
      )
    } else if (m.activityRefType === 'CHALLENGE') {
      const ch = challengeMap.get(m.activityRefId)
      const myMem = ch?.members.find((mem) => mem.userId === viewerId)
      cards.set(
        m.id,
        ch
          ? {
            refType: 'CHALLENGE',
            refId: ch.id,
            mode: ch.mode,
            title: ch.name,
            description: ch.description,
            status: ch.status,
            outcome: ch.outcome,
            winnerUserId: ch.winnerUserId,
            targetCount: ch.targetCount,
            startAt: ch.startAt.toISOString(),
            endAt: ch.endAt.toISOString(),
            myStatus: myMem?.status ?? null,
            canRespond: Boolean(myMem?.status === 'INVITED' && ch.status !== 'CANCELLED' && ch.status !== 'COMPLETED'),
            canCancel: Boolean(ch.creatorId === viewerId && ch.status !== 'CANCELLED' && ch.status !== 'COMPLETED'),
            members: ch.members.map((mem) => ({
              userId: mem.userId,
              status: mem.status,
              progress: Number(mem.progress || 0),
              rank: mem.rank
            })),
            unavailable: false
          }
          : { refType: 'CHALLENGE', refId: m.activityRefId, unavailable: true }
      )
    } else if (m.activityRefType === 'GROUP_QUEST') {
      const gq = gqMap.get(m.activityRefId)
      const myPart = gq?.participants.find((p) => p.userId === viewerId)
      cards.set(
        m.id,
        gq
          ? {
            refType: 'GROUP_QUEST',
            refId: gq.id,
            goalId: gq.goalId,
            title: gq.title,
            status: gq.status,
            ownerId: gq.ownerId,
            myStatus: myPart?.status ?? null,
            canRespond: Boolean(gq.status === 'ACTIVE' && myPart?.status === 'PENDING'),
            totalCompletedCount: gq.participants.reduce((acc, p) => acc + p.completedCount, 0),
            participants: gq.participants.map((p) => ({
              userId: p.userId,
              role: p.role,
              status: p.status,
              completedCount: p.completedCount
            })),
            unavailable: false
          }
          : { refType: 'GROUP_QUEST', refId: m.activityRefId, unavailable: true }
      )
    }
  }

  const withMessageId = new Map()
  for (const [mid, card] of cards.entries()) {
    withMessageId.set(mid, { messageId: mid, ...card })
  }
  return withMessageId
}

export const collaborationService = {
  listShareableActivities,
  shareActivityToConversation,
  createCollaboration,
  respondCollaboration,
  cancelCollaboration,
  recordCollaborationCompletion,
  createConversationChallenge,
  respondChallenge,
  recordChallengeProgress,
  finalizeChallenge,
  cancelChallenge,
  createGroupQuest,
  respondGroupQuest,
  recordGroupQuestContribution,
  hydrateActivityCards
}
