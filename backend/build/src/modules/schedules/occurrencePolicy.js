import ApiError from "../../common/errors/ApiError.js";
export const HABIT_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const formatOccurrenceDateKey = (date, timezone = 'UTC') => {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
};
const midnight = date => new Date(`${date}T00:00:00Z`);
const dayOffset = (date, start) => (midnight(date) - midnight(start)) / 86_400_000;
export const isScheduledOn = (schedule, date) => {
  const tz = schedule.timezone || 'UTC';
  const start = formatOccurrenceDateKey(schedule.startAt, tz);
  const end = schedule.endAt && formatOccurrenceDateKey(schedule.endAt, tz);
  if (date < start || end && date > end) return false;
  if (schedule.scheduleType === 'ONE_TIME') return date === start;
  const rule = schedule.recurrenceRule || {};
  const interval = Math.max(1, Number(rule.interval) || 1);
  const offset = dayOffset(date, start);
  const startDate = midnight(start);
  const targetDate = midnight(date);
  if (rule.frequency === 'WEEKLY') {
    const mondayOffset = (startDate.getUTCDay() + 6) % 7;
    const weekdays = rule.daysOfWeek?.length ? rule.daysOfWeek : [startDate.getUTCDay()];
    return Math.floor((offset + mondayOffset) / 7) % interval === 0 && weekdays.includes(targetDate.getUTCDay());
  }
  if (rule.frequency === 'MONTHLY') {
    const months = (targetDate.getUTCFullYear() - startDate.getUTCFullYear()) * 12 + targetDate.getUTCMonth() - startDate.getUTCMonth();
    return months % interval === 0 && targetDate.getUTCDate() === startDate.getUTCDate();
  }
  return offset % interval === 0;
};
export const validateScheduleOccurrenceEligibility = (schedule, date) => {
  if (!schedule.isActive) {
    throw new ApiError(400, 'Schedule is inactive', 'SCHEDULE_INACTIVE');
  }
  if (!isScheduledOn(schedule, formatOccurrenceDateKey(date, schedule.timezone || 'UTC'))) {
    throw new ApiError(400, 'Occurrence date is outside this schedule', 'INVALID_OCCURRENCE_DATE');
  }
};
export const assertCurrentOccurrence = (schedule, execution, now = new Date()) => {
  const date = execution.scheduledAt || execution.startedAt || now;
  if (formatOccurrenceDateKey(date, HABIT_TIMEZONE) !== formatOccurrenceDateKey(now, HABIT_TIMEZONE)) {
    throw new ApiError(400, 'A Habit can only be checked in on its current business day', 'INVALID_OCCURRENCE_DATE');
  }
  validateScheduleOccurrenceEligibility(schedule, date);
};