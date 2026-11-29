import { create } from 'zustand'
import { DEMO_BUSINESS_TIMEZONE } from '@/features/challenges/challengeTypes'
import { DEMO_TODAY_KEY } from '@/stores/challengesStore'

/**
 * FE-18I — Personal Streak (Duolingo-inspired daily discipline).
 * Strictly SEPARATE from Social Streak and strictly DEMO-scoped
 * (never mutates real Backend account streaks in /api/v1/today).
 */

export type PersonalStreakDayStatus =
  | 'PENDING'
  | 'MAINTAINED'
  | 'AT_RISK'
  | 'LOST'
  | 'NEUTRAL'
  | 'UPCOMING'

export interface PersonalScheduledTask {
  id: string
  title: string
  dueDayKey: string // YYYY-MM-DD in Asia/Ho_Chi_Minh
  dueAtIso: string
  completedAtIso: string | null
}

export interface PersonalScheduledHabit {
  id: string
  title: string
  scheduledDayKey: string
  dueAtIso: string
  checkedInAtIso: string | null
}

export interface PersonalStreakDayRecord {
  dayKey: string
  label: string
  status: PersonalStreakDayStatus
  tasksDue: number
  tasksCompletedOnTime: number
  habitsDue: number
  habitsCheckedInOnTime: number
}

export interface PersonalStreakEvaluationResult {
  dayKey: string
  status: PersonalStreakDayStatus
  tasksDue: number
  tasksCompletedOnTime: number
  habitsDue: number
  habitsCheckedInOnTime: number
  streakIncremented: boolean
  reason: string
}

const INITIAL_SEVEN_DAY_HISTORY: readonly PersonalStreakDayRecord[] = [
  {
    dayKey: '2026-11-22',
    label: 'CN',
    status: 'MAINTAINED',
    tasksDue: 2,
    tasksCompletedOnTime: 2,
    habitsDue: 2,
    habitsCheckedInOnTime: 2,
  },
  {
    dayKey: '2026-11-23',
    label: 'T2',
    status: 'MAINTAINED',
    tasksDue: 3,
    tasksCompletedOnTime: 3,
    habitsDue: 2,
    habitsCheckedInOnTime: 2,
  },
  {
    dayKey: '2026-11-24',
    label: 'T3',
    status: 'MAINTAINED',
    tasksDue: 2,
    tasksCompletedOnTime: 2,
    habitsDue: 2,
    habitsCheckedInOnTime: 2,
  },
  {
    dayKey: '2026-11-25',
    label: 'T4',
    status: 'NEUTRAL',
    tasksDue: 0,
    tasksCompletedOnTime: 0,
    habitsDue: 0,
    habitsCheckedInOnTime: 0,
  },
  {
    dayKey: '2026-11-26',
    label: 'T5',
    status: 'MAINTAINED',
    tasksDue: 2,
    tasksCompletedOnTime: 2,
    habitsDue: 1,
    habitsCheckedInOnTime: 1,
  },
  {
    dayKey: '2026-11-27',
    label: 'T6',
    status: 'MAINTAINED',
    tasksDue: 2,
    tasksCompletedOnTime: 2,
    habitsDue: 2,
    habitsCheckedInOnTime: 2,
  },
  {
    dayKey: DEMO_TODAY_KEY,
    label: 'T7',
    status: 'AT_RISK',
    tasksDue: 2,
    tasksCompletedOnTime: 1,
    habitsDue: 2,
    habitsCheckedInOnTime: 1,
  },
]

const INITIAL_DEMO_TASKS: readonly PersonalScheduledTask[] = [
  {
    id: 'ps-task-1',
    title: 'Hoàn thiện báo cáo tuần',
    dueDayKey: DEMO_TODAY_KEY,
    dueAtIso: '2026-11-28T23:59:00+07:00',
    completedAtIso: '2026-11-28T10:15:00+07:00',
  },
  {
    id: 'ps-task-2',
    title: 'Ôn tập 20 câu Reading IELTS',
    dueDayKey: DEMO_TODAY_KEY,
    dueAtIso: '2026-11-28T23:59:00+07:00',
    completedAtIso: null,
  },
  {
    id: 'ps-task-future',
    title: 'Chuẩn bị slide thứ Hai (Tương lai)',
    dueDayKey: '2026-11-30',
    dueAtIso: '2026-11-30T23:59:00+07:00',
    completedAtIso: null,
  },
]

