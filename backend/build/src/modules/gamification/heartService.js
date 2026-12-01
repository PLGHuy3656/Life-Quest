import prisma from "../../config/database.js";
import { EVENT_TYPES } from "../../common/events/eventTypes.js";
import { notificationsService } from "../notifications/notificationsService.js";
import { formatOccurrenceDateKey, HABIT_TIMEZONE, isScheduledOn } from "../schedules/occurrencePolicy.js";
export const HEART_POLICY_VERSION = 'HEART_V1';
export const MAX_RECONCILE_DAYS = 14;
export const getHeartConfig = () => {
  const defaultBalance = Number(process.env.HEART_DEFAULT_BALANCE);
  const maxBalance = Number(process.env.HEART_MAX_BALANCE);
  const safeMax = Number.isInteger(maxBalance) && maxBalance >= 1 && maxBalance <= 20 ? maxBalance : 3;
  const safeDefault = Number.isInteger(defaultBalance) && defaultBalance >= 0 && defaultBalance <= safeMax ? defaultBalance : safeMax;
  return {
    defaultBalance: safeDefault,
    maxBalance: safeMax,
    policyVersion: HEART_POLICY_VERSION
  };
};
const shiftDay = (day, offset) => new Date(Date.parse(`${day}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
export const ensureHeartAccount = async (userId, db = prisma, now = new Date()) => {
  const existing = await db.heartAccount.findUnique({
    where: {
      userId
    }
  });
  if (existing) return existing;
  const {
    defaultBalance,
    maxBalance,
    policyVersion
  } = getHeartConfig();
  try {
    return await db.heartAccount.create({
      data: {
        userId,
        balance: defaultBalance,
        maxBalance,
        consecutiveFailedDays: 0,
        lastEvaluatedDate: null,
        activatedAt: now,
        policyVersion
      }
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      return await db.heartAccount.findUnique({
        where: {
          userId
        }
      });
    }
    throw error;
  }
};
export const getFirstEligibleDate = activatedAt => shiftDay(formatOccurrenceDateKey(activatedAt, HABIT_TIMEZONE), 1);
export const getHeartSummary = async (userId, now = new Date()) => {
  const account = await ensureHeartAccount(userId, prisma, now);
  return {
    balance: account.balance,
    maxBalance: account.maxBalance,
    consecutiveFailedDays: account.consecutiveFailedDays,
    lastEvaluatedDate: account.lastEvaluatedDate,
    activatedAt: account.activatedAt,
    firstEligibleDate: getFirstEligibleDate(account.activatedAt),
    policyVersion: account.policyVersion
  };
};
export const getHeartLedger = async (userId, query = {}) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;
  const [account, ledgers, totalLedgers, recentEvaluations] = await Promise.all([ensureHeartAccount(userId), prisma.heartLedger.findMany({
    where: {
      userId
    },
    orderBy: {
      createdAt: 'desc'
    },
    skip,
    take: limit
  }), prisma.heartLedger.count({
    where: {
      userId
    }
  }), prisma.heartDailyEvaluation.findMany({
    where: {
      userId
    },
    orderBy: {
      businessDate: 'desc'
    },
    take: 14
  })]);
  return {
    summary: {
      balance: account.balance,
      maxBalance: account.maxBalance,
      consecutiveFailedDays: account.consecutiveFailedDays,
      lastEvaluatedDate: account.lastEvaluatedDate,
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
  };
};

/**
 * Evaluates a single closed business date (`YYYY-MM-DD`, Asia/Ho_Chi_Minh) for one user.
 * - Strict idempotency via pg_advisory_xact_lock + UNIQUE(userId, businessDate) + UNIQUE(evaluationId).
 * - Never evaluates today, future dates, or dates prior to account activation.
 * - Never deducts below 0, never touches XP/Coin/Level.
 */
export const evaluateBusinessDayForUser = async (userId, businessDate, {
  now = new Date()
} = {}) => {
  const today = formatOccurrenceDateKey(now, HABIT_TIMEZONE);
  if (businessDate >= today) {
    return {
      skipped: true,
      reason: 'DAY_NOT_CLOSED',
      businessDate
    };
  }
  let committedDeduction = null;
  const txResult = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`heart_eval:${userId}`}))`;
    const account = await ensureHeartAccount(userId, tx, now);
    // First eligible day is the first COMPLETE business day after activation (no penalty for partial activation day)
    const firstEligibleDate = getFirstEligibleDate(account.activatedAt);
    if (businessDate < firstEligibleDate) {
      return {
        skipped: true,
        reason: 'BEFORE_ACTIVATION',
        businessDate
      };
    }
    const existingEval = await tx.heartDailyEvaluation.findUnique({
      where: {
        userId_businessDate: {
          userId,
          businessDate
        }
      }
    });
    if (existingEval) {
      return {
        alreadyEvaluated: true,
        evaluation: existingEval
      };
    }
    const dayEndUtc = new Date(`${shiftDay(businessDate, 1)}T00:00:00+07:00`);

    // Active non-deleted leaf Quests (Tasks & Habits) existing on or before the evaluated day
    const quests = await tx.quest.findMany({
      where: {
        userId,
        deletedAt: null,
        status: 'ACTIVE',
        createdAt: {
          lt: dayEndUtc
        }
      },
      include: {
        schedules: {
          where: {
            isActive: true
          }
        },
        executions: {
          where: {
            status: 'COMPLETED'
          },
          select: {
            id: true,
            scheduledAt: true,
            startedAt: true,
            completedAt: true
          }
        }
      }
    });
    let requiredCount = 0;
    let completedCount = 0;
    for (const quest of quests) {
      const hasActiveSchedules = quest.schedules.length > 0;
      let isRequiredOnDate = false;
      let isRecurring = false;
      if (hasActiveSchedules) {
        isRecurring = quest.schedules.some(s => s.scheduleType === 'RECURRING');
        isRequiredOnDate = quest.schedules.some(s => isScheduledOn(s, businessDate));
      } else if (quest.dueAt) {
        isRequiredOnDate = formatOccurrenceDateKey(quest.dueAt, HABIT_TIMEZONE) === businessDate;
      }
      if (!isRequiredOnDate) continue;
      requiredCount += 1;
      const completedOnDate = quest.executions.some(ex => {
        const ref = ex.scheduledAt || ex.startedAt || ex.completedAt;
        if (!ref) return false;
        const exDate = formatOccurrenceDateKey(ref, HABIT_TIMEZONE);
        return isRecurring ? exDate === businessDate : exDate <= businessDate;
      }) || !isRecurring && quest.completedAt && formatOccurrenceDateKey(quest.completedAt, HABIT_TIMEZONE) <= businessDate;
      if (completedOnDate) {
        completedCount += 1;
      }
    }
    let outcome = 'EMPTY_DAY';
    let nextConsecutive = 0;
    let heartDelta = 0;
    let nextBalance = account.balance;
    if (requiredCount === 0) {
      outcome = 'EMPTY_DAY';
      nextConsecutive = 0;
    } else if (completedCount >= requiredCount) {
      outcome = 'SUCCESS';
      nextConsecutive = 0;
    } else {
      outcome = 'FAILED';
      const candidateFailures = account.consecutiveFailedDays + 1;
      if (candidateFailures >= 2) {
        heartDelta = account.balance > 0 ? -1 : 0;
        nextBalance = Math.max(0, account.balance - 1);
        nextConsecutive = 0;
      } else {
        nextConsecutive = candidateFailures;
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
        consecutiveFailedAfter: nextConsecutive,
        heartDelta,
        heartBalanceAfter: nextBalance,
        evaluatedAt: now
      }
    });
    const nextLastEval = !account.lastEvaluatedDate || businessDate > account.lastEvaluatedDate ? businessDate : account.lastEvaluatedDate;
    await tx.heartAccount.update({
      where: {
        userId
      },
      data: {
        balance: nextBalance,
        consecutiveFailedDays: nextConsecutive,
        lastEvaluatedDate: nextLastEval
      }
    });
    if (heartDelta < 0) {
      await tx.heartLedger.create({
        data: {
          userId,
          evaluationId: evaluation.id,
          delta: heartDelta,
          balanceAfter: nextBalance,
          reason: 'CONSECUTIVE_FAILED_DAYS',
          businessDate,
          createdAt: now
        }
      });
      committedDeduction = {
        evaluationId: evaluation.id,
        businessDate,
        balanceAfter: nextBalance
      };
    }
    return {
      alreadyEvaluated: false,
      evaluation
    };
  });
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
      });
    } catch {
      // Never roll back a committed Heart ledger entry if notification delivery fails
    }
  }
  return txResult;
};

