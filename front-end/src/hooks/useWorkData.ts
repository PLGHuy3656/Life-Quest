import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOptionalCompanion } from '@/features/mascot/CompanionProvider'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { executionsApi } from '@/services/api/executionsApi'
import { goalsApi } from '@/services/api/goalsApi'
import { milestonesApi } from '@/services/api/milestonesApi'
import { questsApi, type ListQuestsParams } from '@/services/api/questsApi'
import {
  schedulesApi,
  type CreateScheduleInput,
  type ListUserSchedulesParams,
  type UpdateScheduleInput
} from '@/services/api/schedulesApi'
import { MOCK_GOALS, MOCK_MILESTONES } from '@/services/repositories/fixtures'
import { getPreviewQuests, setPreviewQuestPinned } from '@/services/repositories/previewWorkState'
import { findCollaborativePreviewById } from '@/features/work/questUtils'
import { useAuthStore } from '@/stores/authStore'
import type { CreateQuestInput } from '@/types/domain'

function useWorkUserKey() {
  return useAuthStore((s) => s.user?.id ?? (s.accessToken.trim() ? 'authed' : 'anon'))
}

export const workKeys = {
  goals: (userKey = 'authed') => ['work', 'goals', userKey] as const,
  goalById: (goalId: string, userKey = 'authed') => ['work', 'goal', goalId, userKey] as const,
  milestones: (goalId: string, userKey = 'authed') =>
    ['work', 'milestones', goalId, userKey] as const,
  quests: (filters: ListQuestsParams, userKey = 'authed') =>
    ['work', 'quests', filters, userKey] as const,
  questById: (questId: string, userKey = 'authed') => ['work', 'quest', questId, userKey] as const,
  schedules: (questId: string, userKey = 'authed') =>
    ['work', 'schedules', questId, userKey] as const,
  allSchedules: (params: ListUserSchedulesParams | undefined, userKey = 'authed') =>
    ['work', 'allSchedules', userKey, params ?? {}] as const,
  executions: (userKey = 'authed', questId = 'all') =>
    ['work', 'executions', userKey, questId] as const
}

export function useWorkGoalsQuery() {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useWorkUserKey()
  return useQuery({
    queryKey: workKeys.goals(userKey),
    queryFn: () => (authed ? goalsApi.listGoals() : Promise.resolve(MOCK_GOALS)),
    retry: false
  })
}

export function useWorkGoalByIdQuery(goalId: string | undefined) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useWorkUserKey()
  return useQuery({
    queryKey: workKeys.goalById(goalId ?? 'none', userKey),
    queryFn: async () => {
      if (!goalId) return null
      const collab = findCollaborativePreviewById(goalId)
      if (collab) return collab.goal
      if (authed) return goalsApi.getGoalById(goalId)
      return MOCK_GOALS.find((g) => g.id === goalId) ?? null
    },
    enabled: Boolean(goalId),
    retry: false
  })
}

export function useGoalMilestonesQuery(goalId: string | null) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useWorkUserKey()
  return useQuery({
    queryKey: workKeys.milestones(goalId ?? 'none', userKey),
    queryFn: () =>
      authed
        ? milestonesApi.listByGoal(goalId!)
        : Promise.resolve(goalId ? (MOCK_MILESTONES[goalId] ?? []) : []),
    enabled: Boolean(goalId),
    retry: false
  })
}

export function useWorkQuestsQuery(filters: ListQuestsParams) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useWorkUserKey()
  return useQuery({
    queryKey: workKeys.quests(filters, userKey),
    queryFn: () => {
      if (authed) return questsApi.listQuests(filters)
      const q = (filters.search ?? '').trim().toLowerCase()
      return Promise.resolve(
        getPreviewQuests().filter((item) => {
          if (filters.status && item.status !== filters.status) return false
          if (filters.goalId && item.goalId !== filters.goalId) return false
          if (filters.milestoneId && item.milestoneId !== filters.milestoneId) return false
          if (q && !item.title.toLowerCase().includes(q)) return false
          return true
        })
      )
    },
    retry: false
  })
}

export function useWorkQuestByIdQuery(questId: string | undefined) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useWorkUserKey()
  return useQuery({
    queryKey: workKeys.questById(questId ?? 'none', userKey),
    queryFn: async () => {
      if (!questId) return null
      if (authed) return questsApi.getQuestById(questId)
      return getPreviewQuests().find((q) => q.id === questId) ?? null
    },
    enabled: Boolean(questId),
    retry: false
  })
}

