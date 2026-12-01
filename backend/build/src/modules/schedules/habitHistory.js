import prisma from "../../config/database.js";
import ApiError from "../../common/errors/ApiError.js";
import { avatarPath, UUID_PATTERN } from "../media/mediaStorageAdapter.js";
import { proofsRepository } from "../proofs/proofsRepository.js";
import { formatOccurrenceDateKey, HABIT_TIMEZONE, isScheduledOn } from "./occurrencePolicy.js";
const shiftDay = (day, offset) => new Date(Date.parse(`${day}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);

/**
 * Pure deterministic per-Habit streak calculator (unit = consecutive eligible scheduled occurrences).
 * - Completing an eligible scheduled occurrence advances the streak.
 * - A missed eligible scheduled occurrence before `today` breaks the streak.
 * - Unscheduled days do NOT break scheduled continuity.
 * - Future dates do NOT break the streak.
 * - Today's unfinished occurrence does NOT break the streak before the day closes.
 */
export const computeHabitStreaks = (schedule, completedDateSet, today) => {
  if (!completedDateSet || completedDateSet.size === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0
    };
  }
  const scheduleStart = formatOccurrenceDateKey(schedule.startAt, schedule.timezone || HABIT_TIMEZONE);
  let earliest = scheduleStart;
  for (const date of completedDateSet) {
    if (date < earliest) earliest = date;
  }
  if (earliest > today) {
    return {
      currentStreak: 0,
      longestStreak: 0
    };
  }

  // Bound iteration safely to 5 years (1826 days) to avoid unbounded loops on far-past dates
  const minBound = shiftDay(today, -1826);
  let cursor = earliest < minBound ? minBound : earliest;
  let running = 0;
  let longest = 0;
  while (cursor <= today) {
    const isCompleted = completedDateSet.has(cursor);
    const isScheduled = isScheduledOn(schedule, cursor);
    if (isCompleted) {
      running += 1;
      if (running > longest) longest = running;
    } else if (isScheduled && cursor < today) {
      running = 0;
    }
    cursor = shiftDay(cursor, 1);
  }
  return {
    currentStreak: running,
    longestStreak: longest
  };
};
export const getHabitHistory = async (userId, scheduleId, now = new Date()) => {
  if (!UUID_PATTERN.test(scheduleId)) throw new ApiError(404, 'Habit not found', 'HABIT_NOT_FOUND');
  const schedule = await prisma.questSchedule.findFirst({
    where: {
      id: scheduleId,
      scheduleType: 'RECURRING',
      quest: {
        userId,
        deletedAt: null
      }
    },
    include: {
      quest: {
        select: {
          id: true,
          title: true,
          xpReward: true,
          coinReward: true
        }
      }
    }
  });
  if (!schedule) throw new ApiError(404, 'Habit not found', 'HABIT_NOT_FOUND');
  const today = formatOccurrenceDateKey(now, HABIT_TIMEZONE);
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const monday = shiftDay(today, -weekday);
  const sunday = shiftDay(monday, 6);
  const first = shiftDay(monday, -21);
  const end = shiftDay(monday, 7);
  const recurringCount = await prisma.questSchedule.count({
    where: {
      questId: schedule.questId,
      scheduleType: 'RECURRING'
    }
  });

  // Fetch all executions for this Habit to compute authoritative current/longest streaks & 28-day grid
  const allExecutions = await prisma.questExecution.findMany({
    where: {
      questId: schedule.questId,
      userId,
      OR: [{
        scheduleId
      }, ...(recurringCount === 1 ? [{
        scheduleId: null
      }] : [])]
    },
    orderBy: [{
      completedAt: 'desc'
    }, {
      createdAt: 'desc'
    }]
  });
  const completedDateSet = new Set();
  const byDay = new Map();
  for (const execution of allExecutions) {
    const refDate = execution.scheduledAt || execution.startedAt || execution.completedAt;
    if (!refDate) continue;
    const date = formatOccurrenceDateKey(refDate, HABIT_TIMEZONE);
    if (execution.status === 'COMPLETED') {
      completedDateSet.add(date);
    }
    if (date >= first && date < end) {
      const existing = byDay.get(date);
      if (!existing || execution.status === 'COMPLETED' && existing.status !== 'COMPLETED') {
        byDay.set(date, execution);
      }
    }
  }
  const completedIdsInWindow = Array.from(byDay.values()).filter(ex => ex.status === 'COMPLETED').map(ex => ex.id);
  const [xpLedgers, coinLedgers] = completedIdsInWindow.length > 0 ? await Promise.all([prisma.xpTransaction.findMany({
    where: {
      userId,
      sourceId: {
        in: completedIdsInWindow
      }
    },
    select: {
      sourceId: true,
      amount: true
    }
  }), prisma.coinTransaction.findMany({
    where: {
      userId,
      sourceId: {
        in: completedIdsInWindow
      },
      transactionType: 'EARNED'
    },
    select: {
      sourceId: true,
      amount: true
    }
  })]) : [[], []];
  const xpByExec = new Map(xpLedgers.map(row => [row.sourceId, Number(row.amount)]));
  const coinByExec = new Map(coinLedgers.map(row => [row.sourceId, Number(row.amount)]));
  const days = await Promise.all(Array.from({
    length: 28
  }, async (_, index) => {
    const date = shiftDay(first, index);
    const execution = byDay.get(date);
    const completed = execution?.status === 'COMPLETED';
    const planned = isScheduledOn(schedule, date) && (date < today || schedule.isActive);
    const status = completed ? 'COMPLETED' : !planned ? 'UNSCHEDULED' : date > today ? 'FUTURE' : date === today ? 'INCOMPLETE' : 'MISSED';
    const proof = completed && (await proofsRepository.findValidPhoto(execution.id, userId));
    return {
      date,
      status,
      occurrenceId: planned || completed ? `${schedule.id}:${date}` : null,
      executionId: execution?.id ?? null,
      completedAt: completed ? execution.completedAt : null,
      proofUrl: proof ? avatarPath(proof.mediaId) : null,
      xpEarned: completed ? xpByExec.get(execution.id) ?? null : null,
      coinEarned: completed ? coinByExec.get(execution.id) ?? null : null
    };
  }));
  const week = days.slice(-7);
  const weekCompleted = week.filter(day => day.status === 'COMPLETED').length;
  const weekScheduled = week.filter(day => day.status !== 'UNSCHEDULED').length;
  const weekRemaining = week.filter(day => day.status === 'INCOMPLETE' || day.status === 'FUTURE').length;
  const weekCompletionRate = weekScheduled > 0 ? Math.round(weekCompleted / weekScheduled * 100) : 0;
  const {
    currentStreak,
    longestStreak
  } = computeHabitStreaks(schedule, completedDateSet, today);
  return {
    scheduleId,
    questId: schedule.questId,
    today,
    timezone: HABIT_TIMEZONE,
    streakUnit: 'OCCURRENCES',
    currentStreak,
    longestStreak,
    weekStart: monday,
    weekEnd: sunday,
    weekCompleted,
    weekScheduled,
    weekRemaining,
    weekCompletionRate,
    days
  };
};