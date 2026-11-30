import { apiRequest } from './httpClient'

export type ExecutionStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED' | 'ABANDONED'

export interface QuestExecutionRecord {
  id: string
  questId: string
  userId: string
  scheduleId: string | null
  status: ExecutionStatus
  scheduledAt: string | null
  startedAt: string | null
  completedAt: string | null
  abandonedAt: string | null
  progressValue: number | string
  durationSeconds: number
  createdAt: string
  updatedAt: string
  proofCount?: number
  proofs?: Array<{
    id: string
    mediaId: string
    visibility: string
    createdAt: string
    media?: { url: string | null } | null
  }>
}

export interface CompleteExecutionResult {
  execution: QuestExecutionRecord
  rewardsEarned: {
    xp: number
    coin: number
    baseXp?: number
    baseCoin?: number
    streakBonusPct?: number
    currentStreak?: number
    streakMultiplierLocked?: boolean
  }
}

export const executionsApi = {
  list: (params?: { questId?: string; status?: ExecutionStatus }) =>
    apiRequest<QuestExecutionRecord[]>('/executions', {
      method: 'GET',
      query: params as Record<string, string | undefined> | undefined
    }),

  create: (input: {
    questId: string
    scheduleId?: string
    scheduledAt?: string
    startImmediately?: boolean
  }) =>
    apiRequest<QuestExecutionRecord>('/executions', {
      method: 'POST',
      body: input
    }),

  start: (executionId: string) =>
    apiRequest<QuestExecutionRecord>(`/executions/${executionId}/start`, {
      method: 'POST'
    }),

  updateProgress: (
    executionId: string,
    input: { progressValue: number; durationSeconds?: number }
  ) =>
    apiRequest<QuestExecutionRecord>(`/executions/${executionId}/progress`, {
      method: 'PATCH',
      body: input
    }),

  complete: (executionId: string) =>
    apiRequest<CompleteExecutionResult>(`/executions/${executionId}/complete`, {
      method: 'POST'
    }),

  skip: (executionId: string) =>
    apiRequest<QuestExecutionRecord>(`/executions/${executionId}/skip`, {
      method: 'POST'
    }),

  abandon: (executionId: string) =>
    apiRequest<QuestExecutionRecord>(`/executions/${executionId}/abandon`, {
      method: 'POST'
    })
}
