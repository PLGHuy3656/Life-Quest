import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { questsApi } from '@/services/api/questsApi'
import {
  schedulesApi,
  type CreateScheduleInput,
  type UpdateScheduleInput
} from '@/services/api/schedulesApi'
import { todayApi } from '@/services/api/todayApi'
import { useAuthStore } from '@/stores/authStore'

function useCalendarUserKey() {
  return useAuthStore((s) => s.user?.id ?? (s.accessToken.trim() ? 'authed' : 'anon'))
}

export const calendarKeys = {
  today: (date: string, userKey = 'authed') => ['calendar', 'today', userKey, date] as const,
  quests: (userKey = 'authed') => ['calendar', 'activeQuests', userKey] as const,
  schedules: (questId: string, userKey = 'authed') =>
    ['calendar', 'schedules', userKey, questId] as const
}

export function useCalendarTodayQuery(date: string) {
  const userKey = useCalendarUserKey()
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  return useQuery({
    queryKey: calendarKeys.today(date, userKey),
    queryFn: () => todayApi.getToday(date),
    enabled: authed,
    retry: false
  })
}

export function useCalendarQuestsQuery() {
  const userKey = useCalendarUserKey()
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  return useQuery({
    queryKey: calendarKeys.quests(userKey),
    queryFn: () => questsApi.listQuests({ status: 'ACTIVE' }),
    enabled: authed,
    retry: false
  })
}

export function useQuestSchedulesQuery(questId: string | null) {
  const userKey = useCalendarUserKey()
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  return useQuery({
    queryKey: calendarKeys.schedules(questId ?? 'none', userKey),
    queryFn: () => schedulesApi.listByQuest(questId!),
    enabled: authed && Boolean(questId),
    retry: false
  })
}

export function useScheduleMutations(questId: string | null) {
  const qc = useQueryClient()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['calendar', 'schedules'] })
    qc.invalidateQueries({ queryKey: ['work', 'schedules'] })
    qc.invalidateQueries({ queryKey: ['work', 'allSchedules'] })
    qc.invalidateQueries({ queryKey: ['calendar', 'today'] })
    qc.invalidateQueries({ queryKey: ['dashboard', 'today'] })
  }

  return {
    createSchedule: useMutation({
      mutationFn: (input: CreateScheduleInput) => schedulesApi.create(questId!, input),
      onSuccess: invalidate
    }),
    updateSchedule: useMutation({
      mutationFn: ({ scheduleId, input }: { scheduleId: string; input: UpdateScheduleInput }) =>
        schedulesApi.update(scheduleId, input),
      onSuccess: invalidate
    }),
    deactivateSchedule: useMutation({
      mutationFn: schedulesApi.deactivate,
      onSuccess: invalidate
    })
  }
}
