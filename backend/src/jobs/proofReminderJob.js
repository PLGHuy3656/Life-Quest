import prisma from '../config/database.js'
import { notificationsService } from '../modules/notifications/notificationsService.js'

const TWO_HOURS_MS = 2 * 60 * 60 * 1000

const getTodayDayStart = () => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  return new Date(`${formatter.format(new Date())}T00:00:00.000+07:00`)
}

/**
 * Job kiểm tra các nhiệm vụ đang thực hiện (IN_PROGRESS) sắp hết hạn (<= 2 giờ)
 * mà chưa nộp ảnh minh chứng -> gửi cảnh báo 1 lần/execution/ngày.
 */
export const runDueSoonProofReminderJob = async (now = new Date()) => {
  const twoHoursLater = new Date(now.getTime() + TWO_HOURS_MS)
  const dayStart = getTodayDayStart()

  const dueSoonExecutions = await prisma.questExecution.findMany({
    where: {
      status: 'IN_PROGRESS',
      proofs: { none: { deletedAt: null } },
      quest: {
        deletedAt: null,
        status: 'ACTIVE',
        dueAt: {
          gt: now,
          lte: twoHoursLater
        }
      }
    },
    include: {
      quest: {
        select: { id: true, title: true, dueAt: true }
      }
    }
  })

  let notifiedCount = 0
  for (const exec of dueSoonExecutions) {
    const existing = await prisma.notification.findFirst({
      where: {
        userId: exec.userId,
        type: 'PROOF_DUE_SOON',
        createdAt: { gte: dayStart },
        data: { path: ['executionId'], equals: exec.id }
      },
      select: { id: true }
    })
    if (existing) continue

    await notificationsService.notifyUser(exec.userId, {
      type: 'PROOF_DUE_SOON',
      title: `⏰ Sắp hết hạn: "${exec.quest.title}"`,
      body: 'Nhiệm vụ của bạn còn dưới 2 giờ nữa sẽ hết hạn. Hãy nộp ảnh minh chứng trước khi quá giờ!',
      data: { executionId: exec.id, questId: exec.questId }
    })
    notifiedCount += 1
  }

  return { checked: dueSoonExecutions.length, notifiedCount }
}
