import { apiRequest } from './httpClient'
import type { Quest, QuestSchedule, RecurrenceRule, ScheduleType } from '@/types/domain'

export interface UserQuestSchedule extends QuestSchedule {
  quest: Quest
}

export interface CreateScheduleInput {
  scheduleType: ScheduleType
  timezone: string
  startAt: string
  endAt?: string | null
  recurrenceRule?: RecurrenceRule
}

export interface UpdateScheduleInput {
  scheduleType?: ScheduleType
  timezone?: string
  startAt?: string
  endAt?: string | null
  recurrenceRule?: RecurrenceRule | null
  isActive?: boolean
}

export interface ListUserSchedulesParams {
  scheduleType?: ScheduleType
  isActive?: boolean
  includeArchived?: boolean
}

export interface HabitHistory {
  scheduleId: string
  questId?: string
  today: string
  timezone: string
  streakUnit?: 'OCCURRENCES'
  currentStreak: number
  longestStreak: number
  weekStart?: string
  weekEnd?: string
  weekCompleted: number
  weekScheduled: number
  weekRemaining?: number
  weekCompletionRate?: number
  days: Array<{
    date: string
    status: 'COMPLETED' | 'UNSCHEDULED' | 'FUTURE' | 'INCOMPLETE' | 'MISSED'
    occurrenceId: string | null
    executionId: string | null
    completedAt: string | null
    proofUrl: string | null
    xpEarned?: number | null
    coinEarned?: number | null
  }>
}

export const schedulesApi = {
  history: (scheduleId: string) =>
    apiRequest<HabitHistory>(`/schedules/${scheduleId}/history`),
  listAll: (params?: ListUserSchedulesParams) =>
    apiRequest<UserQuestSchedule[]>('/schedules', {
      method: 'GET',
      query: params
        ? {
            scheduleType: params.scheduleType,
            isActive: params.isActive,
            includeArchived: params.includeArchived
          }
        : undefined
    }),

  listByQuest: (questId: string, isActive?: boolean) =>
    apiRequest<QuestSchedule[]>(`/quests/${questId}/schedules`, {
      method: 'GET',
      query: isActive !== undefined ? { isActive } : undefined
    }),

  create: (questId: string, input: CreateScheduleInput) =>
    apiRequest<QuestSchedule>(`/quests/${questId}/schedules`, {
      method: 'POST',
      body: input
    }),

  update: (scheduleId: string, input: UpdateScheduleInput) =>
    apiRequest<QuestSchedule>(`/schedules/${scheduleId}`, {
      method: 'PATCH',
      body: input
    }),

  deactivate: (scheduleId: string) =>
    apiRequest<{ id: string; isActive: boolean; message: string }>(`/schedules/${scheduleId}`, {
      method: 'DELETE'
    })
}
