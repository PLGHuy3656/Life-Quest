import { randomUUID } from 'crypto'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import eventBus from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'
import { outboxRepository } from '../outbox/outboxRepository.js'
import { isOutboxV2Enabled } from '../outbox/outboxContract.js'
import { acquireUserEconomyLock, acquireUserHeartLock } from '../../common/locks/accountLocks.js'
import { notificationsService } from '../notifications/notificationsService.js'
import { formatOccurrenceDateKey, HABIT_TIMEZONE, isScheduledOn } from '../schedules/occurrencePolicy.js'

export const HEART_POLICY_VERSION = 'HEART_V1'
export const MAX_RECONCILE_DAYS = 14
export const DISCIPLINE_RECOVERY_TARGET_DAYS = 3
export const NATURAL_RECOVERY_HOURS = 72
export const NATURAL_RECOVERY_INTERVAL_MS = NATURAL_RECOVERY_HOURS * 60 * 60 * 1000
export const HEART_COIN_RECOVERY_COST = 100

/**
 * Production-safe test clock resolution:
 * - Completely IGNORED unless NODE_ENV === 'test' AND ALLOW_TEST_CLOCK === 'true'
 *   AND the caller supplies the exact TEST_CLOCK_SECRET header.
 */
export function resolveHeartNow(req) {
  if (
    process.env.NODE_ENV === 'test' &&
    process.env.ALLOW_TEST_CLOCK === 'true' &&
    process.env.TEST_CLOCK_SECRET &&
    req?.get?.('x-test-clock-secret') === process.env.TEST_CLOCK_SECRET
  ) {
    const raw = req.get('x-test-now')
    if (raw) {
      const parsed = new Date(raw)
      if (!Number.isNaN(parsed.getTime())) return parsed
    }
  }
  return new Date()
}

export const getHeartConfig = () => {
  const defaultBalance = Number(process.env.HEART_DEFAULT_BALANCE)
  const maxBalance = Number(process.env.HEART_MAX_BALANCE)
  const safeMax = Number.isInteger(maxBalance) && maxBalance >= 1 && maxBalance <= 20 ? maxBalance : 3
  const safeDefault = Number.isInteger(defaultBalance) && defaultBalance >= 0 && defaultBalance <= safeMax
    ? defaultBalance
    : safeMax
  return { defaultBalance: safeDefault, maxBalance: safeMax, policyVersion: HEART_POLICY_VERSION }
}

const shiftDay = (day, offset) => new Date(Date.parse(`${day}T00:00:00Z`) + offset * 86_400_000)
  .toISOString().slice(0, 10)

export const ensureHeartAccount = async (userId, db = prisma, now = new Date()) => {
  const existing = await db.heartAccount.findUnique({ where: { userId } })
  if (existing) return existing
  const { defaultBalance, maxBalance, policyVersion } = getHeartConfig()
  try {
    return await db.heartAccount.create({
      data: {
        userId,
        balance: defaultBalance,
        maxBalance,
        consecutiveFailedDays: 0,
        consecutiveSuccessDays: 0,
        lastEvaluatedDate: null,
        naturalRecoveryAnchorAt: defaultBalance < maxBalance ? now : null,
        lastCoinRecoveryDate: null,
        activatedAt: now,
        policyVersion
      }
    })
  } catch (error) {
    if (error?.code === 'P2002') {
      return await db.heartAccount.findUnique({ where: { userId } })
    }
    throw error
  }
}

export const getFirstEligibleDate = (activatedAt) =>
  shiftDay(formatOccurrenceDateKey(activatedAt, HABIT_TIMEZONE), 1)

/**
 * Applies elapsed 72-hour Natural Recovery transitions INSIDE an already-locked transaction.
 * Caller MUST hold `acquireUserHeartLock(tx, userId)`.
 */