/**
 * Reconciles missed closed business days in chronological batches (up to MAX_RECONCILE_DAYS per run)
 * starting from the first complete business day after activation, never silently skipping older dates.
 */
export const reconcileUserHearts = async (userId, {
  now = new Date()
} = {}) => {
  const account = await ensureHeartAccount(userId, prisma, now);
  const today = formatOccurrenceDateKey(now, HABIT_TIMEZONE);
  const yesterday = shiftDay(today, -1);
  const firstEligibleDate = getFirstEligibleDate(account.activatedAt);
  let startDate = firstEligibleDate;
  if (account.lastEvaluatedDate) {
    const nextAfterLast = shiftDay(account.lastEvaluatedDate, 1);
    if (nextAfterLast > startDate) startDate = nextAfterLast;
  }
  const batchEnd = shiftDay(startDate, MAX_RECONCILE_DAYS - 1);
  const effectiveEnd = batchEnd < yesterday ? batchEnd : yesterday;
  const evaluated = [];
  let cursor = startDate;
  while (cursor <= effectiveEnd) {
    const res = await evaluateBusinessDayForUser(userId, cursor, {
      now
    });
    evaluated.push({
      businessDate: cursor,
      ...res
    });
    cursor = shiftDay(cursor, 1);
  }
  return {
    userId,
    evaluatedCount: evaluated.length,
    hasMorePendingDays: effectiveEnd < yesterday,
    evaluated
  };
};
export const runDailyHeartEvaluationJob = async ({
  now = new Date()
} = {}) => {
  const accounts = await prisma.heartAccount.findMany({
    select: {
      userId: true
    }
  });
  let processedUsers = 0;
  let evaluatedDays = 0;
  let deductions = 0;
  for (const {
    userId
  } of accounts) {
    const result = await reconcileUserHearts(userId, {
      now
    });
    processedUsers += 1;
    for (const item of result.evaluated) {
      if (!item.skipped && !item.alreadyEvaluated) {
        evaluatedDays += 1;
        if (item.evaluation?.heartDelta < 0) deductions += 1;
      }
    }
  }
  return {
    processedUsers,
    evaluatedDays,
    deductions
  };
};
export const heartService = {
  getHeartConfig,
  ensureHeartAccount,
  getHeartSummary,
  getHeartLedger,
  evaluateBusinessDayForUser,
  reconcileUserHearts,
  runDailyHeartEvaluationJob
};