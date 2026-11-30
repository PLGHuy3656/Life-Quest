import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { goalsApi } from '@/services/api/goalsApi'
import { executionsApi, type ListExecutionsParams } from '@/services/api/executionsApi'
import { focusApi, type CreateFocusSessionInput } from '@/services/api/focusApi'
import { proofsApi, type ProofVisibility } from '@/services/api/proofsApi'
import { milestonesApi } from '@/services/api/milestonesApi'
import { questsApi, type ListQuestsParams } from '@/services/api/questsApi'
import { MOCK_GOALS, MOCK_MILESTONES } from '@/services/repositories/fixtures'
import { getPreviewQuests, setPreviewQuestPinned } from '@/services/repositories/previewWorkState'
import { findCollaborativePreviewById } from '@/features/work/questUtils'
import { useAuthStore } from '@/stores/authStore'
import type { CreateQuestInput } from '@/types/domain'

export const workKeys = {
  executions: (filters: ListExecutionsParams, authed = true) =>
    ['work', 'executions', filters, authed] as const,
  goals: (authed = true) => ['work', 'goals', authed] as const,
  goalById: (goalId: string, authed = true) => ['work', 'goal', goalId, authed] as const,
  milestones: (goalId: string, authed = true) => ['work', 'milestones', goalId, authed] as const,
  quests: (filters: ListQuestsParams, authed = true) => ['work', 'quests', filters, authed] as const,
  questById: (questId: string, authed = true) => ['work', 'quest', questId, authed] as const
}

export function useExecutionsQuery(filters: ListExecutionsParams = {}, enabled = true) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  return useQuery({
    queryKey: workKeys.executions(filters, authed),
    queryFn: () => {
      if (!authed) return Promise.resolve([])
      if (
        filters.questId &&
        !filters.status &&
        !filters.date &&
        !filters.startDate &&
        !filters.endDate
      ) {
        return executionsApi.listQuestExecutions(filters.questId)
      }
      return executionsApi.listExecutions(filters)
    },
    enabled: enabled && authed,
    retry: false
  })
}

export function useExecutionByIdQuery(executionId: string | null) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  return useQuery({
    queryKey: ['work', 'execution', executionId ?? 'none', authed],
    queryFn: () => executionsApi.getExecutionById(executionId!),
    enabled: Boolean(executionId) && authed,
    retry: false
  })
}

export function useExecutionFocusSessionsQuery(executionId: string | null) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  return useQuery({
    queryKey: ['work', 'execution-focus-sessions', executionId ?? 'none', authed],
    queryFn: () => focusApi.listByExecution(executionId!),
    enabled: Boolean(executionId) && authed,
    retry: false
  })
}

export function useFocusSessionMutations() {
  const qc = useQueryClient()
  const invalidateFocusSession = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['work', 'execution-focus-sessions'] }),
      qc.invalidateQueries({ queryKey: ['work', 'execution'] })
    ])

  return {
    createFocusSession: useMutation({
      mutationFn: ({
        executionId,
        input
      }: {
        executionId: string
        input: CreateFocusSessionInput
      }) => focusApi.createForExecution(executionId, input),
      onSuccess: (_session, variables) => {
        qc.invalidateQueries({
          queryKey: ['work', 'execution-focus-sessions', variables.executionId]
        })
        qc.invalidateQueries({ queryKey: ['work', 'execution', variables.executionId] })
      }
    }),
    startFocusSession: useMutation({
      mutationFn: focusApi.start,
      onSuccess: invalidateFocusSession
    }),
    pauseFocusSession: useMutation({
      mutationFn: focusApi.pause,
      onSuccess: invalidateFocusSession
    }),
    resumeFocusSession: useMutation({
      mutationFn: focusApi.resume,
      onSuccess: invalidateFocusSession
    }),
    interruptFocusSession: useMutation({
      mutationFn: ({ focusSessionId, input }: {
        focusSessionId: string
        input: Parameters<typeof focusApi.interrupt>[1]
      }) => focusApi.interrupt(focusSessionId, input),
      onSuccess: invalidateFocusSession
    }),
    completeFocusSession: useMutation({
      mutationFn: focusApi.complete,
      onSuccess: invalidateFocusSession
    }),
    abandonFocusSession: useMutation({
      mutationFn: focusApi.abandon,
      onSuccess: invalidateFocusSession
    })
  }
}

