import type {
  GroupAssistMode,
  GroupAssistResponse,
  RecommendationAcceptResponse,
  RecommendationItem
} from '@/types/ai'
import { apiRequest } from './httpClient'

export const recommendationsApi = {
  listRecommendations: (status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' = 'PENDING') =>
    apiRequest<RecommendationItem[]>('/recommendations', {
      method: 'GET',
      query: { status }
    }),

  refreshRecommendations: (force = false) =>
    apiRequest<{
      recommendations: RecommendationItem[]
      dataSource: 'LIVE' | 'MOCK' | 'HYBRID'
      tonePolishMode: string
    }>('/recommendations/refresh', {
      method: 'POST',
      body: { force }
    }),

  acceptRecommendation: (recommendationId: string) =>
    apiRequest<RecommendationItem & { executionResult?: RecommendationAcceptResponse['executionResult'] }>(
      `/recommendations/${encodeURIComponent(recommendationId)}/accept`,
      { method: 'POST' }
    ).then((data): RecommendationAcceptResponse => ({
      data,
      executionResult: data.executionResult
    })),

  dismissRecommendation: (recommendationId: string) =>
    apiRequest<RecommendationItem>(`/recommendations/${encodeURIComponent(recommendationId)}/dismiss`, {
      method: 'POST'
    }),

  requestGroupAssist: (input: {
    conversationId: string
    mode: GroupAssistMode
    groupContext?: {
      groupTitle?: string
      currentStreak?: number
      pendingMemberNames?: string[]
      planTitle?: string
      challengeName?: string
    }
  }) =>
    apiRequest<GroupAssistResponse>('/ai-social/group-assist', {
      method: 'POST',
      body: input
    })
}
