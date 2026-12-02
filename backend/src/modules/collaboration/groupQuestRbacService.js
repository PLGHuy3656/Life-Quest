import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { conversationChanged } from '../../realtime/messengerEvents.js'
import { outboxRepository } from '../outbox/outboxRepository.js'

const VALID_ASSIGNABLE_ROLES = new Set(['MANAGER', 'MEMBER'])

async function lockGroupQuest(tx, groupQuestId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`group_quest:${groupQuestId}`}))`
}

async function lockQuest(tx, questId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quest_exec:${questId}`}))`
}

/**
 * Resolves authoritative Group Quest RBAC permissions for a user on a Goal.
 * NEVER uses Messenger ConversationMember roles to grant Goal/Quest rights.
 */
async function resolveGoalAccess(client, userId, goalId) {
  const db = client || prisma
  const goal = await db.goal.findUnique({ where: { id: goalId } })
  if (!goal) {
    throw new ApiError(404, 'Goal not found', 'GOAL_NOT_FOUND')
  }

  const groupQuest = await db.groupQuest.findFirst({
    where: { goalId: goal.id },
    include: { participants: true },
    orderBy: { createdAt: 'asc' }
  })

  if (!groupQuest) {
    const isPersonalOwner = goal.userId === userId
    return {
      goal,
      groupQuest: null,
      participant: null,
      role: isPersonalOwner ? 'OWNER' : null,
      canRead: isPersonalOwner,
      canManageStructure: isPersonalOwner,
      canAssignTasks: isPersonalOwner,
      canManageRoles: isPersonalOwner,
      canTransferOwnership: isPersonalOwner,
      canInvite: isPersonalOwner,
      canArchiveGoal: isPersonalOwner
    }
  }

  const participant = groupQuest.participants.find((p) => p.userId === userId) || null
  const isAccepted = Boolean(participant && participant.status === 'ACCEPTED')
  const isOwner = Boolean(isAccepted && (participant.role === 'OWNER' || groupQuest.ownerId === userId))
  const isManager = Boolean(isAccepted && !isOwner && participant.role === 'MANAGER')
  const role = isOwner ? 'OWNER' : (isManager ? 'MANAGER' : (isAccepted ? 'MEMBER' : null))

  return {
    goal,
    groupQuest,
    participant,
    role,
    canRead: isAccepted,
    canManageStructure: isOwner || isManager,
    canAssignTasks: isOwner || isManager,
    canManageRoles: isOwner,
    canTransferOwnership: isOwner,
    canInvite: isOwner,
    canArchiveGoal: isOwner
  }
}

async function assertCanReadGoal(client, userId, goalId) {
  const access = await resolveGoalAccess(client, userId, goalId)
  if (!access.canRead) {
    throw new ApiError(403, 'You do not have permission to access this quest', 'GOAL_ACCESS_DENIED')
  }
  return access
}

async function assertCanManageStructure(client, userId, goalId) {
  const access = await resolveGoalAccess(client, userId, goalId)
  if (!access.canRead) {
    throw new ApiError(403, 'You do not have permission to access this goal', 'GOAL_ACCESS_DENIED')
  }
  if (!access.canManageStructure) {
    throw new ApiError(403, 'Only Quest OWNER or MANAGER can modify shared structure', 'QUEST_STRUCTURE_FORBIDDEN')
  }
  return access
}

async function assertIsGoalOwner(client, userId, goalId) {
  const access = await resolveGoalAccess(client, userId, goalId)
  if (!access.canRead) {
    throw new ApiError(403, 'You do not have permission to access this goal', 'GOAL_ACCESS_DENIED')
  }
  if (!access.canArchiveGoal) {
    throw new ApiError(403, 'Only the authoritative Quest OWNER can perform this action', 'QUEST_OWNER_REQUIRED')
  }
  return access
}

/**
 * Authorizes whether userId can execute/complete a Quest (Task).
 * - If Task belongs to a GroupQuest: ONLY the current assigneeUserId who is an ACCEPTED member may execute!
 * - Personal Task (not in any GroupQuest): quest.userId === userId.
 */
async function assertCanExecuteQuest(client, userId, quest) {
  const db = client || prisma
  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  if (quest.goalId) {
    const groupQuest = await db.groupQuest.findFirst({
      where: { goalId: quest.goalId },
      include: { participants: true },
      orderBy: { createdAt: 'asc' }
    })
    if (groupQuest) {
      const me = groupQuest.participants.find((p) => p.userId === userId && p.status === 'ACCEPTED')
      if (!me) {
        throw new ApiError(403, 'Only accepted Group Quest members can execute assigned tasks', 'QUEST_ACCESS_DENIED')
      }
      if (!quest.assigneeUserId || quest.assigneeUserId !== userId) {
        throw new ApiError(403, 'Only the currently assigned member can execute this shared task', 'NOT_TASK_ASSIGNEE')
      }
      return { isGroupQuestTask: true, groupQuest, participant: me }
    }
  }

  if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to execute this quest', 'QUEST_ACCESS_DENIED')
  }
  return { isGroupQuestTask: false, groupQuest: null, participant: null }
}

async function enqueueGroupQuestNotificationTx(tx, {
  eventType,
  actorId,
  audienceUserIds,
  resourceType = 'GROUP_QUEST',
  resourceId,
  idempotencyKey,
  payload
}) {
  const targets = [...new Set((audienceUserIds || []).filter((id) => id && id !== actorId))]
  if (targets.length === 0) return
  await outboxRepository.enqueueOutboxEvent(tx, {
    eventType,
    actorId,
    audienceUserIds: targets,
    resourceType,
    resourceId,
    idempotencyKey,
    payload
  })
}

async function assignTask(actorUserId, groupQuestId, questId, assigneeUserId) {
  const result = await prisma.$transaction(async (tx) => {
    await lockGroupQuest(tx, groupQuestId)
    await lockQuest(tx, questId)

    const groupQuest = await tx.groupQuest.findUnique({
      where: { id: groupQuestId },
      include: { participants: true }
    })
    if (!groupQuest) throw new ApiError(404, 'Group Quest not found', 'GROUP_QUEST_NOT_FOUND')

    const actorPart = groupQuest.participants.find((p) => p.userId === actorUserId && p.status === 'ACCEPTED')
    const canAssign = Boolean(actorPart && (actorPart.role === 'OWNER' || actorPart.role === 'MANAGER' || groupQuest.ownerId === actorUserId))
    if (!canAssign) {
      throw new ApiError(403, 'Only Quest OWNER or MANAGER can assign tasks', 'ASSIGNMENT_FORBIDDEN')
    }

    const quest = await tx.quest.findFirst({
      where: { id: questId, deletedAt: null }
    })
    if (!quest || quest.goalId !== groupQuest.goalId) {
      throw new ApiError(400, 'Task does not belong to this shared Group Quest', 'TASK_NOT_IN_GROUP_QUEST')
    }
    if (quest.status === 'ARCHIVED') {
      throw new ApiError(409, 'Archived task cannot be reassigned', 'TASK_ARCHIVED')
    }
    if (quest.completedAt) {
      throw new ApiError(409, 'Completed task assignment is locked to preserve history and rewards', 'COMPLETED_TASK_LOCKED')
    }

    const normalizedAssignee = assigneeUserId ? String(assigneeUserId) : null
    if (normalizedAssignee) {
      const targetPart = groupQuest.participants.find((p) => p.userId === normalizedAssignee && p.status === 'ACCEPTED')
      if (!targetPart) {
        throw new ApiError(400, 'Assignee must be an accepted member of this Group Quest', 'INVALID_ASSIGNEE')
      }
    }

    const previousAssigneeId = quest.assigneeUserId || null
    if (previousAssigneeId === normalizedAssignee) {
      return { groupQuest, quest, changed: false }
    }

    const now = new Date()
    const updatedQuest = await tx.quest.update({
      where: { id: quest.id },
      data: {
        assigneeUserId: normalizedAssignee,
        assignedByUserId: normalizedAssignee ? actorUserId : null,
        assignedAt: normalizedAssignee ? now : null
      }
    })

    const action = !normalizedAssignee
      ? 'UNASSIGNED'
      : (previousAssigneeId ? 'REASSIGNED' : 'ASSIGNED')

    await tx.groupQuestTaskAssignmentHistory.create({
      data: {
        groupQuestId: groupQuest.id,
        goalId: groupQuest.goalId,
        questId: quest.id,
        previousAssigneeId,
        newAssigneeId: normalizedAssignee,
        actorUserId,
        action
      }
    })

    const notifyTargets = []
    if (normalizedAssignee && normalizedAssignee !== actorUserId) notifyTargets.push(normalizedAssignee)
    if (previousAssigneeId && previousAssigneeId !== actorUserId && previousAssigneeId !== normalizedAssignee) {
      notifyTargets.push(previousAssigneeId)
    }

    if (notifyTargets.length > 0) {
      const eventType = action === 'UNASSIGNED'
        ? 'group_quest.task_unassigned'
        : (action === 'REASSIGNED' ? 'group_quest.task_reassigned' : 'group_quest.task_assigned')
      await enqueueGroupQuestNotificationTx(tx, {
        eventType,
        actorId: actorUserId,
        audienceUserIds: notifyTargets,
        resourceType: 'GROUP_QUEST',
        resourceId: groupQuest.goalId,
        idempotencyKey: `gq_assign:${quest.id}:${previousAssigneeId || 'none'}:${normalizedAssignee || 'none'}:${now.getTime()}`,
        payload: {
          groupQuestId: groupQuest.id,
          goalId: groupQuest.goalId,
          questId: quest.id,
          questTitle: quest.title,
          groupQuestTitle: groupQuest.title,
          action,
          assigneeUserId: normalizedAssignee,
          deepLink: `/work/quests/${groupQuest.goalId}`
        }
      })
    }

    return { groupQuest, quest: updatedQuest, changed: true }
  })

  if (result.changed && result.groupQuest.conversationId) {
    conversationChanged(result.groupQuest.conversationId)
  }
  return result.quest
}

async function updateMemberRole(actorUserId, groupQuestId, targetUserId, nextRole) {
  if (!VALID_ASSIGNABLE_ROLES.has(nextRole)) {
    throw new ApiError(400, 'Role must be MANAGER or MEMBER', 'INVALID_ROLE')
  }

  const result = await prisma.$transaction(async (tx) => {
    await lockGroupQuest(tx, groupQuestId)
    const groupQuest = await tx.groupQuest.findUnique({
      where: { id: groupQuestId },
      include: { participants: true }
    })
    if (!groupQuest) throw new ApiError(404, 'Group Quest not found', 'GROUP_QUEST_NOT_FOUND')

    const actorPart = groupQuest.participants.find((p) => p.userId === actorUserId && p.status === 'ACCEPTED')
    const isOwner = Boolean(actorPart && (actorPart.role === 'OWNER' || groupQuest.ownerId === actorUserId))
    if (!isOwner) {
      throw new ApiError(403, 'Only Quest OWNER can manage member roles', 'QUEST_OWNER_REQUIRED')
    }
    if (targetUserId === actorUserId) {
      throw new ApiError(400, 'Owner cannot demote themselves directly; transfer ownership first', 'INVALID_ROLE_TARGET')
    }

    const targetPart = groupQuest.participants.find((p) => p.userId === targetUserId && p.status === 'ACCEPTED')
    if (!targetPart) {
      throw new ApiError(404, 'Accepted Group Quest member not found', 'MEMBER_NOT_FOUND')
    }
    if (targetPart.role === nextRole) {
      return { groupQuest, participant: targetPart, changed: false }
    }

    const updated = await tx.groupQuestParticipant.update({
      where: { id: targetPart.id },
      data: { role: nextRole }
    })

    await enqueueGroupQuestNotificationTx(tx, {
      eventType: 'group_quest.role_changed',
      actorId: actorUserId,
      audienceUserIds: [targetUserId],
      resourceType: 'GROUP_QUEST',
      resourceId: groupQuest.goalId,
      idempotencyKey: `gq_role:${groupQuest.id}:${targetUserId}:${nextRole}:${Date.now()}`,
      payload: {
        groupQuestId: groupQuest.id,
        goalId: groupQuest.goalId,
        groupQuestTitle: groupQuest.title,
        role: nextRole,
        deepLink: `/work/quests/${groupQuest.goalId}`
      }
    })

    return { groupQuest, participant: updated, changed: true }
  })

  if (result.changed && result.groupQuest.conversationId) {
    conversationChanged(result.groupQuest.conversationId)
  }
  return result.participant
}

async function removeOrLeaveMember(actorUserId, groupQuestId, targetUserId, { isSelfLeave = false } = {}) {
  const result = await prisma.$transaction(async (tx) => {
    await lockGroupQuest(tx, groupQuestId)
    const groupQuest = await tx.groupQuest.findUnique({
      where: { id: groupQuestId },
      include: { participants: true }
    })
    if (!groupQuest) throw new ApiError(404, 'Group Quest not found', 'GROUP_QUEST_NOT_FOUND')

    const actorPart = groupQuest.participants.find((p) => p.userId === actorUserId && p.status === 'ACCEPTED')
    const isOwner = Boolean(actorPart && (actorPart.role === 'OWNER' || groupQuest.ownerId === actorUserId))

    if (!isSelfLeave && !isOwner) {
      throw new ApiError(403, 'Only Quest OWNER can remove members', 'QUEST_OWNER_REQUIRED')
    }

    const targetPart = groupQuest.participants.find((p) => p.userId === targetUserId)
    if (!targetPart || targetPart.status === 'REMOVED' || targetPart.status === 'LEFT') {
      throw new ApiError(404, 'Active Group Quest member not found', 'MEMBER_NOT_FOUND')
    }

    if (targetPart.role === 'OWNER' || groupQuest.ownerId === targetUserId) {
      throw new ApiError(409, 'Owner must transfer ownership before leaving the Group Quest', 'OWNER_MUST_TRANSFER_BEFORE_LEAVE')
    }

    const nextStatus = isSelfLeave ? 'LEFT' : 'REMOVED'
    const updated = await tx.groupQuestParticipant.update({
      where: { id: targetPart.id },
      data: {
        status: nextStatus,
        role: 'MEMBER',
        respondedAt: new Date()
      }
    })

    // Return incomplete tasks assigned to removed/departed member to UNASSIGNED (preserve completed tasks!)
    const incompleteAssigned = await tx.quest.findMany({
      where: {
        goalId: groupQuest.goalId,
        assigneeUserId: targetUserId,
        completedAt: null,
        deletedAt: null
      },
      select: { id: true }
    })

    if (incompleteAssigned.length > 0) {
      const taskIds = incompleteAssigned.map((t) => t.id)
      await tx.quest.updateMany({
        where: { id: { in: taskIds } },
        data: { assigneeUserId: null, assignedByUserId: null, assignedAt: null }
      })
      await tx.groupQuestTaskAssignmentHistory.createMany({
        data: taskIds.map((qid) => ({
          groupQuestId: groupQuest.id,
          goalId: groupQuest.goalId,
          questId: qid,
          previousAssigneeId: targetUserId,
          newAssigneeId: null,
          actorUserId,
          action: isSelfLeave ? 'MEMBER_LEFT' : 'MEMBER_REMOVED'
        }))
      })
    }

    return { groupQuest, participant: updated, unassignedTaskCount: incompleteAssigned.length }
  })

  if (result.groupQuest.conversationId) {
    conversationChanged(result.groupQuest.conversationId)
  }
  return result
}

async function transferOwnership(actorUserId, groupQuestId, newOwnerUserId) {
  const result = await prisma.$transaction(async (tx) => {
    await lockGroupQuest(tx, groupQuestId)
    const groupQuest = await tx.groupQuest.findUnique({
      where: { id: groupQuestId },
      include: { participants: true }
    })
    if (!groupQuest) throw new ApiError(404, 'Group Quest not found', 'GROUP_QUEST_NOT_FOUND')

    const actorPart = groupQuest.participants.find((p) => p.userId === actorUserId && p.status === 'ACCEPTED')
    const isOwner = Boolean(actorPart && (actorPart.role === 'OWNER' || groupQuest.ownerId === actorUserId))
    if (!isOwner) {
      throw new ApiError(403, 'Only the current Quest OWNER can transfer ownership', 'QUEST_OWNER_REQUIRED')
    }
    if (newOwnerUserId === actorUserId) {
      throw new ApiError(400, 'Target user is already the owner', 'ALREADY_OWNER')
    }

    const targetPart = groupQuest.participants.find((p) => p.userId === newOwnerUserId && p.status === 'ACCEPTED')
    if (!targetPart) {
      throw new ApiError(400, 'New owner must be an accepted member of this Group Quest', 'INVALID_NEW_OWNER')
    }

    await tx.groupQuest.update({
      where: { id: groupQuest.id },
      data: { ownerId: newOwnerUserId }
    })
    await tx.goal.update({
      where: { id: groupQuest.goalId },
      data: { userId: newOwnerUserId }
    })
    await tx.groupQuestParticipant.update({
      where: { id: actorPart.id },
      data: { role: 'MEMBER' }
    })
    await tx.groupQuestParticipant.update({
      where: { id: targetPart.id },
      data: { role: 'OWNER' }
    })

    await enqueueGroupQuestNotificationTx(tx, {
      eventType: 'group_quest.ownership_transferred',
      actorId: actorUserId,
      audienceUserIds: [newOwnerUserId],
      resourceType: 'GROUP_QUEST',
      resourceId: groupQuest.goalId,
      idempotencyKey: `gq_owner:${groupQuest.id}:${actorUserId}:${newOwnerUserId}:${Date.now()}`,
      payload: {
        groupQuestId: groupQuest.id,
        goalId: groupQuest.goalId,
        groupQuestTitle: groupQuest.title,
        newOwnerUserId,
        deepLink: `/work/quests/${groupQuest.goalId}`
      }
    })

    return tx.groupQuest.findUnique({ where: { id: groupQuest.id }, include: { participants: true } })
  })

  if (result.conversationId) {
    conversationChanged(result.conversationId)
  }
  return result
}

async function inviteMembers(actorUserId, groupQuestId, inviteeIds = []) {
  const result = await prisma.$transaction(async (tx) => {
    await lockGroupQuest(tx, groupQuestId)
    const groupQuest = await tx.groupQuest.findUnique({
      where: { id: groupQuestId },
      include: { participants: true }
    })
    if (!groupQuest) throw new ApiError(404, 'Group Quest not found', 'GROUP_QUEST_NOT_FOUND')

    const actorPart = groupQuest.participants.find((p) => p.userId === actorUserId && p.status === 'ACCEPTED')
    const isOwner = Boolean(actorPart && (actorPart.role === 'OWNER' || groupQuest.ownerId === actorUserId))
    if (!isOwner) {
      throw new ApiError(403, 'Only Quest OWNER can invite new members', 'QUEST_OWNER_REQUIRED')
    }

    const convMembers = await tx.conversationMember.findMany({
      where: { conversationId: groupQuest.conversationId, leftAt: null },
      select: { userId: true }
    })
    const activeConvMemberSet = new Set(convMembers.map((m) => m.userId))
    const existingByUser = new Map(groupQuest.participants.map((p) => [p.userId, p]))

    const added = []
    for (const uid of [...new Set(inviteeIds)]) {
      if (!uid || uid === actorUserId || !activeConvMemberSet.has(uid)) continue
      const existing = existingByUser.get(uid)
      if (existing && (existing.status === 'ACCEPTED' || existing.status === 'PENDING')) continue
      if (existing) {
        await tx.groupQuestParticipant.update({
          where: { id: existing.id },
          data: { status: 'PENDING', role: 'MEMBER', respondedAt: null }
        })
      } else {
        await tx.groupQuestParticipant.create({
          data: { groupQuestId: groupQuest.id, userId: uid, role: 'MEMBER', status: 'PENDING' }
        })
      }
      added.push(uid)
    }

    if (added.length === 0) {
      throw new ApiError(400, 'No eligible new conversation members to invite', 'INVALID_INVITEES')
    }

    const updated = await tx.groupQuest.findUnique({
      where: { id: groupQuest.id },
      include: { participants: true }
    })
    return { groupQuest: updated, added }
  })

  if (result.groupQuest.conversationId) {
    conversationChanged(result.groupQuest.conversationId)
  }
  return result.groupQuest
}

export const groupQuestRbacService = {
  resolveGoalAccess,
  assertCanReadGoal,
  assertCanManageStructure,
  assertIsGoalOwner,
  assertCanExecuteQuest,
  enqueueGroupQuestNotificationTx,
  assignTask,
  updateMemberRole,
  removeOrLeaveMember,
  transferOwnership,
  inviteMembers
}
