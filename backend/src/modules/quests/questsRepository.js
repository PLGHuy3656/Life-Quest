import prisma from '../../config/database.js'
import Joi from 'joi'
import ApiError from '../../common/errors/ApiError.js'


// Schema kiểm tra dữ liệu trước khi tạo Quest.
const QUEST_CREATE_SCHEMA = Joi.object({
  userId: Joi.string().uuid().required(),
  goalId: Joi.string().uuid().allow(null).optional(),
  milestoneId: Joi.string().uuid().allow(null).optional(),
  assigneeUserId: Joi.string().uuid().allow(null).optional(),
  assignedByUserId: Joi.string().uuid().allow(null).optional(),
  assignedAt: Joi.date().iso().allow(null).optional(),

  title: Joi.string().trim().min(3).max(100).required(),
  description: Joi.string().trim().max(500).allow('').optional(),

  type: Joi.string().valid('SIMPLE', 'QUANTITY', 'DURATION', 'PROGRESS', 'FOCUS').optional(),
  priority: Joi.number().integer().min(0).max(32767).optional(),
  proofRequirement: Joi.string().valid('NONE', 'OPTIONAL', 'REQUIRED').optional(),
  targetValue: Joi.number().positive().custom((value, helpers) => {
    if (Number(value.toFixed(2)) === value) {
      return value
    }

    return helpers.error('number.maxPrecision')
  })
    .messages({ 'number.maxPrecision': '{{#label}} must have at most 2 decimal places' })
    .allow(null)
    .optional(),
  targetUnit: Joi.string().trim().max(50).allow('', null).optional(),
  estimatedDurationSeconds: Joi.number().integer().positive().allow(null).optional(),
  xpReward: Joi.number().integer().min(0).optional(),
  coinReward: Joi.number().integer().min(0).optional(),

  startAt: Joi.date().iso().allow(null).optional(),
  dueAt: Joi.date().iso().allow(null).optional()
}).unknown(false)

// Validate dữ liệu Quest trước khi tạo.
const validateQuestBeforeCreate = async (questData) => {
  try {
    return await QUEST_CREATE_SCHEMA.validateAsync(questData, {
      abortEarly: false
    })
  } catch (error) {
    if (error instanceof Joi.ValidationError) {
      throw new ApiError(400, error.details[0].message, 'VALIDATION_ERROR')
    }

    throw error
  }
}

// Schema kiểm tra dữ liệu trước khi cập nhật Quest.
const QUEST_UPDATE_SCHEMA = Joi.object({
  goalId: Joi.string().uuid().allow(null).optional(),
  milestoneId: Joi.string().uuid().allow(null).optional(),

  title: Joi.string().trim().min(3).max(100),
  description: Joi.string().trim().max(500).allow(''),
  type: Joi.string().valid('SIMPLE', 'QUANTITY', 'DURATION', 'PROGRESS', 'FOCUS'),
  priority: Joi.number().integer().min(0).max(32767),
  proofRequirement: Joi.string().valid('NONE', 'OPTIONAL', 'REQUIRED'),

  targetValue: Joi.number().positive().custom((value, helpers) => {
    if (Number(value.toFixed(2)) === value) {
      return value
    }

    return helpers.error('number.maxPrecision')
  })
    .messages({
      'number.maxPrecision': '{{#label}} must have at most 2 decimal places'
    })
    .allow(null)
    .optional(),

  targetUnit: Joi.string().trim().max(50).allow('', null),
  estimatedDurationSeconds: Joi.number().integer().positive().allow(null),
  xpReward: Joi.number().integer().min(0),
  coinReward: Joi.number().integer().min(0),
  startAt: Joi.date().iso().allow(null),
  dueAt: Joi.date().iso().allow(null)
}).min(1).unknown(false)

// Validate dữ liệu Quest trước khi cập nhật.
const validateQuestBeforeUpdate = async (questData) => {
  try {
    return await QUEST_UPDATE_SCHEMA.validateAsync(questData, {
      abortEarly: false
    })
  } catch (error) {
    if (error instanceof Joi.ValidationError) {
      throw new ApiError(400, error.details[0].message, 'VALIDATION_ERROR')
    }

    throw error
  }
}

const completionProjection = {
  goal: { select: { id: true, title: true } },
  assignee: {
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarUrl: true } }
    }
  },
  schedules: { where: { isActive: true, scheduleType: 'RECURRING' }, select: { id: true }, take: 1 },
  executions: {
    where: { status: 'COMPLETED' },
    orderBy: { completedAt: 'desc' },
    take: 1,
    select: { completedAt: true, schedule: { select: { scheduleType: true } } }
  }
}

const projectCompletion = ({ executions, schedules, assignee, goal, ...quest }) => {
  const execution = executions[0]
  const base = {
    ...quest,
    goalTitle: goal?.title ?? null,
    assignee: assignee
      ? {
        userId: assignee.id,
        username: assignee.username,
        displayName: assignee.profile?.displayName || assignee.username,
        avatarUrl: assignee.profile?.avatarUrl || null
      }
      : null
  }
  if (!base.completedAt && !schedules.length && execution && execution.schedule?.scheduleType !== 'RECURRING') {
    return { ...base, completedAt: execution.completedAt }
  }
  return base
}

