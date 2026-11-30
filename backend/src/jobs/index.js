import cron from 'node-cron'
import { runStreakRiskJob, runStreakDailyResetJob } from './streakJobs.js'
import { runDuoDailyJob } from './duoJobs.js'
import { runChallengeCompletionJob } from './challengeJobs.js'
import { runDailyRecommendationJob } from './recommendationJobs.js'
import { runDueSoonProofReminderJob } from './proofReminderJob.js'

let scheduledTasks = []
const inFlightJobs = new Set()

export const runWithGuard = async (jobName, fn) => {
  if (inFlightJobs.has(jobName)) {
    // eslint-disable-next-line no-console
    console.warn(`[Jobs] Skipping overlapping execution for "${jobName}"`)
    return { skipped: true, reason: 'IN_FLIGHT' }
  }

  inFlightJobs.add(jobName)
  try {
    return await fn()
  } catch (error) {
    // Isolate job error from crashing process while recording diagnostic message
    // eslint-disable-next-line no-console
    console.error(`[Jobs] Job "${jobName}" failed:`, error?.message || error)
    return { failed: true, error: error?.message || 'Unknown error' }
  } finally {
    inFlightJobs.delete(jobName)
  }
}

export const startScheduledJobs = () => {
  // Không tự bật cron khi đang chạy test để tránh treo tiến trình test
  if (process.env.NODE_ENV === 'test') {
    return []
  }

  if (scheduledTasks.length > 0) {
    return scheduledTasks
  }

  const timezone = process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh'

  scheduledTasks = [
    // 20:00 mỗi tối: nhắc nhở nguy cơ mất chuỗi
    cron.schedule('0 20 * * *', () => runWithGuard('streakRisk', () => runStreakRiskJob()), { timezone }),

    // 00:05 mỗi sáng: chốt chuỗi cuối ngày & tiêu thụ Streak Freeze
    cron.schedule('5 0 * * *', () => runWithGuard('streakDailyReset', () => runStreakDailyResetJob()), { timezone }),

    // 00:10 mỗi sáng: đánh giá Duo cuối ngày & hủy lời mời quá hạn
    cron.schedule('10 0 * * *', () => runWithGuard('duoDaily', () => runDuoDailyJob()), { timezone }),

    // Mỗi 5 phút: kích hoạt Challenge đến hạn & chốt BXH + trao thưởng idempotent
    cron.schedule('*/5 * * * *', () => runWithGuard('challengeCompletion', () => runChallengeCompletionJob()), { timezone }),

    // 06:00 mỗi sáng: sinh gợi ý cá nhân hóa đầu ngày (Nhánh 5B)
    cron.schedule('0 6 * * *', () => runWithGuard('dailyRecommendations', () => runDailyRecommendationJob()), { timezone }),

    // Mỗi 15 phút: nhắc nhở task sắp hết hạn <= 2 giờ chưa nộp ảnh minh chứng
    cron.schedule('*/15 * * * *', () => runWithGuard('dueSoonProofReminder', () => runDueSoonProofReminderJob()), { timezone })
  ]

  return scheduledTasks
}

export const stopScheduledJobs = () => {
  for (const task of scheduledTasks) {
    task.stop()
  }
  scheduledTasks = []
}

export const getSchedulerState = () => ({
  activeTaskCount: scheduledTasks.length,
  inFlightJobs: Array.from(inFlightJobs),
  timezone: process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh'
})

export {
  runStreakRiskJob,
  runStreakDailyResetJob,
  runDuoDailyJob,
  runChallengeCompletionJob,
  runDailyRecommendationJob,
  runDueSoonProofReminderJob
}
