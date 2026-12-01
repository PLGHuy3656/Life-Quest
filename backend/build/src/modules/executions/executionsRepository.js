import prisma from "../../config/database.js";
import { calculateLevelFromXp } from "../gamification/rewardPolicy.js";

// Tìm kiếm Execution theo ID kèm thông tin Quest và các phiên Focus
const findExecutionById = async (executionId, tx) => {
  const db = tx || prisma;
  return await db.questExecution.findUnique({
    where: {
      id: executionId
    },
    include: {
      quest: true,
      schedule: true,
      focusSessions: {
        orderBy: {
          startedAt: 'desc'
        }
      }
    }
  });
};

// Lấy danh sách Execution theo bộ lọc
const findExecutions = async (userId, filters = {}, tx) => {
  const db = tx || prisma;
  const where = {
    userId
  };
  if (filters.questId) {
    where.questId = filters.questId;
  }
  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.date) {
    const startOfDay = new Date(`${filters.date}T00:00:00.000Z`);
    const endOfDay = new Date(`${filters.date}T23:59:59.999Z`);
    where.OR = [{
      scheduledAt: {
        gte: startOfDay,
        lte: endOfDay
      }
    }, {
      startedAt: {
        gte: startOfDay,
        lte: endOfDay
      }
    }, {
      completedAt: {
        gte: startOfDay,
        lte: endOfDay
      }
    }];
  } else if (filters.startDate || filters.endDate) {
    const range = {};
    if (filters.startDate) range.gte = new Date(filters.startDate);
    if (filters.endDate) range.lte = new Date(filters.endDate);
    where.OR = [{
      scheduledAt: range
    }, {
      startedAt: range
    }, {
      completedAt: range
    }];
  }
  return await db.questExecution.findMany({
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
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
};

// Tạo mới một Execution
const createExecution = async (executionData, tx) => {
  const db = tx || prisma;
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
  });
};

// Cập nhật thông tin Execution
const updateExecution = async (executionId, data, tx) => {
  const db = tx || prisma;
  return await db.questExecution.update({
    where: {
      id: executionId
    },
    data,
    include: {
      quest: true
    }
  });
};

// Hoàn thành Execution nguyên tử (chỉ thành công nếu đang IN_PROGRESS)
const completeExecutionAtomically = async (executionId, completedAt, tx) => {
  const db = tx || prisma;
  return await db.questExecution.updateMany({
    where: {
      id: executionId,
      status: 'IN_PROGRESS'
    },
    data: {
      status: 'COMPLETED',
      completedAt
    }
  });
};

// Tính tổng thời lượng (giây) của các FocusSession đã hoàn thành thuộc Execution
const sumCompletedFocusSeconds = async (executionId, tx) => {
  const db = tx || prisma;
  const result = await db.focusSession.aggregate({
    where: {
      executionId,
      status: 'COMPLETED'
    },
    _sum: {
      durationSeconds: true
    }
  });
  return result._sum.durationSeconds || 0;
};

// Kiểm tra Quest có lịch lặp lại (RECURRING) đang hoạt động không
const findActiveRecurringSchedule = async (questId, tx) => {
  const db = tx || prisma;
  return await db.questSchedule.findFirst({
    where: {
      questId,
      scheduleType: 'RECURRING',
      isActive: true
    }
  });
};

// Tìm các Execution theo trạng thái cho một Quest (dùng để chống farm trùng occurrence)
const findQuestExecutionsByStatuses = async (questId, statuses, tx) => {
  const db = tx || prisma;
  return await db.questExecution.findMany({
    where: {
      questId,
      status: {
        in: statuses
      }
    },
    select: {
      id: true,
      status: true,
      scheduleId: true,
      scheduledAt: true,
      startedAt: true,
      completedAt: true
    }
  });
};

// Cộng thưởng XP và Coin cho User khi hoàn thành nhiệm vụ (atomic increment + audit ledger)
const awardRewards = async (userId, xpReward, coinReward, tx, executionId = null) => {
  const db = tx || prisma;
  const upserted = await db.userGamification.upsert({
    where: {
      userId
    },
    create: {
      userId,
      totalXp: BigInt(xpReward),
      level: calculateLevelFromXp(xpReward),
      coinBalance: BigInt(coinReward)
    },
    update: {
      totalXp: {
        increment: BigInt(xpReward)
      },
      coinBalance: {
        increment: BigInt(coinReward)
      }
    }
  });
  let finalGamification = upserted;
  const expectedLevel = calculateLevelFromXp(upserted.totalXp);
  if (upserted.level !== expectedLevel) {
    finalGamification = await db.userGamification.update({
      where: {
        userId
      },
      data: {
        level: expectedLevel
      }
    });
  }
  if (executionId) {
    if (xpReward > 0) {
      await db.xpTransaction.create({
        data: {
          userId,
          amount: xpReward,
          sourceType: 'QUEST_EXECUTION',
          sourceId: executionId,
          idempotencyKey: `quest_execution_xp:${executionId}`,
          description: 'Quest execution completion reward'
        }
      });
    }
    if (coinReward > 0) {
      await db.coinTransaction.create({
        data: {
          userId,
          amount: BigInt(coinReward),
          transactionType: 'EARNED',
          sourceType: 'QUEST_EXECUTION',
          sourceId: executionId,
          idempotencyKey: `quest_execution_coin:${executionId}`,
          description: 'Quest execution completion reward'
        }
      });
    }
  }
  return finalGamification;
};
export const executionsRepository = {
  findExecutionById,
  findExecutions,
  createExecution,
  updateExecution,
  completeExecutionAtomically,
  sumCompletedFocusSeconds,
  findActiveRecurringSchedule,
  findQuestExecutionsByStatuses,
  awardRewards
};