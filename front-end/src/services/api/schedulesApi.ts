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

export const schedulesApi = {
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