const INITIAL_DEMO_HABITS: readonly PersonalScheduledHabit[] = [
  {
    id: 'ps-hab-1',
    title: 'Uống đủ 2L nước',
    scheduledDayKey: DEMO_TODAY_KEY,
    dueAtIso: '2026-11-28T23:59:00+07:00',
    checkedInAtIso: '2026-11-28T14:00:00+07:00',
  },
  {
    id: 'ps-hab-2',
    title: 'Đọc sách 20 phút buổi tối',
    scheduledDayKey: DEMO_TODAY_KEY,
    dueAtIso: '2026-11-28T23:59:00+07:00',
    checkedInAtIso: null,
  },
]

export interface PersonalStreakState {
  currentStreak: number
  bestStreak: number
  state: PersonalStreakDayStatus
  /** FE-18K canonical aliases kept strictly in sync with currentStreak/bestStreak/evaluatedDayKeys/state */
  currentStreakDays: number
  bestStreakDays: number
  qualifiedDayKeys: string[]
  dailyState: PersonalStreakDayStatus
  /** Closed/past business days locked against retroactive schedule/completion manipulation */
  lockedDayKeys: string[]
  timezone: typeof DEMO_BUSINESS_TIMEZONE
  evaluatedDayKeys: string[]
  sevenDayHistory: PersonalStreakDayRecord[]
  scheduledTasks: PersonalScheduledTask[]
  scheduledHabits: PersonalScheduledHabit[]
  dataOrigin: 'DEMO'

  /**
   * Evaluates a specific business day against the strict Duolingo-style rules:
   * - All Tasks due that day completed on time (completedAt <= dueAt)
   * - All Habits scheduled that day checked in on time (checkedInAt <= dueAt)
   * - Future tasks (dueDayKey > dayKey) never qualify prematurely
   * - Late completions (completedAt > dueAt) never retroactively qualify
   * - No scheduled Tasks or Habits -> NEUTRAL day (no automatic award, no loss)
   * - Idempotent: at most +1 streak day per businessDayKey
   */
  evaluateDay: (dayKey?: string, options?: { isEndOfDayCutoff?: boolean }) => PersonalStreakEvaluationResult
  completeDemoTask: (taskId: string, completedAtIso?: string) => PersonalStreakEvaluationResult | null
  checkInDemoHabit: (habitId: string, checkedInAtIso?: string) => PersonalStreakEvaluationResult | null
  setScheduleForDay: (
    dayKey: string,
    tasks: PersonalScheduledTask[],
    habits: PersonalScheduledHabit[]
  ) => void
  resetDemoState: () => void
}

function isCompletedOnTime(completedAtIso: string | null, dueAtIso: string): boolean {
  if (!completedAtIso) return false
  return new Date(completedAtIso).getTime() <= new Date(dueAtIso).getTime()
}

function cloneInitialPersonalState() {
  const initialQualified = ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-26', '2026-11-27']
  return {
    currentStreak: 5,
    bestStreak: 12,
    state: 'AT_RISK' as PersonalStreakDayStatus,
    currentStreakDays: 5,
    bestStreakDays: 12,
    qualifiedDayKeys: [...initialQualified],
    dailyState: 'AT_RISK' as PersonalStreakDayStatus,
    lockedDayKeys: ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'],
    timezone: DEMO_BUSINESS_TIMEZONE,
    evaluatedDayKeys: [...initialQualified],
    sevenDayHistory: INITIAL_SEVEN_DAY_HISTORY.map((d) => ({ ...d })),
    scheduledTasks: INITIAL_DEMO_TASKS.map((t) => ({ ...t })),
    scheduledHabits: INITIAL_DEMO_HABITS.map((h) => ({ ...h })),
    dataOrigin: 'DEMO' as const,
  }
}