async function applyNaturalRecoveryTx(tx, userId, now) {
  const account = await ensureHeartAccount(userId, tx, now)
  const recoveredEvents = []

  if (account.balance >= account.maxBalance) {
    if (account.naturalRecoveryAnchorAt !== null) {
      await tx.heartAccount.update({
        where: { userId },
        data: { naturalRecoveryAnchorAt: null }
      })
    }
    return { account: { ...account, naturalRecoveryAnchorAt: null }, recoveredEvents }
  }

  let anchor = account.naturalRecoveryAnchorAt
  if (!anchor) {
    const latestLedger = await tx.heartLedger.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true }
    })
    anchor = latestLedger?.createdAt || account.updatedAt || now
    await tx.heartAccount.update({
      where: { userId },
      data: { naturalRecoveryAnchorAt: anchor }
    })
  }

  let currentBalance = account.balance
  let anchorMs = anchor.getTime()
  const nowMs = now.getTime()

  while (currentBalance < account.maxBalance && nowMs - anchorMs >= NATURAL_RECOVERY_INTERVAL_MS) {
    const stepTime = new Date(anchorMs + NATURAL_RECOVERY_INTERVAL_MS)
    const idemKey = `heart_nat:${userId}:${stepTime.toISOString()}`
    const exists = await tx.heartLedger.findUnique({ where: { idempotencyKey: idemKey } })
    if (!exists) {
      currentBalance = Math.min(account.maxBalance, currentBalance + 1)
      const stepDate = formatOccurrenceDateKey(stepTime, HABIT_TIMEZONE)
      await tx.heartLedger.create({
        data: {
          userId,
          delta: 1,
          balanceAfter: currentBalance,
          reason: 'NATURAL_RECOVERY',
          businessDate: stepDate,
          idempotencyKey: idemKey,
          createdAt: stepTime
        }
      })
      recoveredEvents.push({ balanceAfter: currentBalance, occurredAt: stepTime })
    }
    anchorMs = stepTime.getTime()
  }

  const nextAnchor = currentBalance >= account.maxBalance ? null : new Date(anchorMs)
  const nextConsecutiveSuccess = currentBalance >= account.maxBalance ? 0 : account.consecutiveSuccessDays

  const updated = await tx.heartAccount.update({
    where: { userId },
    data: {
      balance: currentBalance,
      naturalRecoveryAnchorAt: nextAnchor,
      consecutiveSuccessDays: nextConsecutiveSuccess
    }
  })

  return { account: updated, recoveredEvents }
}

export const applyNaturalRecoveryForUser = async (userId, { now = new Date() } = {}) => {
  const { account, recoveredEvents } = await prisma.$transaction(async (tx) => {
    await acquireUserHeartLock(tx, userId)
    return await applyNaturalRecoveryTx(tx, userId, now)
  })

  for (const ev of recoveredEvents) {
    eventBus.emit(EVENT_TYPES.HEART_RECOVERED_NATURAL, {
      userId,
      balanceAfter: ev.balanceAfter,
      occurredAt: ev.occurredAt.toISOString()
    })
  }

  return { account, recoveredCount: recoveredEvents.length }
}

export const getHeartSummary = async (userId, now = new Date()) => {
  const { account } = await applyNaturalRecoveryForUser(userId, { now })
  return {
    balance: account.balance,
    maxBalance: account.maxBalance,
    consecutiveFailedDays: account.consecutiveFailedDays,
    consecutiveSuccessDays: account.consecutiveSuccessDays,
    lastEvaluatedDate: account.lastEvaluatedDate,
    naturalRecoveryAnchorAt: account.naturalRecoveryAnchorAt,
    lastCoinRecoveryDate: account.lastCoinRecoveryDate,
    activatedAt: account.activatedAt,
    firstEligibleDate: getFirstEligibleDate(account.activatedAt),
    policyVersion: account.policyVersion
  }
}

export const getHeartLedger = async (userId, query = {}) => {
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20))
  const skip = (page - 1) * limit

  const [account, ledgers, totalLedgers, recentEvaluations] = await Promise.all([
    ensureHeartAccount(userId),
    prisma.heartLedger.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit
    }),
    prisma.heartLedger.count({ where: { userId } }),
    prisma.heartDailyEvaluation.findMany({
      where: { userId },
      orderBy: { businessDate: 'desc' },
      take: 14
    })
  ])

  return {
    summary: {
      balance: account.balance,
      maxBalance: account.maxBalance,
      consecutiveFailedDays: account.consecutiveFailedDays,
      consecutiveSuccessDays: account.consecutiveSuccessDays,
      lastEvaluatedDate: account.lastEvaluatedDate,
      naturalRecoveryAnchorAt: account.naturalRecoveryAnchorAt,
      lastCoinRecoveryDate: account.lastCoinRecoveryDate,
      activatedAt: account.activatedAt,
      policyVersion: account.policyVersion
    },
    ledgers,
    recentEvaluations,
    pagination: {
      page,
      limit,
      total: totalLedgers,
      totalPages: Math.ceil(totalLedgers / limit) || 1
    }
  }
}

