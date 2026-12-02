import { questsRepository } from './questsRepository.js'
import { goalsRepository } from '../goals/goalsRepository.js'
import { milestonesRepository } from '../milestones/milestonesRepository.js'
import { resolveDefaultTaskRewards } from '../gamification/rewardPolicy.js'
import { groupQuestRbacService } from '../collaboration/groupQuestRbacService.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'


const getQuestsByUserId = async (userId, filters = {}) => {
  const quests = await questsRepository.findQuestsByUserId(userId, filters)

  return quests
}

// Tạo mới Quest sau khi kiểm tra sự tồn tại của Goal và Milestone.
// userId được lấy từ token (đã authenticated), không cần kiểm tra user tồn tại nữa.
const createQuest = async (userId, questData) => {
  let ownerUserId = userId
  let activeGroupQuest = null
  let normalizedAssignee = null

  // Nếu Quest thuộc Goal thì kiểm tra Goal & Group Quest RBAC (OWNER hoặc MANAGER).
  if (questData.goalId) {
    const access = await groupQuestRbacService.assertCanManageStructure(null, userId, questData.goalId)
    const goal = access.goal
    activeGroupQuest = access.groupQuest

    // Chỉ Goal đang ACTIVE mới được tạo Quest.
    if (goal.status !== 'ACTIVE') {
      throw new ApiError(400, 'Only active goals can create quests', 'GOAL_CANNOT_CREATE_QUEST')
    }

    ownerUserId = activeGroupQuest ? activeGroupQuest.ownerId : goal.userId

    if (questData.assigneeUserId) {
      if (!activeGroupQuest) {
        if (questData.assigneeUserId !== userId) {
          throw new ApiError(400, 'Assignee is only supported for accepted Group Quest members', 'INVALID_ASSIGNEE')
        }
      } else {
        const targetPart = activeGroupQuest.participants.find(
          (p) => p.userId === questData.assigneeUserId && p.status === 'ACCEPTED'
        )
        if (!targetPart) {
          throw new ApiError(400, 'Assignee must be an accepted member of this Group Quest', 'INVALID_ASSIGNEE')
        }
      }
      normalizedAssignee = questData.assigneeUserId
    }
  }


  // Nếu Quest thuộc Milestone thì kiểm tra Milestone.
  if (questData.milestoneId) {
    // Milestone bắt buộc phải có Goal.
    if (!questData.goalId) {
      throw new ApiError(400, 'Milestone requires a goal', 'MILESTONE_REQUIRES_GOAL')
    }

    const milestone = await milestonesRepository.findMilestonesById(questData.milestoneId)

    // Kiểm tra Milestone có tồn tại và chưa bị xóa mềm.
    if (!milestone || milestone.deletedAt !== null) {
      throw new ApiError(404, 'Milestone not found', 'MILESTONE_NOT_FOUND')
    }

    // Kiểm tra Milestone có thuộc đúng Goal.
    if (milestone.goalId !== questData.goalId) {
      throw new ApiError(400, 'Milestone does not belong to the specified goal', 'MILESTONE_GOAL_MISMATCH')
    }
  }


  // Tính phần thưởng mặc định theo chính sách Server-Authoritative Reward Policy V1
  const rewardSnapshot = resolveDefaultTaskRewards(questData.priority)
  const now = new Date()

  // Tạo Quest sau khi hoàn thành các bước kiểm tra.
  const createdQuest = await questsRepository.createQuest({
    userId: ownerUserId,
    goalId: questData.goalId,
    milestoneId: questData.milestoneId,
    assigneeUserId: normalizedAssignee,
    assignedByUserId: normalizedAssignee ? userId : null,
    assignedAt: normalizedAssignee ? now : null,
    title: questData.title,
    description: questData.description,
    type: questData.type,
    priority: rewardSnapshot.priority,
    proofRequirement: questData.proofRequirement,
    targetValue: questData.targetValue,
    targetUnit: questData.targetUnit,
    estimatedDurationSeconds: questData.estimatedDurationSeconds,
    xpReward: rewardSnapshot.xpReward,
    coinReward: rewardSnapshot.coinReward,
    startAt: questData.startAt,
    dueAt: questData.dueAt
  })

  if (activeGroupQuest && normalizedAssignee) {
    await prisma.$transaction(async (tx) => {
      await tx.groupQuestTaskAssignmentHistory.create({
        data: {
          groupQuestId: activeGroupQuest.id,
          goalId: activeGroupQuest.goalId,
          questId: createdQuest.id,
          previousAssigneeId: null,
          newAssigneeId: normalizedAssignee,
          actorUserId: userId,
          action: 'ASSIGNED'
        }
      })
      await groupQuestRbacService.enqueueGroupQuestNotificationTx(tx, {
        eventType: 'group_quest.task_assigned',
        actorId: userId,
        audienceUserIds: [normalizedAssignee],
        resourceType: 'GROUP_QUEST',
        resourceId: activeGroupQuest.goalId,
        idempotencyKey: `gq_assign_create:${createdQuest.id}:${normalizedAssignee}`,
        payload: {
          groupQuestId: activeGroupQuest.id,
          goalId: activeGroupQuest.goalId,
          questId: createdQuest.id,
          questTitle: createdQuest.title,
          groupQuestTitle: activeGroupQuest.title,
          action: 'ASSIGNED',
          assigneeUserId: normalizedAssignee,
          deepLink: `/work/quests/${activeGroupQuest.goalId}`
        }
      })
    })
  }

  return createdQuest
}