export const usePersonalStreakStore = create<PersonalStreakState>((set, get) => ({
  ...cloneInitialPersonalState(),

  evaluateDay: (dayKey = DEMO_TODAY_KEY, options) => {
    const state = get()
    // FE-18K Anti-manipulation: past or already-closed days cannot be retroactively flipped
    if (state.lockedDayKeys.includes(dayKey) || dayKey < DEMO_TODAY_KEY) {
      const existingRec = state.sevenDayHistory.find((d) => d.dayKey === dayKey)
      return {
        dayKey,
        status: existingRec?.status ?? state.state,
        tasksDue: existingRec?.tasksDue ?? 0,
        tasksCompletedOnTime: existingRec?.tasksCompletedOnTime ?? 0,
        habitsDue: existingRec?.habitsDue ?? 0,
        habitsCheckedInOnTime: existingRec?.habitsCheckedInOnTime ?? 0,
        streakIncremented: false,
        reason: 'Ngày đã khóa sau mốc kết ngày — không cho phép chỉnh sửa/khôi phục hồi tố.',
      }
    }

    // Only tasks due ON dayKey count (future tasks dueDayKey > dayKey never qualify prematurely)
    const dayTasks = state.scheduledTasks.filter((t) => t.dueDayKey === dayKey)
    const dayHabits = state.scheduledHabits.filter((h) => h.scheduledDayKey === dayKey)

    const tasksDue = dayTasks.length
    const habitsDue = dayHabits.length
    const tasksCompletedOnTime = dayTasks.filter((t) =>
      isCompletedOnTime(t.completedAtIso, t.dueAtIso)
    ).length
    const habitsCheckedInOnTime = dayHabits.filter((h) =>
      isCompletedOnTime(h.checkedInAtIso, h.dueAtIso)
    ).length

    // Neutral day policy: zero scheduled Tasks AND zero scheduled Habits -> NEUTRAL (no award, no loss)
    if (tasksDue === 0 && habitsDue === 0) {
      const neutralRec: PersonalStreakDayRecord = {
        dayKey,
        label: state.sevenDayHistory.find((d) => d.dayKey === dayKey)?.label ?? dayKey.slice(8),
        status: 'NEUTRAL',
        tasksDue: 0,
        tasksCompletedOnTime: 0,
        habitsDue: 0,
        habitsCheckedInOnTime: 0,
      }
      set((prev) => ({
        state: 'NEUTRAL',
        dailyState: 'NEUTRAL',
        sevenDayHistory: prev.sevenDayHistory.some((d) => d.dayKey === dayKey)
          ? prev.sevenDayHistory.map((d) => (d.dayKey === dayKey ? neutralRec : d))
          : [...prev.sevenDayHistory.slice(-6), neutralRec],
      }))
      return {
        dayKey,
        status: 'NEUTRAL',
        tasksDue: 0,
        tasksCompletedOnTime: 0,
        habitsDue: 0,
        habitsCheckedInOnTime: 0,
        streakIncremented: false,
        reason: 'Ngày trung tính (không có Task/Habit đến hạn) — không tự thưởng và không làm mất chuỗi.',
      }
    }

    const allTasksPass = tasksCompletedOnTime === tasksDue
    const allHabitsPass = habitsCheckedInOnTime === habitsDue
    const bothPass = allTasksPass && allHabitsPass

    const alreadyAwarded = state.evaluatedDayKeys.includes(dayKey)
    const isCutoff = Boolean(options?.isEndOfDayCutoff)

    let nextStatus: PersonalStreakDayStatus = 'AT_RISK'
    let nextCurrent = state.currentStreak
    let nextBest = state.bestStreak
    let nextEvaluated = state.evaluatedDayKeys
    let nextLocked = state.lockedDayKeys
    let streakIncremented = false
    let reason = 'Hoàn thành đủ Task và Habit đúng hạn hôm nay để giữ chuỗi.'

    if (bothPass) {
      nextStatus = 'MAINTAINED'
      if (!alreadyAwarded) {
        nextCurrent = state.currentStreak + 1
        nextBest = Math.max(state.bestStreak, nextCurrent)
        nextEvaluated = [...state.evaluatedDayKeys, dayKey]
        streakIncremented = true
        reason = 'Đã hoàn thành đúng hạn toàn bộ Task và Habit hôm nay (+1 ngày chuỗi · DEMO).'
      } else {
        reason = 'Ngày hôm nay đã được tính chuỗi — không cộng trùng.'
      }
    } else if (isCutoff) {
      nextStatus = 'LOST'
      nextCurrent = 0
      nextLocked = [...state.lockedDayKeys, dayKey]
      reason = 'Quá hạn ngày mà chưa hoàn thành đủ Task/Habit đúng hạn — chuỗi đặt lại về 0 (DEMO).'
    }

    const updatedRec: PersonalStreakDayRecord = {
      dayKey,
      label: state.sevenDayHistory.find((d) => d.dayKey === dayKey)?.label ?? dayKey.slice(8),
      status: nextStatus,
      tasksDue,
      tasksCompletedOnTime,
      habitsDue,
      habitsCheckedInOnTime,
    }

    set((prev) => ({
      currentStreak: nextCurrent,
      bestStreak: nextBest,
      state: nextStatus,
      currentStreakDays: nextCurrent,
      bestStreakDays: nextBest,
      dailyState: nextStatus,
      qualifiedDayKeys: nextEvaluated,
      evaluatedDayKeys: nextEvaluated,
      lockedDayKeys: nextLocked,
      sevenDayHistory: prev.sevenDayHistory.some((d) => d.dayKey === dayKey)
        ? prev.sevenDayHistory.map((d) => (d.dayKey === dayKey ? updatedRec : d))
        : [...prev.sevenDayHistory.slice(-6), updatedRec],
    }))

    return {
      dayKey,
      status: nextStatus,
      tasksDue,
      tasksCompletedOnTime,
      habitsDue,
      habitsCheckedInOnTime,
      streakIncremented,
      reason,
    }
  },

  completeDemoTask: (taskId, completedAtIso = '2026-11-28T20:00:00+07:00') => {
    const target = get().scheduledTasks.find((t) => t.id === taskId)
    if (!target) return null
    if (get().lockedDayKeys.includes(target.dueDayKey)) return null
    set((prev) => ({
      scheduledTasks: prev.scheduledTasks.map((t) =>
        t.id === taskId ? { ...t, completedAtIso } : t
      ),
    }))
    // Only re-evaluate TODAY (completing a future task does NOT qualify today prematurely)
    return get().evaluateDay(DEMO_TODAY_KEY)
  },

  checkInDemoHabit: (habitId, checkedInAtIso = '2026-11-28T20:30:00+07:00') => {
    const target = get().scheduledHabits.find((h) => h.id === habitId)
    if (!target) return null
    if (get().lockedDayKeys.includes(target.scheduledDayKey)) return null
    set((prev) => ({
      scheduledHabits: prev.scheduledHabits.map((h) =>
        h.id === habitId ? { ...h, checkedInAtIso } : h
      ),
    }))
    return get().evaluateDay(DEMO_TODAY_KEY)
  },

  setScheduleForDay: (dayKey, tasks, habits) => {
    // FE-18K Anti-manipulation: cannot rewrite schedules for past or already-closed days
    if (get().lockedDayKeys.includes(dayKey) || dayKey < DEMO_TODAY_KEY) return
    set((prev) => ({
      scheduledTasks: [
        ...prev.scheduledTasks.filter((t) => t.dueDayKey !== dayKey),
        ...tasks,
      ],
      scheduledHabits: [
        ...prev.scheduledHabits.filter((h) => h.scheduledDayKey !== dayKey),
        ...habits,
      ],
    }))
  },

  resetDemoState: () => set(cloneInitialPersonalState()),
}))
