import prisma from '../../config/database.js'

// Lấy cài đặt người dùng (để xác định timezone)
const getUserSettings = async (userId) => {
  return await prisma.userSettings.findUnique({
    where: {
      userId
    }
  })
}

// Lấy danh sách Execution diễn ra hoặc được lên lịch trong khoảng thời gian ngày truy vấn
const getExecutionsByDateRange = async (userId, startOfDay, endOfDay) => {
  return await prisma.questExecution.findMany({
    where: {
      userId,
      OR: [
        {
          scheduledAt: {
            gte: startOfDay,
            lte: endOfDay
          }
        },
        {
          startedAt: {
            gte: startOfDay,
            lte: endOfDay
          }
        },
        {
          completedAt: {
            gte: startOfDay,
            lte: endOfDay
          }
        }
      ]
    },
    include: {
      quest: {
        select: {
          id: true,
          title: true,
          description: true,
          type: true,
          priority: true,
          targetValue: true,
          targetUnit: true,
          xpReward: true,
          coinReward: true
        }
      }
    },
    orderBy: {
      createdAt: 'asc'
    }
  })
}

// Lấy toàn bộ Schedule đang active của các Quest đang active thuộc sở hữu hoặc được giao cho user
const getActiveSchedulesForUser = async (userId) => {
  return await prisma.questSchedule.findMany({
    where: {
      isActive: true,
      quest: {
        status: 'ACTIVE',
        deletedAt: null,
        OR: [
          { userId, assigneeUserId: null },
          { userId, assigneeUserId: userId },
          { assigneeUserId: userId }
        ]
      }
    },
    include: {
      quest: {
        select: {
          id: true,
          title: true,
          description: true,
          type: true,
          priority: true,
          xpReward: true,
          coinReward: true,
          goalId: true,
          assigneeUserId: true
        }
      }
    }
  })
}

// Lấy thông tin gamification của người dùng
const getUserGamification = async (userId) => {
  return await prisma.userGamification.findUnique({
    where: {
      userId
    }
  })
}

// Lấy tiến trình Streak đang hoạt động của người dùng (ưu tiên currentCount cao nhất)
const getPrimaryUserStreak = async (userId) => {
  return await prisma.streak.findFirst({
    where: {
      userId,
      rule: { isActive: true }
    },
    orderBy: [
      { currentCount: 'desc' },
      { longestCount: 'desc' },
      { updatedAt: 'desc' }
    ]
  })
}

// Đếm số vật phẩm STREAK_FREEZE khả dụng
const countUserStreakFreezes = async (userId) => {
  const agg = await prisma.userInventory.aggregate({
    where: {
      userId,
      quantity: { gt: 0 },
      rewardItem: {
        isActive: true,
        OR: [
          { code: 'STREAK_FREEZE' },
          { category: 'STREAK_FREEZE' }
        ]
      }
    },
    _sum: { quantity: true }
  })
  return agg._sum.quantity || 0
}

export const todayRepository = {
  getUserSettings,
  getExecutionsByDateRange,
  getActiveSchedulesForUser,
  getUserGamification,
  getPrimaryUserStreak,
  countUserStreakFreezes
}