// Lấy thông tin một Quest theo ID.
const getQuestById = async (questId, userId) => {
  const quest = await questsRepository.findQuestById(questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  if (quest.userId === userId || quest.assigneeUserId === userId) {
    return quest
  }

  if (quest.goalId) {
    await groupQuestRbacService.assertCanReadGoal(null, userId, quest.goalId)
    return quest
  }

  throw new ApiError(403, 'You do not have permission to access this quest', 'QUEST_ACCESS_DENIED')
}


const updateQuest = async (questId, userId, questData) => {
  const quest = await questsRepository.findQuestById(questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  // Kiểm tra quyền sửa cấu trúc Task: OWNER hoặc MANAGER cho Group Quest, hoặc chủ Task cá nhân.
  let activeGroupQuest = null
  if (quest.goalId) {
    const access = await groupQuestRbacService.resolveGoalAccess(null, userId, quest.goalId)
    if (!access.groupQuest) {
      if (quest.userId !== userId) {
        throw new ApiError(403, 'You do not have permission to access this quest', 'QUEST_ACCESS_DENIED')
      }
    } else if (!access.canManageStructure) {
      throw new ApiError(403, 'Only Quest OWNER or MANAGER can modify shared structure', 'QUEST_STRUCTURE_FORBIDDEN')
    }
    activeGroupQuest = access.groupQuest
  } else if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to access this quest', 'QUEST_ACCESS_DENIED')
  }

  // Không cho phép cập nhật Quest đã Archive.
  if (quest.status === 'ARCHIVED') {
    throw new ApiError(409, 'Archived quest cannot be updated', 'QUEST_CANNOT_UPDATE')
  }

  // Xác định Goal và Milestone cuối cùng sau khi cập nhật.
  const finalGoalId = Object.hasOwn(questData, 'goalId') ? questData.goalId : quest.goalId

  const finalMilestoneId = Object.hasOwn(questData, 'milestoneId') ? questData.milestoneId : quest.milestoneId

  // Nếu Milestone tồn tại thì bắt buộc phải có Goal.
  if (finalMilestoneId && !finalGoalId) {
    throw new ApiError(400, 'Milestone requires a goal', 'MILESTONE_REQUIRES_GOAL')
  }

  // Kiểm tra Goal khi Client thay đổi Goal.
  const goalChanged = Object.hasOwn(questData, 'goalId') &&
    questData.goalId !== quest.goalId

  if (goalChanged && finalGoalId) {
    const goal = await goalsRepository.findGoalById(finalGoalId)

    if (!goal) {
      throw new ApiError(404, 'Goal not found', 'GOAL_NOT_FOUND')
    }

    if (goal.userId !== userId) {
      throw new ApiError(403, 'You do not have permission to access this goal', 'GOAL_ACCESS_DENIED')
    }

    if (goal.status !== 'ACTIVE') {
      throw new ApiError(400, 'Only active goals can have quests assigned', 'GOAL_CANNOT_ASSIGN_QUEST')
    }
  }

  // Kiểm tra Milestone khi quan hệ Goal/Milestone thay đổi.
  const milestoneChanged = Object.hasOwn(questData, 'milestoneId') &&
    questData.milestoneId !== quest.milestoneId

  if (finalMilestoneId && (goalChanged || milestoneChanged)) {
    const milestone = await milestonesRepository.findMilestonesById(finalMilestoneId)

    if (!milestone || milestone.deletedAt !== null) {
      throw new ApiError(404, 'Milestone not found', 'MILESTONE_NOT_FOUND')
    }

    if (milestone.goalId !== finalGoalId) {
      throw new ApiError(400, 'Milestone does not belong to the specified goal', 'MILESTONE_GOAL_MISMATCH')
    }
  }

  // Khóa thay đổi priority sau khi Execution đã bắt đầu hoặc hoàn thành (chống thao túng XP/Coin)
  const payloadToUpdate = { ...questData }
  const priorityChanged = Object.hasOwn(questData, 'priority') && questData.priority !== quest.priority
  if (priorityChanged) {
    const executionLocked = await questsRepository.hasStartedOrCompletedExecution(questId)
    if (executionLocked) {
      throw new ApiError(
        409,
        'Cannot change quest priority after execution has started or completed',
        'QUEST_PRIORITY_LOCKED'
      )
    }
    const nextRewards = resolveDefaultTaskRewards(questData.priority)
    payloadToUpdate.xpReward = nextRewards.xpReward
    payloadToUpdate.coinReward = nextRewards.coinReward
  }

  // Cập nhật Quest.
  const updatedQuest = await questsRepository.updateQuest(
    questId,
    payloadToUpdate
  )

  if (activeGroupQuest && quest.assigneeUserId && Object.hasOwn(questData, 'dueAt')) {
    const prevDue = quest.dueAt ? quest.dueAt.toISOString() : null
    const nextDue = updatedQuest.dueAt ? updatedQuest.dueAt.toISOString() : null
    if (prevDue !== nextDue) {
      await prisma.$transaction((tx) =>
        groupQuestRbacService.enqueueGroupQuestNotificationTx(tx, {
          eventType: 'group_quest.deadline_changed',
          actorId: userId,
          audienceUserIds: [quest.assigneeUserId],
          resourceType: 'GROUP_QUEST',
          resourceId: activeGroupQuest.goalId,
          idempotencyKey: `gq_deadline:${questId}:${nextDue || 'none'}:${Date.now()}`,
          payload: {
            groupQuestId: activeGroupQuest.id,
            goalId: activeGroupQuest.goalId,
            questId,
            questTitle: updatedQuest.title,
            groupQuestTitle: activeGroupQuest.title,
            dueAt: nextDue,
            deepLink: `/work/quests/${activeGroupQuest.goalId}`
          }
        })
      )
    }
  }

  return updatedQuest
}


const deleteQuest = async (questId, userId) => {
  const quest = await questsRepository.findQuestById(questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  if (quest.goalId) {
    const access = await groupQuestRbacService.resolveGoalAccess(null, userId, quest.goalId)
    if (!access.groupQuest) {
      if (quest.userId !== userId) {
        throw new ApiError(403, 'You do not have permission to access this quest', 'QUEST_ACCESS_DENIED')
      }
    } else if (!access.canManageStructure) {
      throw new ApiError(403, 'Only Quest OWNER or MANAGER can modify shared structure', 'QUEST_STRUCTURE_FORBIDDEN')
    }
  } else if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to access this quest', 'QUEST_ACCESS_DENIED')
  }

  const deletedQuest = await questsRepository.deleteQuest(questId)

  return deletedQuest
}


const pinQuest = async (questId, userId) => {
  // Tìm Quest cần cập nhật
  const quest = await questsRepository.findQuestById(questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }


  if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to access this quest', 'QUEST_ACCESS_DENIED')
  }

  if (quest.isPinned) {
    throw new ApiError(409, 'Quest is already pinned', 'QUEST_ALREADY_PINNED')
  }

  if (quest.status === 'ARCHIVED') {
    throw new ApiError(409, 'Archived quest cannot be pinned', 'QUEST_CANNOT_PIN')
  }

  const pinnedQuest = await questsRepository.pinQuest(questId)

  return pinnedQuest
}

