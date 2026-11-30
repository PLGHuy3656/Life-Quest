import type {
  AiPlanRecord,
  ApplyAiPlanResult,
  CreateAiPlanRequest,
  GeneratedAiPlanPayload
} from '@/types/ai'
import { apiRequest } from './httpClient'

export const aiPlansApi = {
  listPlans: () => apiRequest<AiPlanRecord[]>('/ai-plans', { method: 'GET' }),

  generatePlan: (input: CreateAiPlanRequest) =>
    apiRequest<AiPlanRecord>('/ai-plans/generate', {
      method: 'POST',
      body: input
    }),

  getPlan: (planId: string) =>
    apiRequest<AiPlanRecord>(`/ai-plans/${encodeURIComponent(planId)}`, { method: 'GET' }),

  updatePlan: (planId: string, generatedPlan: GeneratedAiPlanPayload) =>
    apiRequest<AiPlanRecord>(`/ai-plans/${encodeURIComponent(planId)}`, {
      method: 'PATCH',
      body: { generatedPlan }
    }),

  regeneratePlan: (planId: string, feedback: string) =>
    apiRequest<AiPlanRecord>(`/ai-plans/${encodeURIComponent(planId)}/regenerate`, {
      method: 'POST',
      body: { feedback }
    }),

  applyPlan: (planId: string) =>
    apiRequest<ApplyAiPlanResult>(`/ai-plans/${encodeURIComponent(planId)}/apply`, {
      method: 'POST'
    }),

  discardPlan: (planId: string) =>
    apiRequest<{ id: string; status: string }>(`/ai-plans/${encodeURIComponent(planId)}`, {
      method: 'DELETE'
    })
}
