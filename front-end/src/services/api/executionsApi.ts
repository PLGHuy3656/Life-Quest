import { apiRequest } from './httpClient'

export type ExecutionStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED' | 'ABANDONED'

export interface ExecutionQuestSummary {
  id: string
  title: string
  type: string
  priority: string
  proofRequirement: string
  targetValue: number | null
  targetUnit: string | null
  xpReward: number
  coinReward: number
  status: string
}

export interface QuestExecution {
  id: string
  questId: string
  userId: string
  scheduleId: string | null
  status: ExecutionStatus
  scheduledAt: string | null
  startedAt: string | null
  completedAt: string | null
  progressValue: number | string
  durationSeconds: number
  createdAt: string
  updatedAt: string
  quest: ExecutionQuestSummary
}

export interface ListExecutionsParams {
  questId?: string
  status?: ExecutionStatus
  date?: string
  startDate?: string
  endDate?: string
}

export interface CreateExecutionInput {
  questId: string
  scheduleId?: string | null
  scheduledAt?: string | null
  startImmediately?: boolean
}

export interface UpdateExecutionProgressInput {
  progressValue: number
  durationSeconds?: number
}

export interface ExecutionCompletionResult {
  execution: QuestExecution
  rewardsEarned: {
    xp: number
    coin: number
  }
}

export const executionsApi = {
  listExecutions: (params?: ListExecutionsParams) =>
    apiRequest<QuestExecution[]>('/executions', {
      method: 'GET',
      query: params as Record<string, string | undefined> | undefined
    }),
  listQuestExecutions: (questId: string) =>
    apiRequest<QuestExecution[]>(`/quests/${questId}/executions`, {
      method: 'GET'
    }),
  getExecutionById: (executionId: string) =>
    apiRequest<QuestExecution>(`/executions/${executionId}`, {
      method: 'GET'
    }),
  startExecution: (executionId: string) =>
    apiRequest<QuestExecution>(`/executions/${executionId}/start`, {
      method: 'POST'
    }),
  updateExecutionProgress: (executionId: string, input: UpdateExecutionProgressInput) =>
    apiRequest<QuestExecution>(`/executions/${executionId}/progress`, {
      method: 'PATCH',
      body: input
    }),
  completeExecution: (executionId: string) =>
    apiRequest<ExecutionCompletionResult>(`/executions/${executionId}/complete`, {
      method: 'POST'
    }),
  skipExecution: (executionId: string) =>
    apiRequest<QuestExecution>(`/executions/${executionId}/skip`, {
      method: 'POST'
    }),
  abandonExecution: (executionId: string) =>
    apiRequest<QuestExecution>(`/executions/${executionId}/abandon`, {
      method: 'POST'
    }),
  createExecution: (input: CreateExecutionInput) =>
    apiRequest<QuestExecution>('/executions', {
      method: 'POST',
      body: input
    }),
  createQuestExecution: (questId: string, input: Omit<CreateExecutionInput, 'questId'>) =>
    apiRequest<QuestExecution>(`/quests/${questId}/executions`, {
      method: 'POST',
      body: input
    })
}