const unpinQuest = async (questId, userId) => {
  const quest = await questsRepository.findQuestById(questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to unpin this quest', 'QUEST_ACCESS_DENIED')
  }

  if (!quest.isPinned) {
    throw new ApiError(409, 'Quest is not pinned', 'QUEST_NOT_PINNED')
  }

  const unpinnedQuest = await questsRepository.unpinQuest(questId)

  return unpinnedQuest
}

const archiveQuest = async (questId, userId) => {
  const quest = await questsRepository.findQuestById(questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  if (quest.goalId) {
    const access = await groupQuestRbacService.resolveGoalAccess(null, userId, quest.goalId)
    if (!access.groupQuest) {
      if (quest.userId !== userId) {
        throw new ApiError(403, 'You do not have permission to archive this quest', 'QUEST_ACCESS_DENIED')
      }
    } else if (!access.canManageStructure) {
      throw new ApiError(403, 'Only Quest OWNER or MANAGER can modify shared structure', 'QUEST_STRUCTURE_FORBIDDEN')
    }
  } else if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to archive this quest', 'QUEST_ACCESS_DENIED')
  }

  if (quest.status === 'ARCHIVED') {
    throw new ApiError(409, 'Quest is already archived', 'QUEST_ALREADY_ARCHIVED')
  }

  const archivedQuest = await questsRepository.archiveQuest(questId)

  return archivedQuest
}


const restoreQuest = async (questId, userId) => {
  // Tìm Quest
  const quest = await questsRepository.findQuestById(questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  // Kiểm tra quyền sở hữu
  if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to restore this quest', 'QUEST_ACCESS_DENIED')
  }

  // Chỉ cho phép Restore Quest đã Archive
  if (quest.status !== 'ARCHIVED') {
    throw new ApiError(409, 'Quest is not archived', 'QUEST_NOT_ARCHIVED')
  }

  const restoredQuest = await questsRepository.restoreQuest(questId)

  return restoredQuest
}

export const questsService = {
  getQuestsByUserId,
  createQuest,
  getQuestById,
  updateQuest,
  deleteQuest,
  pinQuest,
  unpinQuest,
  archiveQuest,
  restoreQuest
}