/**
 * Evaluates a single closed business date (`YYYY-MM-DD`, Asia/Ho_Chi_Minh) for one user.
 * - Preserves existing Heart loss rules (2 consecutive failed eligible days -> -1 Heart).
 * - Implements INT-01H.1 Discipline Recovery:
 *   - 3 consecutive qualifying successful eligible days while balance < maxBalance -> +1 Heart (consumed once).
 *   - Empty day pauses (preserves) `consecutiveSuccessDays` while resetting `consecutiveFailedDays = 0`.
 *   - Failed eligible day resets `consecutiveSuccessDays = 0`.
 *   - When balance === maxBalance, never accumulates unlimited recovery credits (`consecutiveSuccessDays = 0`).
 */
export const evaluateBusinessDayForUser = async (userId, businessDate, { now = new Date() } = {}) => {
  const today = formatOccurrenceDateKey(now, HABIT_TIMEZONE)
  if (businessDate >= today) {
    return { skipped: true, reason: 'DAY_NOT_CLOSED', businessDate }
  }

  let committedDeduction = null
  let committedDisciplineRecovery = null
  let naturalEvents = []

  const txResult = await prisma.$transaction(async (tx) => {
    await acquireUserHeartLock(tx, userId)

    // Process any elapsed 72h natural recovery up to the end of `businessDate` chronologically first
    const dayEndUtc = new Date(`${shiftDay(businessDate, 1)}T00:00:00+07:00`)
    const chronoNow = dayEndUtc.getTime() <= now.getTime() ? dayEndUtc : now
    const natRes = await applyNaturalRecoveryTx(tx, userId, chronoNow)
    naturalEvents = natRes.recoveredEvents
    const account = natRes.account

    const firstEligibleDate = getFirstEligibleDate(account.activatedAt)
    if (businessDate < firstEligibleDate) {
      return { skipped: true, reason: 'BEFORE_ACTIVATION', businessDate }
    }

    const existingEval = await tx.heartDailyEvaluation.findUnique({
      where: { userId_businessDate: { userId, businessDate } }
    })
    if (existingEval) {
      return { alreadyEvaluated: true, evaluation: existingEval }
    }

    const quests = await tx.quest.findMany({
      where: {
        userId,
        deletedAt: null,
        status: 'ACTIVE',
        createdAt: { lt: dayEndUtc }
      },
      include: {
        schedules: { where: { isActive: true } },
        executions: {
          where: { status: 'COMPLETED' },
          select: { id: true, scheduledAt: true, startedAt: true, completedAt: true }
        }
      }
    })

    const challengeLinks = await tx.challengeMember.findMany({
      where: { userId, participantQuestId: { not: null } },
      select: { participantQuestId: true }
    })
    const challengeQuestIds = new Set(challengeLinks.map((c) => c.participantQuestId).filter(Boolean))

    let requiredCount = 0
    let completedCount = 0

    for (const quest of quests) {
      if (challengeQuestIds.has(quest.id)) continue
      const hasActiveSchedules = quest.schedules.length > 0
      let isRequiredOnDate = false
      let isRecurring = false

      if (hasActiveSchedules) {
        isRecurring = quest.schedules.some((s) => s.scheduleType === 'RECURRING')
        isRequiredOnDate = quest.schedules.some((s) => isScheduledOn(s, businessDate))
      } else if (quest.dueAt) {
        isRequiredOnDate = formatOccurrenceDateKey(quest.dueAt, HABIT_TIMEZONE) === businessDate
      }

      if (!isRequiredOnDate) continue
      requiredCount += 1

      const completedOnDate = quest.executions.some((ex) => {
        const ref = ex.scheduledAt || ex.startedAt || ex.completedAt
        if (!ref) return false
        const exDate = formatOccurrenceDateKey(ref, HABIT_TIMEZONE)
        return isRecurring ? exDate === businessDate : exDate <= businessDate
      }) || (!isRecurring && quest.completedAt && formatOccurrenceDateKey(quest.completedAt, HABIT_TIMEZONE) <= businessDate)

      if (completedOnDate) completedCount += 1
    }

    let outcome = 'EMPTY_DAY'
    let nextConsecutiveFailed = 0
    let nextConsecutiveSuccess = account.consecutiveSuccessDays
    let heartDelta = 0
    let nextBalance = account.balance
    let nextAnchor = account.naturalRecoveryAnchorAt

    if (requiredCount === 0) {
      // Empty day: resets failure counter, PAUSES (preserves) discipline recovery streak
      outcome = 'EMPTY_DAY'
      nextConsecutiveFailed = 0
      nextConsecutiveSuccess = account.balance >= account.maxBalance ? 0 : account.consecutiveSuccessDays
    } else if (completedCount >= requiredCount) {
      outcome = 'SUCCESS'
      nextConsecutiveFailed = 0
      if (account.balance < account.maxBalance) {
        const candidateSuccess = account.consecutiveSuccessDays + 1
        if (candidateSuccess >= DISCIPLINE_RECOVERY_TARGET_DAYS) {
          heartDelta = 1
          nextBalance = Math.min(account.maxBalance, account.balance + 1)
          nextConsecutiveSuccess = 0
          nextAnchor = nextBalance >= account.maxBalance ? null : chronoNow
        } else {
          nextConsecutiveSuccess = candidateSuccess
        }
      } else {
        // Never accumulate unlimited recovery credits while Heart is already full
        nextConsecutiveSuccess = 0
        nextAnchor = null
      }
    } else {
      outcome = 'FAILED'
      nextConsecutiveSuccess = 0
      const candidateFailures = account.consecutiveFailedDays + 1
      if (candidateFailures >= 2) {
        heartDelta = account.balance > 0 ? -1 : 0
        nextBalance = Math.max(0, account.balance - 1)
        nextConsecutiveFailed = 0
        if (heartDelta < 0) {
          nextAnchor = chronoNow
        }
      } else {
        nextConsecutiveFailed = candidateFailures
      }
    }

    const evaluation = await tx.heartDailyEvaluation.create({
      data: {
        userId,
        businessDate,
        policyVersion: HEART_POLICY_VERSION,
        requiredCount,
        completedCount,
        outcome,
        consecutiveFailedAfter: nextConsecutiveFailed,
        heartDelta,
        heartBalanceAfter: nextBalance,
        evaluatedAt: now
      }
    })

    const nextLastEval = !account.lastEvaluatedDate || businessDate > account.lastEvaluatedDate
      ? businessDate
      : account.lastEvaluatedDate

    await tx.heartAccount.update({
      where: { userId },
      data: {
        balance: nextBalance,
        consecutiveFailedDays: nextConsecutiveFailed,
        consecutiveSuccessDays: nextConsecutiveSuccess,
        lastEvaluatedDate: nextLastEval,
        naturalRecoveryAnchorAt: nextAnchor
      }
    })

    if (heartDelta < 0) {
      await tx.heartLedger.create({
        data: {
          userId,
          evaluationId: evaluation.id,
          delta: heartDelta,
          balanceAfter: nextBalance,
          reason: 'CONSECUTIVE_FAILED_DAYS',
          businessDate,
          idempotencyKey: `heart_loss:${userId}:${businessDate}`,
          createdAt: chronoNow
        }
      })
      committedDeduction = {
        evaluationId: evaluation.id,
        businessDate,
        balanceAfter: nextBalance
      }
    } else if (heartDelta > 0) {
      await tx.heartLedger.create({
        data: {
          userId,
          evaluationId: evaluation.id,
          delta: heartDelta,
          balanceAfter: nextBalance,
          reason: 'DISCIPLINE_RECOVERY',
          businessDate,
          idempotencyKey: `heart_disc:${userId}:${businessDate}`,
          createdAt: chronoNow
        }
      })
      committedDisciplineRecovery = {
        evaluationId: evaluation.id,
        businessDate,
        balanceAfter: nextBalance
      }
    }

    return { alreadyEvaluated: false, evaluation }
  })

  for (const ev of naturalEvents) {
    eventBus.emit(EVENT_TYPES.HEART_RECOVERED_NATURAL, {
      userId,
      balanceAfter: ev.balanceAfter,
      occurredAt: ev.occurredAt.toISOString()
    })
  }

  if (committedDeduction) {
    try {
      await notificationsService.notifyUser(userId, {
        type: EVENT_TYPES.HEART_LOST,
        title: 'Bạn vừa mất 1 tim',
        body: 'Bạn đã mất 1 tim vì chưa hoàn thành các công việc trong hai ngày liên tiếp.',
        data: {
          evaluationId: committedDeduction.evaluationId,
          businessDate: committedDeduction.businessDate,
          balanceAfter: committedDeduction.balanceAfter
        }
      })
    } catch {
      // Never roll back a committed Heart ledger entry if notification fails
    }
  }

  if (committedDisciplineRecovery) {
    eventBus.emit(EVENT_TYPES.HEART_RECOVERED_DISCIPLINE, {
      userId,
      evaluationId: committedDisciplineRecovery.evaluationId,
      businessDate: committedDisciplineRecovery.businessDate,
      balanceAfter: committedDisciplineRecovery.balanceAfter
    })
  }

  return txResult
}