const findQuestsByUserId = async (userId, filters = {}) => {
  const statusFilter = filters.status || 'ACTIVE'

  // When filtering by goalId: allow any ACCEPTED GroupQuest member to read ALL shared tasks of that Goal
  if (filters.goalId) {
    const groupQuest = await prisma.groupQuest.findFirst({
      where: {
        goalId: filters.goalId,
        participants: { some: { userId, status: 'ACCEPTED' } }
      },
      select: { id: true }
    })

    const where = {
      goalId: filters.goalId,
      deletedAt: null,
      status: statusFilter,
      ...(groupQuest ? {} : { userId })
    }
    if (filters.milestoneId) where.milestoneId = filters.milestoneId
    if (filters.search) where.title = { contains: filters.search, mode: 'insensitive' }

    const quests = await prisma.quest.findMany({
      where,
      include: completionProjection,
      orderBy: { createdAt: 'desc' }
    })
    return quests.map(projectCompletion)
  }

  // Personal Task list & Calendar: own tasks (not delegated to someone else) + shared Group Quest tasks assigned to me
  const where = {
    deletedAt: null,
    status: statusFilter,
    OR: [
      { userId, assigneeUserId: null },
      { userId, assigneeUserId: userId },
      {
        assigneeUserId: userId,
        goal: {
          is: { status: { not: 'ARCHIVED' } }
        }
      }
    ]
  }

  if (filters.milestoneId) {
    where.milestoneId = filters.milestoneId
  }

  if (filters.search) {
    where.title = {
      contains: filters.search,
      mode: 'insensitive'
    }
  }

  const quests = await prisma.quest.findMany({
    where,
    include: completionProjection,
    orderBy: {
      createdAt: 'desc'
    }
  })
  return quests.map(projectCompletion)
}

// Tạo mới Quest sau khi dữ liệu đã qua validation.
const createQuest = async (questData) => {
  const validQuestData = await validateQuestBeforeCreate(questData)

  return await prisma.quest.create({
    data: {
      userId: validQuestData.userId,
      goalId: validQuestData.goalId,
      milestoneId: validQuestData.milestoneId,
      title: validQuestData.title,
      description: validQuestData.description,
      type: validQuestData.type,
      priority: validQuestData.priority,
      proofRequirement: validQuestData.proofRequirement,
      targetValue: validQuestData.targetValue,
      targetUnit: validQuestData.targetUnit,
      estimatedDurationSeconds: validQuestData.estimatedDurationSeconds,
      xpReward: validQuestData.xpReward,
      coinReward: validQuestData.coinReward,
      startAt: validQuestData.startAt,
      dueAt: validQuestData.dueAt
    }
  })
}

// Kiểm tra Quest đã từng bắt đầu hoặc hoàn thành Execution chưa (dùng để khóa đổi priority chống trục lợi thưởng)
const hasStartedOrCompletedExecution = async (questId) => {
  const count = await prisma.questExecution.count({
    where: {
      questId,
      status: {
        in: ['IN_PROGRESS', 'COMPLETED']
      }
    }
  })
  return count > 0
}

// Lấy thông tin một Quest theo ID.
const findQuestById = async (questId) => {
  const quest = await prisma.quest.findUnique({
    where: { id: questId },
    include: completionProjection
  })
  return quest ? projectCompletion(quest) : null
}


// Cập nhật thông tin Quest
const updateQuest = async (questId, questData) => {
  const validQuestData = await validateQuestBeforeUpdate(questData)

  return await prisma.quest.update({
    where: {
      id: questId
    },
    data: validQuestData
  })
}

const deleteQuest = async (questId) => {
  return await prisma.quest.update({
    where: {
      id: questId
    },
    data: {
      deletedAt: new Date()
    }
  })
}


const pinQuest = async (questId) => {
  return await prisma.quest.update({
    where: {
      id: questId
    },
    data: {
      isPinned: true
    }
  })
}


const unpinQuest = async (questId) => {
  return await prisma.quest.update({
    where: {
      id: questId
    },
    data: {
      isPinned: false
    }
  })
}


const archiveQuest = async (questId) => {
  return await prisma.$transaction(async (tx) => {
    // Vô hiệu hóa tất cả các Schedule đang active của Quest trong cùng transaction
    await tx.questSchedule.updateMany({
      where: {
        questId,
        isActive: true
      },
      data: {
        isActive: false
      }
    })

    return await tx.quest.update({
      where: {
        id: questId
      },
      data: {
        status: 'ARCHIVED',
        archivedAt: new Date()
      }
    })
  })
}

const restoreQuest = async (questId) => {
  return await prisma.quest.update({
    where: {
      id: questId
    },
    data: {
      status: 'ACTIVE',
      archivedAt: null
    }
  })
}


export const questsRepository = {
  findQuestsByUserId,
  createQuest,
  findQuestById,
  hasStartedOrCompletedExecution,
  updateQuest,
  deleteQuest,
  pinQuest,
  unpinQuest,
  archiveQuest,
  restoreQuest
}

export {
  QUEST_CREATE_SCHEMA,
  QUEST_UPDATE_SCHEMA
}