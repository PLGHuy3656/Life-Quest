import cron from 'node-cron'
import { runStreakRiskJob, runStreakDailyResetJob } from './streakJobs.js'
import { runDuoDailyJob } from './duoJobs.js'
import { runChallengeCompletionJob } from './challengeJobs.js'
import { runHeartDailyEvaluationJob } from './heartJobs.js'
import { socialStreakService } from '../modules/collaboration/socialStreakService.js'

let scheduledTasks = []
const inFlightJobs = new Map()

export const runWithGuard = async (jobName, fn) => {
  if (inFlightJobs.has(jobName)) {
    // eslint-disable-next-line no-console
    console.warn(`[Jobs] Skipping overlapping execution for "${jobName}"`)
    return { skipped: true, reason: 'IN_FLIGHT' }
  }

  let resolveTracked
  const trackedPromise = new Promise((resolve) => {
    resolveTracked = resolve
  })
  inFlightJobs.set(jobName, trackedPromise)
  try {
    return await fn()
  } catch (error) {
    // Isolate job error from crashing process while recording diagnostic message
    // eslint-disable-next-line no-console
    console.error(`[Jobs] Job "${jobName}" failed:`, error?.message || error)
    return { failed: true, error: error?.message || 'Unknown error' }
  } finally {
    inFlightJobs.delete(jobName)
    resolveTracked()
  }
}

export const waitForInFlightJobs = async (timeoutMs = 5000) => {
  if (inFlightJobs.size === 0) return
  const pending = Promise.allSettled(Array.from(inFlightJobs.values()))
  await Promise.race([
    pending,
    new Promise((resolve) => setTimeout(resolve, timeoutMs).unref())
  ])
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

    // 00:15 mỗi sáng: đánh giá cuối ngày & cập nhật Heart (idempotent + bù ngày đã đóng)
    cron.schedule('15 0 * * *', () => runWithGuard('heartDailyEvaluation', () => runHeartDailyEvaluationJob()), { timezone }),

    // 00:20 mỗi sáng: đối soát Chuỗi đồng hành xã hội theo ngày đã đóng (idempotent, theo thứ tự thời gian)
    cron.schedule('20 0 * * *', () => runWithGuard('socialStreakDailyReconcile', () => socialStreakService.reconcileAllSocialStreaks()), { timezone }),

    // Mỗi 5 phút: kích hoạt Challenge đến hạn & chốt BXH + trao thưởng idempotent
    cron.schedule('*/5 * * * *', () => runWithGuard('challengeCompletion', () => runChallengeCompletionJob()), { timezone })
  ]

  // Reconcile any missed closed business days safely after container/backend restart
  setTimeout(() => {
    void runWithGuard('heartStartupReconcile', () => runHeartDailyEvaluationJob())
    void runWithGuard('socialStreakStartupReconcile', () => socialStreakService.reconcileAllSocialStreaks())
  }, 5000).unref()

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
  inFlightJobs: Array.from(inFlightJobs.keys()),
  timezone: process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh'
})

export {
  runStreakRiskJob,
  runStreakDailyResetJob,
  runDuoDailyJob,
  runChallengeCompletionJob,
  runHeartDailyEvaluationJob
}