/**
 * Reconciles missed closed business days chronologically AND applies current elapsed 72h Natural Recovery.
 */
export const reconcileUserHearts = async (userId, { now = new Date() } = {}) => {
  const account = await ensureHeartAccount(userId, prisma, now)
  const today = formatOccurrenceDateKey(now, HABIT_TIMEZONE)
  const yesterday = shiftDay(today, -1)
  const firstEligibleDate = getFirstEligibleDate(account.activatedAt)

  let startDate = firstEligibleDate
  if (account.lastEvaluatedDate) {
    const nextAfterLast = shiftDay(account.lastEvaluatedDate, 1)
    if (nextAfterLast > startDate) startDate = nextAfterLast
  }

  const batchEnd = shiftDay(startDate, MAX_RECONCILE_DAYS - 1)
  const effectiveEnd = batchEnd < yesterday ? batchEnd : yesterday

  const evaluated = []
  let cursor = startDate
  while (cursor <= effectiveEnd) {
    const res = await evaluateBusinessDayForUser(userId, cursor, { now })
    evaluated.push({ businessDate: cursor, ...res })
    cursor = shiftDay(cursor, 1)
  }

  const naturalResult = await applyNaturalRecoveryForUser(userId, { now })

  return {
    userId,
    evaluatedCount: evaluated.length,
    naturalRecoveredCount: naturalResult.recoveredCount,
    hasMorePendingDays: effectiveEnd < yesterday,
    evaluated
  }
}

