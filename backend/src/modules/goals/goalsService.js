import { goalsRepository } from './goalsRepository.js'
import { groupQuestRbacService } from '../collaboration/groupQuestRbacService.js'
import ApiError from '../../common/errors/ApiError.js'

// Lấy danh sách toàn bộ mục tiêu của một người dùng.
const getGoalsByUserId = async (userId) => {
  const goals = await goalsRepository.findGoalsByUserId(userId)

  return goals
}

// Lấy thông tin chi tiết một mục tiêu theo ID và xác thực quyền sở hữu hoặc thành viên Group Quest đã chấp nhận.
const getGoalById = async (goalId, userId) => {
  const access = await groupQuestRbacService.assertCanReadGoal(null, userId, goalId)
  return access.goal
}

const getGoalForOwnerMutation = async (goalId, userId) => {
  const access = await groupQuestRbacService.assertIsGoalOwner(null, userId, goalId)
  return access.goal
}


// Tạo mới mục tiêu sau khi kiểm tra tính hợp lệ của khoảng thời gian.
// userId được lấy từ token (đã authenticated), không cần kiểm tra user tồn tại nữa.
const createGoal = async (userId, goalData) => {
  const startDate = new Date(goalData.startDate)
  const dueDate = new Date(goalData.dueDate)

  if (startDate >= dueDate) {
    throw new ApiError(400, 'Start date must be before due date', 'INVALID_GOAL_DATE_RANGE')
  }

  const goal = await goalsRepository.createGoal({
    userId,
    title: goalData.title,
    description: goalData.description,
    startDate,
    dueDate
  })

  return goal
}

// Cập nhật mục tiêu theo ID có kiểm tra quyền sở hữu và ràng buộc trạng thái.
const updateGoal = async (goalId, userId, updateData) => {
  // Kiểm tra Goal tồn tại và User là OWNER hợp lệ
  const goal = await getGoalForOwnerMutation(goalId, userId)

  if (goal.status === 'COMPLETED' || goal.status === 'ARCHIVED') {
    throw new ApiError(400, 'Cannot update a completed or archived goal', 'GOAL_CANNOT_BE_UPDATED')
  }


  // Xác định ngày mới, nếu không gửi thì giữ ngày hiện tại
  const startDate = updateData.startDate ? new Date(updateData.startDate) : goal.startDate
  const dueDate = updateData.dueDate ? new Date(updateData.dueDate) : goal.dueDate


  // Kiểm tra khoảng thời gian của Goal
  if (startDate >= dueDate) {
    throw new ApiError(400, 'Start date must be before due date', 'INVALID_GOAL_DATE_RANGE')
  }


  const validUpdateData = {
    title: updateData.title,
    description: updateData.description,
    startDate: updateData.startDate ? startDate : undefined,
    dueDate: updateData.dueDate ? dueDate : undefined
  }
  const updatedGoal = await goalsRepository.updateGoal(goalId, validUpdateData)

  return updatedGoal
}


const pauseGoal = async (goalId, userId) => {
  const goal = await getGoalForOwnerMutation(goalId, userId)

  if (goal.status !== 'ACTIVE') {
    throw new ApiError(400, 'Only active goals can be paused', 'GOAL_CANNOT_BE_PAUSED')
  }
  const pausedGoal = await goalsRepository.pauseGoal(goalId)
  return pausedGoal
}


const resumeGoal = async (goalId, userId) => {
  const goal = await getGoalForOwnerMutation(goalId, userId)

  if (goal.status !== 'PAUSED') {
    throw new ApiError(400, 'Only paused goals can be resumed', 'GOAL_CANNOT_BE_RESUMED')
  }

  const resumedGoal = await goalsRepository.resumeGoal(goalId)
  return resumedGoal
}


const completeGoal = async (goalId, userId) => {
  const goal = await getGoalForOwnerMutation(goalId, userId)

  if (goal.status !== 'ACTIVE') {
    throw new ApiError(400, 'Only active goals can be completed', 'GOAL_CANNOT_BE_COMPLETED')
  }

  const completedGoal = await goalsRepository.completeGoal(goalId)
  return completedGoal
}


const archiveGoal = async (goalId, userId) => {
  // Kiểm tra Goal tồn tại và User là OWNER hợp lệ
  const goal = await getGoalForOwnerMutation(goalId, userId)

  if (goal.status === 'ARCHIVED') {
    throw new ApiError(400, 'Goal is already archived', 'GOAL_ALREADY_ARCHIVED')
  }

  if (goal.status === 'COMPLETED') {
    throw new ApiError(400, 'Cannot archive a completed goal', 'GOAL_CANNOT_BE_ARCHIVED')
  }
  const archivedGoal = await goalsRepository.archiveGoal(goalId)
  return archivedGoal
}
export const goalsService = {
  getGoalsByUserId,
  getGoalById,
  createGoal,
  updateGoal,
  pauseGoal,
  resumeGoal,
  completeGoal,
  archiveGoal
}
