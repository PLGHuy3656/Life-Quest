import { milestonesRepository } from './milestonesRepository.js'
import { goalsRepository } from '../goals/goalsRepository.js'
import { groupQuestRbacService } from '../collaboration/groupQuestRbacService.js'
import ApiError from '../../common/errors/ApiError.js'
import prisma from '../../config/database.js'

// Lấy danh sách Milestone theo GoalId
const getMilestonesByGoalId = async (goalId, userId) => {
  await groupQuestRbacService.assertCanReadGoal(null, userId, goalId)
  const milestones = await milestonesRepository.findMilestonesByGoalId(goalId)
  return milestones
}


const createMilestone = async (goalId, userId, milestoneData) => {
  const milestone = await prisma.$transaction(async (tx) => {
    // Khóa Goal để các request tạo Milestone phải thực hiện lần lượt
    await goalsRepository.lockGoalForUpdate(goalId, tx)

    const { goal } = await groupQuestRbacService.assertCanManageStructure(tx, userId, goalId)

    // Kiểm tra trạng thái Goal
    if (goal.status !== 'ACTIVE') {
      throw new ApiError(400, 'Cannot create milestone for a non-active goal', 'GOAL_NOT_ACTIVE')
    }

    // Lấy vị trí lớn nhất trong transaction
    const maxPosition = await milestonesRepository.getMaxPositionByGoalId(goalId, tx)

    const position = maxPosition === null ? 1 : maxPosition + 1

    // Tạo Milestone trong transaction
    return await milestonesRepository.createMilestone({
      goalId,
      title: milestoneData.title,
      description: milestoneData.description,
      position
    }, tx)
  })

  return milestone
}


// Lấy chi tiết Milestone theo ID
const getMilestonesById = async (milestoneId, userId) => {
  const milestone = await milestonesRepository.findMilestonesById(milestoneId)

  if (!milestone || milestone.deletedAt !== null) {
    throw new ApiError(404, 'Milestone not found', 'MILESTONE_NOT_FOUND')
  }

  await groupQuestRbacService.assertCanReadGoal(null, userId, milestone.goalId)
  return milestone
}


// Cập nhật Milestone
const updateMilestone = async (milestoneId, userId, data) => {
  const milestone = await milestonesRepository.findMilestonesById(milestoneId)

  if (!milestone) {
    throw new ApiError(404, 'Milestone not found', 'MILESTONE_NOT_FOUND')
  }

  const { goal } = await groupQuestRbacService.assertCanManageStructure(null, userId, milestone.goalId)

  if (goal.status === 'ARCHIVED') {
    throw new ApiError(403, 'Cannot update milestone of an archived goal', 'GOAL_ARCHIVED')
  }

  const updateData = {}
  if (data.title !== undefined) updateData.title = data.title
  if (data.description !== undefined) updateData.description = data.description

  return await milestonesRepository.updateMilestone(milestoneId, updateData)
}

const deleteMilestone = async (milestoneId, userId) => {
  const milestone = await milestonesRepository.findMilestonesById(milestoneId)

  if (!milestone || milestone.deletedAt !== null) {
    throw new ApiError(404, 'Milestone not found', 'MILESTONE_NOT_FOUND')
  }

  const { goal } = await groupQuestRbacService.assertCanManageStructure(null, userId, milestone.goalId)

  if (goal.status === 'ARCHIVED') {
    throw new ApiError(403, 'Cannot delete milestone of an archived goal', 'GOAL_ARCHIVED')
  }

  return await milestonesRepository.softDeleteMilestone(milestoneId)
}

const completeMilestone = async (milestoneId, userId) => {
  const milestone = await milestonesRepository.findMilestonesById(milestoneId)

  if (!milestone || milestone.deletedAt !== null) {
    throw new ApiError(404, 'Milestone not found', 'MILESTONE_NOT_FOUND')
  }

  const { goal } = await groupQuestRbacService.assertCanManageStructure(null, userId, milestone.goalId)

  if (goal.status === 'ARCHIVED') {
    throw new ApiError(403, 'Cannot delete milestone of an archived goal', 'GOAL_ARCHIVED')
  }

  if (milestone.status === 'COMPLETED') {
    throw new ApiError(400, 'Milestone is already completed', 'MILESTONE_ALREADY_COMPLETED')
  }

  return await milestonesRepository.completeMilestone(milestoneId)
}

const reorderMilestones = async (goalId, userId, milestoneIds) => {
  return await prisma.$transaction(async (tx) => {
    await goalsRepository.lockGoalForUpdate(goalId, tx)
    const { goal } = await groupQuestRbacService.assertCanManageStructure(tx, userId, goalId)

    // Không cho phép sắp xếp Milestone thuộc Goal đã ARCHIVED
    if (goal.status === 'ARCHIVED') {
      throw new ApiError(403, 'Cannot reorder milestones of an archived goal', 'GOAL_ARCHIVED')
    }

    // Kiểm tra ID bị trùng
    const uniqueMilestoneIds = new Set(milestoneIds)

    if (uniqueMilestoneIds.size !== milestoneIds.length) {
      throw new ApiError(400, 'Milestone IDs must not contain duplicates', 'DUPLICATE_MILESTONE_IDS')
    }

    // Lấy tất cả Milestone thuộc Goal
    const allMilestones = await milestonesRepository.findAllMilestonesByGoalId(goalId, tx)


    // Chỉ lấy Milestone chưa bị soft delete
    const activeMilestones = allMilestones.filter((milestone) => milestone.deletedAt === null)

    // Kiểm tra danh sách ID có đầy đủ và thuộc đúng Goal không
    const activeMilestoneIds = activeMilestones.map((milestone) => milestone.id)

    const isValidList = milestoneIds.length === activeMilestoneIds.length
      && activeMilestoneIds.every((milestoneId) => uniqueMilestoneIds.has(milestoneId))

    if (!isValidList) {
      throw new ApiError(400, 'Milestone IDs must include all active milestones of this goal', 'INVALID_MILESTONE_IDS')
    }

    return await milestonesRepository.reorderMilestones(goalId, milestoneIds, tx)

  })
}


export const milestonesService = {
  getMilestonesByGoalId,
  createMilestone,
  getMilestonesById,
  updateMilestone,
  deleteMilestone,
  completeMilestone,
  reorderMilestones
}