import { schedulesRepository } from './schedulesRepository.js'
import { questsRepository } from '../quests/questsRepository.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'

const ensureScheduleUnlocked = async (schedule) => {
  const completedToday = await prisma.questExecution.findFirst({
    where: {
      questId: schedule.questId,
      status: 'COMPLETED',
      completedAt: { gte: schedule.updatedAt }
    },
    select: { id: true }
  })
  if (!completedToday && schedule.isActive) {
    throw new ApiError(
      400,
      'Lịch đã khóa cho tới khi nhiệm vụ hoàn thành',
      'SCHEDULE_LOCKED_UNTIL_COMPLETE'
    )
  }
}

// Lấy danh sách Schedule của một Quest
const getSchedulesByQuestId = async (userId, questId, filters = {}) => {
  const quest = await questsRepository.findQuestById(questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to access schedules for this quest', 'QUEST_ACCESS_DENIED')
  }

  return await schedulesRepository.findSchedulesByQuestId(questId, filters)
}

// Tạo mới một Schedule cho Quest
const createSchedule = async (userId, questId, scheduleData) => {
  const quest = await questsRepository.findQuestById(questId)

  if (!quest || quest.deletedAt) {
    throw new ApiError(404, 'Quest not found', 'QUEST_NOT_FOUND')
  }

  if (quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to create a schedule for this quest', 'QUEST_ACCESS_DENIED')
  }

  // Chỉ Quest đang ACTIVE mới được tạo Schedule
  if (quest.status !== 'ACTIVE') {
    throw new ApiError(400, 'Only active quests can have schedules created', 'QUEST_CANNOT_CREATE_SCHEDULE')
  }

  const startAt = new Date(scheduleData.startAt)
  const endAt = scheduleData.endAt ? new Date(scheduleData.endAt) : null

  if (endAt && startAt >= endAt) {
    throw new ApiError(400, 'Start at must be before end at', 'INVALID_SCHEDULE_DATE_RANGE')
  }

  if (scheduleData.scheduleType === 'RECURRING' && !scheduleData.recurrenceRule) {
    throw new ApiError(400, 'Recurring schedule requires recurrence rule', 'RECURRENCE_RULE_REQUIRED')
  }

  if (scheduleData.scheduleType === 'ONE_TIME' && scheduleData.recurrenceRule) {
    throw new ApiError(400, 'One-time schedule cannot have recurrence rule', 'RECURRENCE_RULE_NOT_ALLOWED')
  }

  // Reset các execution ABANDONED cũ của quest khi đặt lại lịch để task sạch sẽ quay về mục Hôm nay
  await prisma.questExecution.deleteMany({
    where: {
      questId,
      status: 'ABANDONED'
    }
  })

  // Upsert: nếu quest đã có QuestSchedule (active hoặc inactive) thì cập nhật lại giờ/cấu hình mới và bật isActive: true
  const existingSchedules = await schedulesRepository.findSchedulesByQuestId(questId)
  if (existingSchedules.length > 0) {
    const [latest, ...extras] = existingSchedules
    for (const extra of extras) {
      if (extra.isActive) {
        await schedulesRepository.deactivateSchedule(extra.id)
      }
    }
    return await schedulesRepository.updateSchedule(latest.id, {
      scheduleType: scheduleData.scheduleType,
      timezone: scheduleData.timezone,
      startAt,
      endAt,
      recurrenceRule: scheduleData.recurrenceRule || null,
      isActive: true
    })
  }

  return await schedulesRepository.createSchedule({
    questId,
    scheduleType: scheduleData.scheduleType,
    timezone: scheduleData.timezone,
    startAt,
    endAt,
    recurrenceRule: scheduleData.recurrenceRule || null,
    isActive: true
  })
}

// Cập nhật thông tin Schedule
const updateSchedule = async (userId, scheduleId, updateData) => {
  const schedule = await schedulesRepository.findScheduleById(scheduleId)

  if (!schedule) {
    throw new ApiError(404, 'Schedule not found', 'SCHEDULE_NOT_FOUND')
  }

  if (schedule.quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to update this schedule', 'SCHEDULE_ACCESS_DENIED')
  }

  if (schedule.quest.status === 'ARCHIVED') {
    throw new ApiError(400, 'Cannot update schedule of an archived quest', 'QUEST_ARCHIVED_CANNOT_UPDATE_SCHEDULE')
  }

  await ensureScheduleUnlocked(schedule)

  const finalScheduleType = updateData.scheduleType || schedule.scheduleType
  const startAt = updateData.startAt ? new Date(updateData.startAt) : schedule.startAt
  const endAt = updateData.endAt !== undefined ? (updateData.endAt ? new Date(updateData.endAt) : null) : schedule.endAt

  if (endAt && startAt >= endAt) {
    throw new ApiError(400, 'Start at must be before end at', 'INVALID_SCHEDULE_DATE_RANGE')
  }

  if (finalScheduleType === 'RECURRING') {
    const recurrenceRule = updateData.recurrenceRule !== undefined ? updateData.recurrenceRule : schedule.recurrenceRule
    if (!recurrenceRule) {
      throw new ApiError(400, 'Recurring schedule requires recurrence rule', 'RECURRENCE_RULE_REQUIRED')
    }
  }

  return await schedulesRepository.updateSchedule(scheduleId, {
    scheduleType: updateData.scheduleType,
    timezone: updateData.timezone,
    startAt: updateData.startAt ? new Date(updateData.startAt) : undefined,
    endAt: updateData.endAt !== undefined ? (updateData.endAt ? new Date(updateData.endAt) : null) : undefined,
    recurrenceRule: updateData.recurrenceRule,
    isActive: updateData.isActive
  })
}

// Vô hiệu hóa (Deactivate) Schedule
const deactivateSchedule = async (userId, scheduleId) => {
  const schedule = await schedulesRepository.findScheduleById(scheduleId)

  if (!schedule) {
    throw new ApiError(404, 'Schedule not found', 'SCHEDULE_NOT_FOUND')
  }

  if (schedule.quest.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to deactivate this schedule', 'SCHEDULE_ACCESS_DENIED')
  }

  await ensureScheduleUnlocked(schedule)

  return await schedulesRepository.deactivateSchedule(scheduleId)
}

export const schedulesService = {
  getSchedulesByQuestId,
  createSchedule,
  updateSchedule,
  deactivateSchedule
}
