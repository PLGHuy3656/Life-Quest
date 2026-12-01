import { apiRequest } from './httpClient'

export type FocusSessionStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ABANDONED'

export interface FocusSessionSummary {
  id: string
  executionId: string
  targetDurationSeconds: number | null
  startedAt: string
  endedAt: string | null
  durationSeconds: number
  status: FocusSessionStatus
  createdAt: string
  updatedAt: string
}

export interface CreateFocusSessionInput {
  targetDurationSeconds?: number
}

export interface FocusInterruptionInput {
  reason?: string
  source?: string
  durationSeconds?: number
}

export const focusApi = {
  listByExecution: (executionId: string) =>
    apiRequest<FocusSessionSummary[]>(`/executions/${executionId}/focus-sessions`, {
      method: 'GET'
    }),
  createForExecution: (executionId: string, input: CreateFocusSessionInput) =>
    apiRequest<FocusSessionSummary>(`/executions/${executionId}/focus-sessions`, {
      method: 'POST',
      body: input
    }),
  start: (focusSessionId: string) =>
    apiRequest<FocusSessionSummary>(`/focus-sessions/${focusSessionId}/start`, {
      method: 'POST'
    }),
  pause: (focusSessionId: string) =>
    apiRequest<FocusSessionSummary>(`/focus-sessions/${focusSessionId}/pause`, {
      method: 'POST'
    }),
  resume: (focusSessionId: string) =>
    apiRequest<FocusSessionSummary>(`/focus-sessions/${focusSessionId}/resume`, {
      method: 'POST'
    }),
  interrupt: (focusSessionId: string, input: FocusInterruptionInput) =>
    apiRequest<FocusSessionSummary>(`/focus-sessions/${focusSessionId}/interrupt`, {
      method: 'POST',
      body: input
    }),
  complete: (focusSessionId: string) =>
    apiRequest<FocusSessionSummary>(`/focus-sessions/${focusSessionId}/complete`, {
      method: 'POST'
    }),
  abandon: (focusSessionId: string) =>
    apiRequest<FocusSessionSummary>(`/focus-sessions/${focusSessionId}/abandon`, {
      method: 'POST'
    })
}
