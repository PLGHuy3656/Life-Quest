import prisma from '../../config/database.js'

// Lấy danh sách gợi ý của User
const findUserRecommendations = async (userId, status) => {
  const where = { userId }
  if (status) {
    where.status = status
  }

  return await prisma.recommendation.findMany({
    where,
    orderBy: { createdAt: 'desc' }
  })
}

// Tìm gợi ý theo ID
const findRecommendationById = async (id, tx) => {
  const db = tx || prisma
  return await db.recommendation.findUnique({
    where: { id }
  })
}

// Cập nhật trạng thái gợi ý
const updateRecommendationStatus = async (id, status, extraData = {}, tx) => {
  const db = tx || prisma
  return await db.recommendation.update({
    where: { id },
    data: {
      status,
      ...extraData
    }
  })
}

// Tạo gợi ý mới
const createRecommendation = async (userId, data, tx) => {
  const db = tx || prisma
  return await db.recommendation.create({
    data: {
      userId,
      type: data.type,
      source: data.source,
      payload: data.payload,
      status: 'PENDING'
    }
  })
}

// Hết hạn các gợi ý PENDING cũ cùng loại trước khi chèn đợt mới (chống trùng lặp)
const expirePendingByTypes = async (userId, types = [], tx) => {
  if (!Array.isArray(types) || types.length === 0) return { count: 0 }
  const db = tx || prisma
  return await db.recommendation.updateMany({
    where: {
      userId,
      status: 'PENDING',
      type: { in: types }
    },
    data: {
      status: 'EXPIRED'
    }
  })
}

// Gom dữ liệu hành vi 14 ngày gần nhất cho Behavioral Analyzer Tầng 1
const collectBehavioralSnapshot14d = async (userId, allowMockFallback = false) => {
  const since14d = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)

  const [
    settings,
    activeQuests,
    executions,
    focusSessions,
    streaks,
    gamification,
    friendships,
    freezeItem
  ] = await Promise.all([
    prisma.userSettings.findUnique({ where: { userId } }),
    prisma.quest.findMany({
      where: { userId, status: 'ACTIVE', deletedAt: null },
      include: { schedules: { where: { isActive: true } } },
      take: 50
    }),
    prisma.questExecution.findMany({
      where: { userId, createdAt: { gte: since14d } },
      include: { quest: { select: { title: true } } },
      take: 250
    }),
    prisma.focusSession.findMany({
      where: {
        execution: { userId },
        startedAt: { gte: since14d }
      },
      take: 200
    }),
    prisma.streak.findMany({ where: { userId } }),
    prisma.userGamification.findUnique({ where: { userId } }),
    prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ requesterId: userId }, { receiverId: userId }]
      },
      take: 50
    }),
    prisma.rewardItem.findFirst({
      where: {
        isActive: true,
        OR: [
          { code: { contains: 'FREEZE', mode: 'insensitive' } },
          { category: { contains: 'FREEZE', mode: 'insensitive' } }
        ]
      }
    })
  ])

  let freezeCount = 0
  if (freezeItem) {
    const inv = await prisma.userInventory.findUnique({
      where: { userId_rewardItemId: { userId, rewardItemId: freezeItem.id } }
    })
    freezeCount = inv ? Number(inv.quantity || 0) : 0
  }

  const friendIds = friendships.map((f) => (f.requesterId === userId ? f.receiverId : f.requesterId))
  let friendChallenges = []
  if (friendIds.length > 0) {
    const challenges = await prisma.challenge.findMany({
      where: {
        status: { in: ['UPCOMING', 'ACTIVE'] },
        members: {
          some: {
            userId: { in: friendIds },
            status: 'ACCEPTED'
          }
        }
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                profile: { select: { displayName: true } }
              }
            }
          }
        }
      },
      take: 10
    })

    friendChallenges = challenges.map((ch) => {
      const alreadyJoined = ch.members.some((m) => m.userId === userId && m.status === 'ACCEPTED')
      const friendNames = ch.members
        .filter((m) => friendIds.includes(m.userId) && m.status === 'ACCEPTED')
        .map((m) => m.user?.profile?.displayName || m.user?.username || 'Bạn bè')
      return {
        challengeId: ch.id,
        name: ch.name,
        friendNames,
        alreadyJoined
      }
    })
  }

  const activeSchedules = activeQuests.flatMap((q) =>
    (q.schedules || []).map((s) => ({
      scheduleId: s.id,
      questId: q.id,
      scheduleType: s.scheduleType,
      timeOfDay: s.recurrenceRule?.timeOfDay || null,
      daysOfWeek: Array.isArray(s.recurrenceRule?.daysOfWeek) ? s.recurrenceRule.daysOfWeek : undefined
    }))
  )

  return {
    userId,
    timezone: settings?.timezone || process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh',
    allowMockFallback,
    activeQuests: activeQuests.map((q) => ({
      questId: q.id,
      title: q.title,
      goalId: q.goalId,
      milestoneId: q.milestoneId,
      type: q.type
    })),
    activeSchedules,
    executions: executions.map((e) => ({
      questId: e.questId,
      questTitle: e.quest?.title || 'Nhiệm vụ',
      status: e.status,
      completedAt: e.completedAt ? e.completedAt.toISOString() : null,
      scheduledAt: e.scheduledAt ? e.scheduledAt.toISOString() : null,
      durationSeconds: e.durationSeconds || 0
    })),
    focusSessions: focusSessions.map((f) => ({
      startedAt: f.startedAt.toISOString(),
      durationSeconds: f.durationSeconds || 0,
      status: f.status
    })),
    streaks: streaks.map((s) => ({
      currentCount: s.currentCount,
      longestCount: s.longestCount,
      freezeCount
    })),
    coinBalance: Number(gamification?.coinBalance || 0),
    friendChallenges,
    freezeRewardItem: freezeItem
      ? {
        rewardItemId: freezeItem.id,
        name: freezeItem.name,
        priceCoin: Number(freezeItem.priceCoin || 150)
      }
      : null
  }
}

export const recommendationsRepository = {
  findUserRecommendations,
  findRecommendationById,
  updateRecommendationStatus,
  createRecommendation,
  expirePendingByTypes,
  collectBehavioralSnapshot14d
}
