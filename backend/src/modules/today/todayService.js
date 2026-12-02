import { todayRepository } from './todayRepository.js'
import prisma from '../../config/database.js'

// Lấy toàn bộ dữ liệu Today cho người dùng
const getToday = async (userId, queryDate) => {
  // 1. Lấy timezone của user
  const settings = await todayRepository.getUserSettings(userId)
  const timezone = settings?.timezone || 'UTC'

  // 2. Xác định ngày mục tiêu theo định dạng YYYY-MM-DD
  let targetDateStr
  if (queryDate) {
    targetDateStr = queryDate
  } else {
    try {
      targetDateStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date())
    } catch {
      targetDateStr = new Date().toISOString().slice(0, 10)
    }
  }

  const startOfDay = new Date(`${targetDateStr}T00:00:00.000Z`)
  const endOfDay = new Date(`${targetDateStr}T23:59:59.999Z`)
  const targetDayOfWeek = new Date(`${targetDateStr}T12:00:00.000Z`).getUTCDay()
  const targetDayOfMonth = new Date(`${targetDateStr}T12:00:00.000Z`).getUTCDate()

  // 3. Lấy song song dữ liệu Execution, Schedules, Gamification và Streak thực tế
  const [executions, activeSchedules, gamification, primaryStreak, freezeCount] = await Promise.all([
    todayRepository.getExecutionsByDateRange(userId, startOfDay, endOfDay),
    todayRepository.getActiveSchedulesForUser(userId),
    todayRepository.getUserGamification(userId),
    todayRepository.getPrimaryUserStreak(userId),
    todayRepository.countUserStreakFreezes(userId)
  ])

  // 4. Lọc các schedule áp dụng cho ngày truy vấn
  const [challengeMemberships, challengeLogsForDate] = await Promise.all([
    prisma.challengeMember.findMany({
      where: {
        userId,
        status: 'ACCEPTED',
        participantQuestId: { not: null },
        challenge: { status: { in: ['ACTIVE', 'COMPLETED'] } }
      },
      include: {
        challenge: { select: { id: true, mode: true, name: true, status: true, startAt: true, endAt: true } }
      }
    }),
    prisma.challengeProgressLog.findMany({
      where: { userId, businessDay: targetDateStr },
      select: { challengeId: true, executionId: true }
    })
  ])
  const challengeByQuestId = new Map(
    challengeMemberships
      .filter((m) => m.participantQuestId)
      .map((m) => [m.participantQuestId, m.challenge])
  )
  const completedChallengeMap = new Map(
    challengeLogsForDate.map((l) => [l.challengeId, l.executionId])
  )

  const matchingSchedules = activeSchedules.filter((schedule) => {
    const scheduleStart = new Date(schedule.startAt)
    const scheduleEnd = schedule.endAt ? new Date(schedule.endAt) : null

    // Kiểm tra phạm vi hiệu lực của schedule
    if (scheduleStart > endOfDay) return false
    if (scheduleEnd && scheduleEnd < startOfDay) return false

    if (schedule.scheduleType === 'ONE_TIME') {
      return scheduleStart.toISOString().slice(0, 10) === targetDateStr
    }

    if (schedule.scheduleType === 'RECURRING') {
      const rule = schedule.recurrenceRule || {}
      const frequency = rule.frequency

      if (frequency === 'DAILY') {
        return true
      }

      if (frequency === 'WEEKLY') {
        const days = Array.isArray(rule.daysOfWeek) ? rule.daysOfWeek : []
        return days.includes(targetDayOfWeek)
      }

      if (frequency === 'MONTHLY') {
        return scheduleStart.getUTCDate() === targetDayOfMonth
      }
    }

    return false
  }).map((s) => {
    const ch = challengeByQuestId.get(s.questId) || null
    return {
      id: s.id,
      questId: s.questId,
      scheduleType: s.scheduleType,
      timeOfDay: s.recurrenceRule?.timeOfDay || s.startAt.toISOString().slice(11, 16),
      quest: s.quest,
      challengeMeta: ch
        ? {
          challengeId: ch.id,
          mode: ch.mode,
          title: ch.name,
          status: ch.status,
          businessDay: targetDateStr,
          completedOnDate: completedChallengeMap.has(ch.id),
          executionId: completedChallengeMap.get(ch.id) || null
        }
        : null
    }
  })

  // 5. Tính toán các chỉ số thống kê tổng hợp (Summary)
  const completedTasks = executions.filter((e) => e.status === 'COMPLETED').length
  const totalTasks = Math.max(executions.length, matchingSchedules.length)
  const completionRatePercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
  const totalFocusDurationSeconds = executions.reduce((sum, e) => sum + (e.durationSeconds || 0), 0)

  // 6. Định dạng gamification
  const formattedGamification = {
    totalXp: gamification ? Number(gamification.totalXp) : 0,
    level: gamification ? gamification.level : 1,
    coinBalance: gamification ? Number(gamification.coinBalance) : 0
  }

  // 7. Định dạng streak từ bảng Streak thực tế (authoritative Backend state)
  const lastQualifiedKey = primaryStreak?.lastQualifiedDate
    ? primaryStreak.lastQualifiedDate.toISOString().slice(0, 10)
    : null
  const isQualifiedToday = lastQualifiedKey === targetDateStr || completedTasks > 0
  const currentCount = primaryStreak ? primaryStreak.currentCount : 0
  const longestCount = primaryStreak ? primaryStreak.longestCount : 0
  const streak = {
    currentCount,
    longestCount,
    isQualifiedToday,
    lastQualifiedDate: lastQualifiedKey,
    freezeCount,
    isAtRisk: currentCount > 0 && !isQualifiedToday
  }

  return {
    date: targetDateStr,
    timezone,
    summary: {
      totalTasks,
      completedTasks,
      completionRatePercentage,
      totalFocusDurationSeconds
    },
    executions,
    schedules: matchingSchedules,
    streak,
    gamification: formattedGamification
  }
}

export const todayService = {
  getToday
}
