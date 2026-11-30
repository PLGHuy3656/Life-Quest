import prisma from '../../config/database.js'
import { mediaStorageAdapter } from '../media/mediaStorageAdapter.js'

const formatExecutionWithProofs = (exec) => {
  if (!exec) return null
  const formattedProofs = Array.isArray(exec.proofs)
    ? exec.proofs.map((p) => ({
      ...p,
      media: p.media ? mediaStorageAdapter.formatMedia(p.media) : null
    }))
    : []
  return {
    ...exec,
    proofs: formattedProofs,
    proofCount: formattedProofs.length
  }
}

// Tìm kiếm Execution theo ID kèm thông tin Quest, Proofs và các phiên Focus
const findExecutionById = async (executionId, tx) => {
  const db = tx || prisma
  const exec = await db.questExecution.findUnique({
    where: {
      id: executionId
    },
    include: {
      quest: true,
      schedule: true,
      proofs: {
        where: { deletedAt: null },
        include: { media: true },
        orderBy: { createdAt: 'desc' }
      },
      focusSessions: {
        orderBy: {
          startedAt: 'desc'
        }
      }
    }
  })
  return formatExecutionWithProofs(exec)
}

// Lấy danh sách Execution theo bộ lọc
const findExecutions = async (userId, filters = {}, tx) => {
  const db = tx || prisma
  const where = {
    userId
  }

  if (filters.questId) {
    where.questId = filters.questId
  }

  if (filters.status) {
    where.status = filters.status
  }

  if (filters.date) {
    const startOfDay = new Date(`${filters.date}T00:00:00.000Z`)
    const endOfDay = new Date(`${filters.date}T23:59:59.999Z`)
    where.OR = [
      { scheduledAt: { gte: startOfDay, lte: endOfDay } },
      { startedAt: { gte: startOfDay, lte: endOfDay } },
      { completedAt: { gte: startOfDay, lte: endOfDay } }
    ]
  } else if (filters.startDate || filters.endDate) {
    where.scheduledAt = {}
    if (filters.startDate) where.scheduledAt.gte = new Date(filters.startDate)
    if (filters.endDate) where.scheduledAt.lte = new Date(filters.endDate)
  }

  const rows = await db.questExecution.findMany({
    where,
    include: {
      quest: {
        select: {
          id: true,
          title: true,
          type: true,
          priority: true,
          proofRequirement: true,
          targetValue: true,
          targetUnit: true,
          xpReward: true,
          coinReward: true,
          status: true
        }
      },
      proofs: {
        where: { deletedAt: null },
        include: { media: true },
        orderBy: { createdAt: 'desc' }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  })
  return rows.map(formatExecutionWithProofs)
}

// Tạo mới một Execution
const createExecution = async (executionData, tx) => {
  const db = tx || prisma
  return await db.questExecution.create({
    data: {
      questId: executionData.questId,
      userId: executionData.userId,
      scheduleId: executionData.scheduleId || null,
      status: executionData.status || 'PLANNED',
      scheduledAt: executionData.scheduledAt ? new Date(executionData.scheduledAt) : null,
      startedAt: executionData.startedAt ? new Date(executionData.startedAt) : null,
      progressValue: executionData.progressValue || 0,
      durationSeconds: executionData.durationSeconds || 0
    },
    include: {
      quest: true
    }
  })
}

// Cập nhật thông tin Execution
const updateExecution = async (executionId, data, tx) => {
  const db = tx || prisma
  return await db.questExecution.update({
    where: {
      id: executionId
    },
    data,
    include: {
      quest: true
    }
  })
}

// Hoàn thành Execution nguyên tử (chỉ thành công nếu đang IN_PROGRESS)
const completeExecutionAtomically = async (executionId, completedAt, tx) => {
  const db = tx || prisma
  return await db.questExecution.updateMany({
    where: {
      id: executionId,
      status: 'IN_PROGRESS'
    },
    data: {
      status: 'COMPLETED',
      completedAt
    }
  })
}

// Tính tổng thời lượng (giây) của các FocusSession đã hoàn thành thuộc Execution
const sumCompletedFocusSeconds = async (executionId, tx) => {
  const db = tx || prisma
  const result = await db.focusSession.aggregate({
    where: {
      executionId,
      status: 'COMPLETED'
    },
    _sum: {
      durationSeconds: true
    }
  })
  return result._sum.durationSeconds || 0
}

// Cộng thưởng XP và Coin cho User khi hoàn thành nhiệm vụ (atomic increment)
const awardRewards = async (userId, xpReward, coinReward, tx) => {
  const db = tx || prisma

  const upserted = await db.userGamification.upsert({
    where: { userId },
    create: {
      userId,
      totalXp: BigInt(xpReward),
      level: Math.floor(xpReward / 100) + 1,
      coinBalance: BigInt(coinReward)
    },
    update: {
      totalXp: { increment: BigInt(xpReward) },
      coinBalance: { increment: BigInt(coinReward) }
    }
  })

  const expectedLevel = Math.floor(Number(upserted.totalXp) / 100) + 1
  if (upserted.level !== expectedLevel) {
    return await db.userGamification.update({
      where: { userId },
      data: { level: expectedLevel }
    })
  }

  return upserted
}

export const executionsRepository = {
  findExecutionById,
  findExecutions,
  createExecution,
  updateExecution,
  completeExecutionAtomically,
  sumCompletedFocusSeconds,
  awardRewards
}