export function useExecutionProofsQuery(executionId: string | null) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  return useQuery({
    queryKey: ['work', 'execution-proofs', executionId ?? 'none', authed],
    queryFn: () => proofsApi.listByExecution(executionId!),
    enabled: Boolean(executionId) && authed,
    retry: false
  })
}

export function useProofMutations() {
  const qc = useQueryClient()
  const invalidateProofs = (executionId?: string) => {
    qc.invalidateQueries({ queryKey: ['work', 'execution-proofs'] })
    if (executionId) qc.invalidateQueries({ queryKey: ['work', 'execution', executionId] })
  }

  return {
    uploadMedia: useMutation({ mutationFn: proofsApi.uploadMedia }),
    createProof: useMutation({
      mutationFn: ({ executionId, mediaId, visibility }: {
        executionId: string
        mediaId: string
        visibility?: ProofVisibility
      }) => proofsApi.create(executionId, mediaId, visibility),
      onSuccess: (_proof, variables) => invalidateProofs(variables.executionId)
    }),
    deleteProof: useMutation({
      mutationFn: ({ proofId }: { proofId: string; executionId: string }) => proofsApi.remove(proofId),
      onSuccess: (_result, variables) => invalidateProofs(variables.executionId)
    }),
    shareProof: useMutation({
      mutationFn: ({ proofId, visibility }: {
        proofId: string
        executionId: string
        visibility: ProofVisibility
      }) => proofsApi.share(proofId, visibility),
      onSuccess: (_proof, variables) => invalidateProofs(variables.executionId)
    })
  }
}

export function useExecutionMutations() {
  const qc = useQueryClient()
  const invalidateExecutions = (executionId?: string) => {
    qc.invalidateQueries({ queryKey: ['work', 'executions'] })
    if (executionId) {
      qc.invalidateQueries({ queryKey: ['work', 'execution', executionId] })
    }
  }

  return {
    createExecution: useMutation({
      mutationFn: executionsApi.createExecution,
      onSuccess: () => invalidateExecutions()
    }),
    createQuestExecution: useMutation({
      mutationFn: ({
        questId,
        input
      }: {
        questId: string
        input: Parameters<typeof executionsApi.createQuestExecution>[1]
      }) => executionsApi.createQuestExecution(questId, input),
      onSuccess: () => invalidateExecutions()
    }),
    startExecution: useMutation({
      mutationFn: executionsApi.startExecution,
      onSuccess: (_execution, executionId) => invalidateExecutions(executionId)
    }),
    updateExecutionProgress: useMutation({
      mutationFn: ({
        executionId,
        input
      }: {
        executionId: string
        input: Parameters<typeof executionsApi.updateExecutionProgress>[1]
      }) => executionsApi.updateExecutionProgress(executionId, input),
      onSuccess: (_execution, variables) => invalidateExecutions(variables.executionId)
    }),
    completeExecution: useMutation({
      mutationFn: executionsApi.completeExecution,
      onSuccess: (_result, executionId) => invalidateExecutions(executionId)
    }),
    skipExecution: useMutation({
      mutationFn: executionsApi.skipExecution,
      onSuccess: (_execution, executionId) => invalidateExecutions(executionId)
    }),
    abandonExecution: useMutation({
      mutationFn: executionsApi.abandonExecution,
      onSuccess: (_execution, executionId) => invalidateExecutions(executionId)
    })
  }
}

export function useWorkGoalsQuery() {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  return useQuery({
    queryKey: workKeys.goals(authed),
    queryFn: () => (authed ? goalsApi.listGoals() : Promise.resolve(MOCK_GOALS)),
    retry: false
  })
}

export function useWorkGoalByIdQuery(goalId: string | undefined) {
  const authed = useAuthStore((s) => Boolean(s.accessToken.trim()))
  return useQuery({
    queryKey: workKeys.goalById(goalId ?? 'none', authed),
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
  return useQuery({
    queryKey: workKeys.milestones(goalId ?? 'none', authed),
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
  return useQuery({
    queryKey: workKeys.quests(filters, authed),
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
  return useQuery({
    queryKey: workKeys.questById(questId ?? 'none', authed),
    queryFn: async () => {
      if (!questId) return null
      if (authed) return questsApi.getQuestById(questId)
      return getPreviewQuests().find((q) => q.id === questId) ?? null
    },
    enabled: Boolean(questId),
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
      qc.invalidateQueries({ queryKey: workKeys.milestones(goalId) })
    }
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