/**
 * Atomic Coin Heart Recovery (INT-01H.1):
 * - 100 Coin -> +1 Heart, max 1 successful purchase per Asia/Ho_Chi_Minh business day.
 * - Acquires canonical lock order: `user_economy` FIRST, `user_heart` SECOND.
 * - Runs chronological Natural Recovery BEFORE checking Coin purchase eligibility so the user
 *   is NEVER charged if automatic recovery already filled Heart to maxBalance!
 */
export const recoverHeartWithCoin = async (userId, { now = new Date(), idempotencyKey = null } = {}) => {
  const todayKey = formatOccurrenceDateKey(now, HABIT_TIMEZONE)
  const normalizedKey =
    typeof idempotencyKey === 'string' && idempotencyKey.trim().length > 0
      ? `heart_coin:${userId}:${idempotencyKey.trim().slice(0, 100)}`
      : `heart_coin:${userId}:${todayKey}:${randomUUID()}`

  let naturalEvents = []

  const txResult = await prisma.$transaction(async (tx) => {
    // STRICT CANONICAL LOCK ORDER: user_economy -> user_heart
    await acquireUserEconomyLock(tx, userId)
    await acquireUserHeartLock(tx, userId)

    // 1. Apply any elapsed 72h natural recovery chronologically first
    const natRes = await applyNaturalRecoveryTx(tx, userId, now)
    naturalEvents = natRes.recoveredEvents
    const account = natRes.account

    // 2. Idempotency replay check
    if (idempotencyKey && idempotencyKey.trim().length > 0) {
      const existingCoinTx = await tx.coinTransaction.findUnique({ where: { idempotencyKey: normalizedKey } })
      if (existingCoinTx) {
        if (existingCoinTx.userId !== userId) {
          throw new ApiError(409, 'Idempotency key conflict', 'IDEMPOTENCY_CONFLICT')
        }
        const currentGam = await tx.userGamification.findUnique({ where: { userId } })
        return {
          balanceAfter: account.balance,
          maxBalance: account.maxBalance,
          newCoinBalance: currentGam ? Number(currentGam.coinBalance) : 0,
          coinTransactionId: existingCoinTx.id,
          idempotentReplay: true
        }
      }
    }

    // 3. Reject if Heart is already at maximum (NEVER charge Coin!)
    if (account.balance >= account.maxBalance) {
      throw new ApiError(400, 'Trái tim của bạn đã đầy, không cần hồi phục bằng Xu.', 'HEART_ALREADY_FULL')
    }

    // 4. Reject if already purchased once today (Asia/Ho_Chi_Minh)
    if (account.lastCoinRecoveryDate === todayKey) {
      throw new ApiError(409, 'Bạn chỉ có thể mua tối đa 1 Trái tim bằng Xu mỗi ngày.', 'HEART_COIN_DAILY_LIMIT')
    }

    // 5. Check authoritative Coin balance inside lock
    let gamification = await tx.userGamification.findUnique({ where: { userId } })
    if (!gamification) {
      gamification = await tx.userGamification.create({
        data: { userId, totalXp: BigInt(0), level: 1, coinBalance: BigInt(0) }
      })
    }
    const cost = BigInt(HEART_COIN_RECOVERY_COST)
    if (gamification.coinBalance < cost) {
      throw new ApiError(400, `Cần ít nhất ${HEART_COIN_RECOVERY_COST} Xu để hồi phục 1 Trái tim.`, 'INSUFFICIENT_COINS')
    }

    // 6. Conditional atomic Coin debit
    const debit = await tx.userGamification.updateMany({
      where: { userId, coinBalance: { gte: cost } },
      data: { coinBalance: { decrement: cost } }
    })
    if (debit.count !== 1) {
      throw new ApiError(400, `Cần ít nhất ${HEART_COIN_RECOVERY_COST} Xu để hồi phục 1 Trái tim.`, 'INSUFFICIENT_COINS')
    }
    const updatedGam = await tx.userGamification.findUnique({ where: { userId } })

    // 7. Create CoinTransaction
    const coinTx = await tx.coinTransaction.create({
      data: {
        userId,
        amount: -cost,
        transactionType: 'SPENT',
        sourceType: 'HEART_RECOVERY_COIN',
        sourceId: null,
        idempotencyKey: normalizedKey,
        description: `Hồi phục +1 Trái tim bằng ${HEART_COIN_RECOVERY_COST} Xu`
      }
    })

    // 8. Credit +1 Heart (clamped to maxBalance) & update natural recovery anchor
    const nextBalance = Math.min(account.maxBalance, account.balance + 1)
    const nextAnchor = nextBalance >= account.maxBalance ? null : now
    const nextConsecutiveSuccess = nextBalance >= account.maxBalance ? 0 : account.consecutiveSuccessDays

    await tx.heartAccount.update({
      where: { userId },
      data: {
        balance: nextBalance,
        lastCoinRecoveryDate: todayKey,
        naturalRecoveryAnchorAt: nextAnchor,
        consecutiveSuccessDays: nextConsecutiveSuccess
      }
    })

    const ledger = await tx.heartLedger.create({
      data: {
        userId,
        delta: 1,
        balanceAfter: nextBalance,
        reason: 'COIN_RECOVERY',
        businessDate: todayKey,
        idempotencyKey: normalizedKey,
        createdAt: now
      }
    })

    if (isOutboxV2Enabled()) {
      await outboxRepository.enqueueOutboxEvent(tx, {
        eventType: EVENT_TYPES.HEART_RECOVERED_COIN,
        actorId: userId,
        audienceUserIds: [userId],
        resourceType: 'HEART_LEDGER',
        resourceId: ledger.id,
        idempotencyKey: `heart_coin:${userId}:${ledger.id}`,
        payload: { balanceAfter: nextBalance, maxBalance: account.maxBalance, coinTransactionId: coinTx.id }
      })
    }

    return {
      balanceAfter: nextBalance,
      maxBalance: account.maxBalance,
      newCoinBalance: Number(updatedGam.coinBalance),
      coinTransactionId: coinTx.id,
      heartLedgerId: ledger.id,
      idempotentReplay: false
    }
  })

  for (const ev of naturalEvents) {
    eventBus.emit(EVENT_TYPES.HEART_RECOVERED_NATURAL, {
      userId,
      balanceAfter: ev.balanceAfter,
      occurredAt: ev.occurredAt.toISOString()
    })
  }

  if (!txResult.idempotentReplay) {
    eventBus.emit(EVENT_TYPES.HEART_RECOVERED_COIN, {
      userId,
      balanceAfter: txResult.balanceAfter,
      newCoinBalance: txResult.newCoinBalance,
      coinTransactionId: txResult.coinTransactionId
    })
  }

  return txResult
}

