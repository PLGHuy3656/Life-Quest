import { apiRequest } from './httpClient'

export interface AiProviderStatus {
  configured: boolean
  provider: string
  model: string
  status: 'READY' | 'CONFIG_REQUIRED'
  proofReviewMode: 'ADVISORY_DEFERRED'
  rateLimit: {
    maxRequestsPerWindow: number
    windowMs: number
  }
}

export interface AiPlanQuestDraft {
  title: string
  description?: string | null
  priority: 1 | 2 | 3
  type: 'SIMPLE' | 'QUANTITY' | 'DURATION' | 'PROGRESS' | 'FOCUS'
  estimatedDurationSeconds: number
  scheduleType: 'ONE_TIME' | 'RECURRING'
  dayOffset: number
  recurrenceFrequency?: 'DAILY' | 'WEEKLY' | null
  xpReward: number
  coinReward: number
  rewardTier?: 'HIGH' | 'MEDIUM' | 'LOW'
}

export interface AiPlanMilestoneDraft {
  title: string
  description?: string | null
  position: number
  quests: AiPlanQuestDraft[]
}

export interface AiGeneratedPlanData {
  title: string
  category: string
  timeframeDays: number
  dailyAvailableMinutes: number
  feedbackNote?: string
  goal: {
    title: string
    description?: string | null
  }
  milestones: AiPlanMilestoneDraft[]
  _appliedMeta?: {
    goalId: string
    milestoneCount: number
    questCount: number
    scheduleCount: number
    appliedAt: string
  }
}

export interface AiPlanRecord {
  id: string
  userId: string
  input: {
    prompt: string
    timeframeDays?: number
    dailyAvailableMinutes?: number
    targetCategory?: string
  }
  generatedPlan: AiGeneratedPlanData
  status: 'DRAFT' | 'ACCEPTED' | 'REJECTED' | 'APPLIED'
  model: string | null
  version: string | null
  createdAt: string
  updatedAt: string
}

export interface AiApplyPlanResult {
  success: boolean
  idempotentReplay: boolean
  message: string
  goalId: string | null
  milestoneCount: number
  questCount: number
  scheduleCount: number
}

export const aiPlansApi = {
  getStatus: () => apiRequest<AiProviderStatus>('/ai-plans/status'),

  listPlans: () => apiRequest<AiPlanRecord[]>('/ai-plans'),

  createPlan: (payload: {
    prompt: string
    timeframeDays: number
    dailyAvailableMinutes: number
    targetCategory?: string
  }) =>
    apiRequest<AiPlanRecord>('/ai-plans', {
      method: 'POST',
      body: payload
    }),

  updatePlan: (planId: string, generatedPlan: AiGeneratedPlanData) =>
    apiRequest<AiPlanRecord>(`/ai-plans/${planId}`, {
      method: 'PATCH',
      body: { generatedPlan }
    }),

  regeneratePlan: (planId: string, feedback: string) =>
    apiRequest<AiPlanRecord>(`/ai-plans/${planId}/regenerate`, {
      method: 'POST',
      body: { feedback }
    }),

  applyPlan: (planId: string) =>
    apiRequest<AiApplyPlanResult>(`/ai-plans/${planId}/apply`, {
      method: 'POST'
    }),

  rejectPlan: (planId: string) =>
    apiRequest<{ success: boolean; message: string }>(`/ai-plans/${planId}/reject`, {
      method: 'POST'
    })
}