export function useTaskSchedulesQuery(questId: string | undefined) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useWorkUserKey()
  return useQuery({
    queryKey: workKeys.schedules(questId ?? 'none', userKey),
    queryFn: () => schedulesApi.listByQuest(questId!),
    enabled: authed && Boolean(questId),
    retry: false
  })
}

export function useUserSchedulesQuery(params?: ListUserSchedulesParams) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useWorkUserKey()
  return useQuery({
    queryKey: workKeys.allSchedules(params, userKey),
    queryFn: () => schedulesApi.listAll(params),
    enabled: authed,
    retry: false
  })
}

export function useGoalMutations() {
  const qc = useQueryClient()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['work', 'goals'] })
    qc.invalidateQueries({ queryKey: ['dashboard', 'goals'] })
  }

  return {
    createGoal: useMutation({
      mutationFn: goalsApi.createGoal,
      onSuccess: invalidate
    }),
    updateGoal: useMutation({
      mutationFn: ({
        goalId,
        input
      }: {
        goalId: string
        input: Parameters<typeof goalsApi.updateGoal>[1]
      }) => goalsApi.updateGoal(goalId, input),
      onSuccess: invalidate
    }),
    pauseGoal: useMutation({ mutationFn: goalsApi.pauseGoal, onSuccess: invalidate }),
    resumeGoal: useMutation({ mutationFn: goalsApi.resumeGoal, onSuccess: invalidate }),
    completeGoal: useMutation({ mutationFn: goalsApi.completeGoal, onSuccess: invalidate }),
    archiveGoal: useMutation({ mutationFn: goalsApi.archiveGoal, onSuccess: invalidate })
  }
}

export function useMilestoneMutations(goalId: string | null) {
  const qc = useQueryClient()
  const invalidate = () => {
    if (goalId) {
      qc.invalidateQueries({ queryKey: ['work', 'milestones', goalId] })
    }
    qc.invalidateQueries({ queryKey: ['work', 'goals'] })
    qc.invalidateQueries({ queryKey: ['dashboard', 'goals'] })
  }

  return {
    createMilestone: useMutation({
      mutationFn: (input: { title: string; description?: string | null }) =>
        milestonesApi.create(goalId!, input),
      onSuccess: invalidate
    }),
    updateMilestone: useMutation({
      mutationFn: ({
        milestoneId,
        input
      }: {
        milestoneId: string
        input: { title?: string; description?: string | null }
      }) => milestonesApi.update(milestoneId, input),
      onSuccess: invalidate
    }),
    completeMilestone: useMutation({
      mutationFn: milestonesApi.complete,
      onSuccess: invalidate
    }),
    deleteMilestone: useMutation({
      mutationFn: milestonesApi.remove,
      onSuccess: invalidate
    }),
    reorderMilestones: useMutation({
      mutationFn: (milestoneIds: string[]) => milestonesApi.reorder(goalId!, milestoneIds),
      onSuccess: invalidate
    })
  }
}

export function useQuestMutations() {
  const qc = useQueryClient()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['work', 'quests'] })
    qc.invalidateQueries({ queryKey: ['work', 'quest'] })
    qc.invalidateQueries({ queryKey: ['dashboard', 'quests'] })
    qc.invalidateQueries({ queryKey: ['dashboard', 'today'] })
  }

  return {
    createQuest: useMutation({
      mutationFn: (input: CreateQuestInput) => questsApi.createQuest(input),
      onSuccess: () => {
        invalidate()
        foxDialogueBus.emit({ event: 'TASK_CREATED' })
      }
    }),
    updateQuest: useMutation({
      mutationFn: ({ questId, input }: { questId: string; input: Partial<CreateQuestInput> }) =>
        questsApi.updateQuest(questId, input),
      onSuccess: () => {
        invalidate()
        foxDialogueBus.emit({ event: 'TASK_UPDATED' })
      }
    }),
    deleteQuest: useMutation({ mutationFn: questsApi.deleteQuest, onSuccess: invalidate }),
    pinQuest: useMutation({
      mutationFn: async (questId: string) => {
        if (!useAuthStore.getState().isAuthenticated()) {
          const updated = setPreviewQuestPinned(questId, true)
          if (!updated) throw new Error('Không tìm thấy nhiệm vụ xem trước.')
          return updated
        }
        return questsApi.pinQuest(questId)
      },
      onSuccess: () => {
        invalidate()
        foxDialogueBus.emit({ event: 'PIN_UPDATED' })
      }
    }),
    unpinQuest: useMutation({
      mutationFn: async (questId: string) => {
        if (!useAuthStore.getState().isAuthenticated()) {
          const updated = setPreviewQuestPinned(questId, false)
          if (!updated) throw new Error('Không tìm thấy nhiệm vụ xem trước.')
          return updated
        }
        return questsApi.unpinQuest(questId)
      },
      onSuccess: () => {
        invalidate()
        foxDialogueBus.emit({ event: 'PIN_UPDATED' })
      }
    }),
    archiveQuest: useMutation({ mutationFn: questsApi.archiveQuest, onSuccess: invalidate }),
    restoreQuest: useMutation({ mutationFn: questsApi.restoreQuest, onSuccess: invalidate })
  }
}