/**
 * Authoritative Heart Recovery Status for UI (reconciles natural recovery first).
 */
export const getHeartRecoveryStatus = async (userId, { now = new Date() } = {}) => {
  await reconcileUserHearts(userId, { now })

  const [account, gamification, recentRecoveries] = await Promise.all([
    ensureHeartAccount(userId, prisma, now),
    prisma.userGamification.findUnique({ where: { userId } }),
    prisma.heartLedger.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 15
    })
  ])

  const todayKey = formatOccurrenceDateKey(now, HABIT_TIMEZONE)
  const coinBalance = gamification ? Number(gamification.coinBalance) : 0
  const isFull = account.balance >= account.maxBalance
  const purchasedToday = account.lastCoinRecoveryDate === todayKey

  let coinReason = null
  if (isFull) coinReason = 'HEART_ALREADY_FULL'
  else if (purchasedToday) coinReason = 'HEART_COIN_DAILY_LIMIT'
  else if (coinBalance < HEART_COIN_RECOVERY_COST) coinReason = 'INSUFFICIENT_COINS'

  const anchorAt = !isFull && account.naturalRecoveryAnchorAt ? account.naturalRecoveryAnchorAt : null
  const nextRecoveryAt = anchorAt ? new Date(anchorAt.getTime() + NATURAL_RECOVERY_INTERVAL_MS) : null
  const remainingMs = nextRecoveryAt ? Math.max(0, nextRecoveryAt.getTime() - now.getTime()) : null

  return {
    balance: account.balance,
    maxBalance: account.maxBalance,
    isFull,
    consecutiveFailedDays: account.consecutiveFailedDays,
    disciplineRecovery: {
      currentDays: isFull ? 0 : account.consecutiveSuccessDays,
      targetDays: DISCIPLINE_RECOVERY_TARGET_DAYS,
      emptyDayPolicy: 'PAUSE'
    },
    naturalRecovery: {
      active: Boolean(nextRecoveryAt),
      intervalHours: NATURAL_RECOVERY_HOURS,
      anchorAt: anchorAt ? anchorAt.toISOString() : null,
      nextRecoveryAt: nextRecoveryAt ? nextRecoveryAt.toISOString() : null,
      remainingMs
    },
    coinRecovery: {
      priceCoin: HEART_COIN_RECOVERY_COST,
      maxPerDay: 1,
      businessDate: todayKey,
      purchasedToday,
      currentCoinBalance: coinBalance,
      eligible: coinReason === null,
      reasonIfIneligible: coinReason
    },
    recentLedgers: recentRecoveries,
    serverTime: now.toISOString()
  }
}

export const runDailyHeartEvaluationJob = async ({ now = new Date() } = {}) => {
  const accounts = await prisma.heartAccount.findMany({
    select: { userId: true }
  })
  let processedUsers = 0
  let evaluatedDays = 0
  let deductions = 0
  let recoveries = 0

  for (const { userId } of accounts) {
    const result = await reconcileUserHearts(userId, { now })
    processedUsers += 1
    recoveries += result.naturalRecoveredCount || 0
    for (const item of result.evaluated) {
      if (!item.skipped && !item.alreadyEvaluated) {
        evaluatedDays += 1
        if (item.evaluation?.heartDelta < 0) deductions += 1
        if (item.evaluation?.heartDelta > 0) recoveries += 1
      }
    }
  }

  return { processedUsers, evaluatedDays, deductions, recoveries }
}

export const heartService = {
  resolveHeartNow,
  getHeartConfig,
  ensureHeartAccount,
  getHeartSummary,
  getHeartLedger,
  getHeartRecoveryStatus,
  evaluateBusinessDayForUser,
  applyNaturalRecoveryForUser,
  reconcileUserHearts,
  recoverHeartWithCoin,
  runDailyHeartEvaluationJob
}
