import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOptionalCompanion } from '@/features/mascot/CompanionProvider'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { gamificationApi } from '@/services/api/gamificationApi'
import { streaksApi } from '@/services/api/streaksApi'
import { dashboardRepository } from '@/services/repositories/dashboardRepository'
import { useAuthStore } from '@/stores/authStore'
import type { CreateQuestInput } from '@/types/domain'

export const dashboardKeys = {
  userMe: (userKey: string) => ['dashboard', 'userMe', userKey] as const,
  today: (userKey: string, date?: string) =>
    ['dashboard', 'today', userKey, date ?? 'today'] as const,
  gamificationMe: (userKey: string) => ['gamification', 'me', userKey] as const,
  streaksMe: (userKey: string) => ['streaks', 'me', userKey] as const,
  quests: (userKey: string, search?: string) =>
    ['dashboard', 'quests', userKey, search ?? ''] as const,
  goals: (userKey: string) => ['dashboard', 'goals', userKey] as const,
  socialPreview: () => ['dashboard', 'socialPreview'] as const
}

function useDashboardUserKey() {
  return useAuthStore((s) => s.user?.id ?? (s.accessToken.trim() ? 'authed' : 'anon'))
}

export function useUserMeQuery() {
  const userKey = useDashboardUserKey()
  return useQuery({
    queryKey: dashboardKeys.userMe(userKey),
    queryFn: () => dashboardRepository.getUserMe(),
    retry: false
  })
}

export function useTodayQuery(date?: string) {
  const userKey = useDashboardUserKey()
  return useQuery({
    queryKey: dashboardKeys.today(userKey, date),
    queryFn: () => dashboardRepository.getToday(date),
    retry: false
  })
}

export function useGamificationMeQuery() {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useDashboardUserKey()
  return useQuery({
    queryKey: dashboardKeys.gamificationMe(userKey),
    queryFn: () => gamificationApi.getMe(),
    enabled: authed,
    retry: false
  })
}

export function useStreaksQuery() {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useDashboardUserKey()
  return useQuery({
    queryKey: dashboardKeys.streaksMe(userKey),
    queryFn: () => streaksApi.listMyStreaks(),
    enabled: authed,
    retry: false
  })
}

export function useQuestsQuery(search?: string) {
  const userKey = useDashboardUserKey()
  return useQuery({
    queryKey: dashboardKeys.quests(userKey, search),
    queryFn: () => dashboardRepository.getQuests(search),
    retry: false
  })
}

export function useGoalsWithMilestonesQuery() {
  const userKey = useDashboardUserKey()
  return useQuery({
    queryKey: dashboardKeys.goals(userKey),
    queryFn: () => dashboardRepository.getGoalsWithMilestones(),
    retry: false
  })
}

export function useSocialPreviewQuery() {
  return useQuery({
    queryKey: dashboardKeys.socialPreview(),
    queryFn: () => dashboardRepository.getSocialPreview(),
    staleTime: 60_000
  })
}

export function useCreateQuestMutation() {
  const qc = useQueryClient()
  const companion = useOptionalCompanion()
  return useMutation({
    mutationFn: (input: CreateQuestInput) => dashboardRepository.createQuest(input),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['dashboard', 'quests'] })
      qc.invalidateQueries({ queryKey: ['dashboard', 'today'] })
      qc.invalidateQueries({ queryKey: ['work', 'quests'] })
      companion?.publish('TASK_CREATED', { title: created.title } as never)
    }
  })
}

export function usePinQuestMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ questId, nextPinned }: { questId: string; nextPinned: boolean }) =>
      nextPinned ? dashboardRepository.pinQuest(questId) : dashboardRepository.unpinQuest(questId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard', 'quests'] })
      qc.invalidateQueries({ queryKey: ['dashboard', 'today'] })
      qc.invalidateQueries({ queryKey: ['work', 'quests'] })
      foxDialogueBus.emit({ event: 'PIN_UPDATED' })
    }
  })
}