export function useScheduleMutations(questId: string | undefined) {
  const qc = useQueryClient()
  const invalidate = () => {
    if (questId) {
      qc.invalidateQueries({ queryKey: ['work', 'schedules', questId] })
    } else {
      qc.invalidateQueries({ queryKey: ['work', 'schedules'] })
    }
    qc.invalidateQueries({ queryKey: ['work', 'allSchedules'] })
    qc.invalidateQueries({ queryKey: ['dashboard', 'today'] })
    qc.invalidateQueries({ queryKey: ['calendar', 'today'] })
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
      mutationFn: (scheduleId: string) => schedulesApi.deactivate(scheduleId),
      onSuccess: invalidate
    })
  }
}

export function useTaskExecutionsQuery(questId?: string) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const userKey = useWorkUserKey()
  return useQuery({
    queryKey: workKeys.executions(userKey, questId ?? 'all'),
    queryFn: () => executionsApi.list(questId ? { questId } : undefined),
    enabled: authed,
    retry: false
  })
}

export function useExecutionMutations() {
  const qc = useQueryClient()
  const companion = useOptionalCompanion()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['work', 'executions'] })
    qc.invalidateQueries({ queryKey: ['work', 'quests'] })
    qc.invalidateQueries({ queryKey: ['work', 'quest'] })
    qc.invalidateQueries({ queryKey: ['work', 'allSchedules'] })
    qc.invalidateQueries({ queryKey: ['work', 'goals'] })
    qc.invalidateQueries({ queryKey: ['work', 'goal'] })
    qc.invalidateQueries({ queryKey: ['dashboard', 'goals'] })
    qc.invalidateQueries({ queryKey: ['dashboard', 'today'] })
    qc.invalidateQueries({ queryKey: ['gamification', 'me'] })
    qc.invalidateQueries({ queryKey: ['streaks', 'me'] })
    qc.invalidateQueries({ queryKey: ['calendar', 'today'] })
    qc.invalidateQueries({ queryKey: ['dashboard', 'userMe'] })
  }

  return {
    createExecution: useMutation({ mutationFn: executionsApi.create, onSuccess: invalidate }),
    startExecution: useMutation({ mutationFn: executionsApi.start, onSuccess: invalidate }),
    updateProgress: useMutation({
      mutationFn: ({
        executionId,
        input
      }: {
        executionId: string
        input: { progressValue: number; durationSeconds?: number }
      }) => executionsApi.updateProgress(executionId, input),
      onSuccess: invalidate
    }),
    completeExecution: useMutation({
      mutationFn: (input: string | { executionId: string; acknowledgeSimilarProof?: boolean }) =>
        typeof input === 'string'
          ? executionsApi.complete(input)
          : executionsApi.complete(input.executionId, { acknowledgeSimilarProof: input.acknowledgeSimilarProof }),
      onSuccess: () => {
        invalidate()
        companion?.publish('TASK_COMPLETED' as never)
        foxDialogueBus.emit({ event: 'TASK_COMPLETED' })
      }
    }),
    skipExecution: useMutation({ mutationFn: executionsApi.skip, onSuccess: invalidate }),
    abandonExecution: useMutation({ mutationFn: executionsApi.abandon, onSuccess: invalidate })
  }
}
