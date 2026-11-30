import prisma from '../config/database.js'
import { EVENT_TYPES } from '../common/events/eventTypes.js'
import { getBusinessDayBoundaries } from '../common/utils/businessDay.js'
import { notificationsService } from '../modules/notifications/notificationsService.js'
import { duosService } from '../modules/duos/duosService.js'

// Kiểm tra 1 thành viên đã đạt điều kiện trong ngày hôm qua (theo CRON_TIMEZONE) chưa
const didMemberQualifyOnDay = async (userId, ruleId, yesterdayDateOnly, yesterdayStartUtc, todayStartUtc) => {
  if (ruleId) {
    const streak = await prisma.streak.findUnique({
      where: {
        userId_ruleId: {
          userId,
          ruleId
        }
      },
      select: { lastQualifiedDate: true }
    })

    if (streak?.lastQualifiedDate && new Date(streak.lastQualifiedDate) >= yesterdayDateOnly) {
      return true
    }
  }

  const completedExecution = await prisma.questExecution.findFirst({
    where: {
      userId,
      status: 'COMPLETED',
      completedAt: {
        gte: yesterdayStartUtc,
        lt: todayStartUtc
      }
    },
    select: { id: true }
  })

  return Boolean(completedExecution)
}

// Job 3: Đánh giá Duo cuối ngày & hủy lời mời Duo quá hạn
export const runDuoDailyJob = async (
  now = new Date(),
  inviteExpiryHours = 48,
  timeZone = process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh'
) => {
  const expiryCutoff = new Date(now.getTime() - inviteExpiryHours * 60 * 60 * 1000)

  // A. Hủy các lời mời Duo PENDING quá hạn
  const expiredDuos = await prisma.duo.findMany({
    where: {
      status: 'PENDING',
      createdAt: { lte: expiryCutoff }
    },
    select: { id: true }
  })

  let expiredInvitesCancelled = 0
  for (const duo of expiredDuos) {
    await prisma.$transaction(async (tx) => {
      await tx.duoMember.updateMany({
        where: {
          duoId: duo.id,
          status: 'INVITED'
        },
        data: { status: 'DECLINED' }
      })

      await tx.duo.update({
        where: { id: duo.id },
        data: { status: 'DISBANDED' }
      })
    })
    expiredInvitesCancelled += 1
  }

  // B. Đánh giá các Duo đang ACTIVE cho ngày hôm qua (theo CRON_TIMEZONE)
  const { yesterdayDateOnly, yesterdayStartUtc, todayStartUtc } = getBusinessDayBoundaries(now, timeZone)

  const activeDuos = await prisma.duo.findMany({
    where: { status: 'ACTIVE' },
    include: {
      members: {
        where: { status: 'ACCEPTED' },
        select: { userId: true }
      }
    }
  })

  let streaksIncremented = 0
  let streaksReset = 0

  for (const duo of activeDuos) {
    if (duo.members.length < 2) continue

    // Idempotency guard: tránh cộng dồn 2 lần nếu job bị chạy lại trong cùng 1 business day
    if (duo.currentStreak > 0 && duo.updatedAt >= todayStartUtc) {
      continue
    }

    const qualificationResults = await Promise.all(
      duo.members.map((m) =>
        didMemberQualifyOnDay(m.userId, duo.ruleId, yesterdayDateOnly, yesterdayStartUtc, todayStartUtc)
      )
    )

    const allQualified = qualificationResults.every(Boolean)

    if (allQualified) {
      const nextStreak = duo.currentStreak + 1
      await prisma.duo.update({
        where: { id: duo.id },
        data: {
          currentStreak: nextStreak,
          longestStreak: Math.max(duo.longestStreak, nextStreak)
        }
      })
      streaksIncremented += 1
    } else if (duo.currentStreak > 0) {
      const previousStreak = duo.currentStreak
      await prisma.duo.update({
        where: { id: duo.id },
        data: { currentStreak: 0 }
      })
      streaksReset += 1

      for (const member of duo.members) {
        await notificationsService.notifyUser(member.userId, {
          type: EVENT_TYPES.DUO_STREAK_LOST,
          title: 'Chuỗi Duo đã bị gián đoạn',
          body: `Chuỗi đồng hành ${previousStreak} ngày của Duo vừa bị đặt lại về 0.`,
          data: {
            duoId: duo.id,
            previousStreak
          }
        })
      }
    }
  }

  // C. Tự động chốt kết quả các Duo đã hết thời hạn durationDays
  const duosToSettle = await prisma.duo.findMany({
    where: {
      status: 'ACTIVE',
      settledAt: null
    }
  })

  let duosSettled = 0
  for (const d of duosToSettle) {
    const start = d.activatedAt || d.createdAt
    const durationDays = d.durationDays || 7
    const expiryTime = new Date(start.getTime() + durationDays * 24 * 60 * 60 * 1000)
    if (now >= expiryTime) {
      try {
        await duosService.settleDuo('SYSTEM', d.id)
        duosSettled += 1
      } catch {
        // continue
      }
    }
  }

  return {
    expiredInvitesCancelled,
    activeEvaluated: activeDuos.length,
    streaksIncremented,
    streaksReset,
    duosSettled
  }
}
