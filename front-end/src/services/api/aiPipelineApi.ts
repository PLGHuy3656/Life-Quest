import { ApiClientError, type ApiErrorEnvelope, type ApiSuccessEnvelope } from '@/types/api'
import type {
  AlarmCoachResponse,
  AlarmMinigameChallenge,
  CreateAiPlanRequest,
  DailyReflectionRequest,
  DailyReflectionResponse,
  DailyWakeupAlarmStatus,
  FoxAssistantChatRequest,
  FoxAssistantChatResponse,
  FriendSuggestionsResponse,
  GeneratedAiPlanPayload,
  GroupAssistMessagePayload,
  GroupAssistMode,
  MascotDialogueReply,
  MascotIntentParseResult,
  MemoriesCollageResponse,
  NotificationPlanResponse,
  PlayableAlarmMiniGameType,
  ProgressNudgeResponse,
  ProofVerificationRequest,
  ProofVerificationResponse,
  RecommendationItem,
  SocialChallengeRescueResponse,
  SocialProofReviewResponse,
  WardrobeStylistResponse
} from '@/types/ai'
import { aiLocalFallback } from './aiLocalFallback'

const rawAiBase = (import.meta.env.VITE_AI_PIPELINE_BASE_URL as string | undefined)?.trim()
export const AI_PIPELINE_BASE_URL = (rawAiBase && rawAiBase.length > 0 ? rawAiBase : '/ai-api').replace(/\/+$/, '')

function allowBrowserMockFallback(): boolean {
  return import.meta.env.MODE !== 'test'
}

async function withBrowserFallback<T>(request: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await request()
  } catch (err) {
    if (
      allowBrowserMockFallback() &&
      err instanceof ApiClientError &&
      (err.isNetworkError || err.status === 0 || err.status >= 502)
    ) {
      return fallback()
    }
    throw err
  }
}

async function aiPipelineRequest<T>(path: string, body?: unknown, method: 'GET' | 'POST' = 'POST'): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  let response: Response
  try {
    response = await fetch(`${AI_PIPELINE_BASE_URL}${normalizedPath}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined
    })
  } catch {
    throw new ApiClientError({
      status: 0,
      code: 'AI_PIPELINE_UNAVAILABLE',
      message: 'Không thể kết nối dịch vụ AI Pipeline (cổng 8001). Hãy chạy npm run dev trong thư mục ai-pipeline/.',
      isNetworkError: true
    })
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const err = payload as Partial<ApiErrorEnvelope> | null
    throw new ApiClientError({
      status: response.status,
      code: err?.error?.code || `HTTP_${response.status}`,
      message: err?.error?.message || `Yêu cầu AI Pipeline thất bại (${response.status}).`
    })
  }

  const ok = payload as Partial<ApiSuccessEnvelope<T>> | null
  if (!ok || ok.success !== true || !('data' in ok)) {
    throw new ApiClientError({
      status: response.status,
      code: 'INVALID_RESPONSE_ENVELOPE',
      message: 'Phản hồi từ AI Pipeline không đúng định dạng.'
    })
  }

  return ok.data as T
}

export const aiPipelineApi = {
  healthCheck: () =>
    aiPipelineRequest<{ status: string; service: string; llmConfigured: boolean; model: string }>(
      '/health',
      undefined,
      'GET'
    ),

  requestMascotDialogue: (input: {
    event: string
    userName?: string
    contextText?: string
    emotionHint?: string
    completedToday?: number
    totalToday?: number
  }) =>
    withBrowserFallback(
      () => aiPipelineRequest<MascotDialogueReply>('/v1/mascot/dialogue', input, 'POST'),
      () => aiLocalFallback.requestMascotDialogue(input)
    ),

  parseMascotIntent: (text: string) =>
    withBrowserFallback(
      () => aiPipelineRequest<MascotIntentParseResult>('/v1/mascot/parse-intent', { text }, 'POST'),
      () => aiLocalFallback.parseMascotIntent(text)
    ),

  previewPlan: (input: CreateAiPlanRequest & { feedback?: string }) =>
    withBrowserFallback(
      () => aiPipelineRequest<GeneratedAiPlanPayload>('/v1/plans/preview', input, 'POST'),
      () => aiLocalFallback.previewPlan(input)
    ),

  previewRecommendations: (userId = 'preview-user') =>
    withBrowserFallback(
      () =>
        aiPipelineRequest<{
          recommendations: Array<Omit<RecommendationItem, 'id'>>
          dataSource: 'MOCK' | 'HYBRID'
          tonePolishMode: string
        }>('/v1/recommendations/preview', { userId }, 'POST'),
      () => aiLocalFallback.previewRecommendations()
    ),

  previewGroupAssist: (input: {
    conversationId: string
    mode: GroupAssistMode
    actorName?: string
  }) =>
    withBrowserFallback(
      () => aiPipelineRequest<GroupAssistMessagePayload>('/v1/social/group-assist-preview', input, 'POST'),
      () => aiLocalFallback.previewGroupAssist(input)
    ),

  evaluateProgressNudge: (input: {
    entityType: 'GOAL' | 'QUEST'
    entityId: string
    title: string
    completedCount: number
    totalCount: number
    elapsedTimeRatio?: number
    nextStepTitle?: string
    isGroupShared?: boolean
    userName?: string
  }) =>
    withBrowserFallback(
      () => aiPipelineRequest<ProgressNudgeResponse>('/v1/engagement/progress-nudge', input, 'POST'),
      () => aiLocalFallback.evaluateProgressNudge(input)
    ),

  requestWardrobeStylist: (input: {
    coinBalance?: number
    userLevel?: number
    ownedItemIds?: string[]
    dominantCategories?: Array<'study' | 'sports' | 'explorer' | 'coding' | 'general'>
    useMockIfEmpty?: boolean
  } = { useMockIfEmpty: true }) =>
    withBrowserFallback(
      () => aiPipelineRequest<WardrobeStylistResponse>('/v1/recommendations/wardrobe-stylist', input, 'POST'),
      () => aiLocalFallback.requestWardrobeStylist()
    ),

  requestAlarmCoach: (input: {
    morningQuestTitle?: string
    useMockIfEmpty?: boolean
  } = { useMockIfEmpty: true }) =>
    withBrowserFallback(
      () => aiPipelineRequest<AlarmCoachResponse>('/v1/engagement/alarm-coach', input, 'POST'),
      () => aiLocalFallback.requestAlarmCoach()
    ),

  requestNotificationPlan: (input: {
    userId: string
    localHour: number
    events: Array<{
      id: string
      type: string
      title: string
      body: string
      priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'
      conversationMuted?: boolean
      data?: Record<string, string>
    }>
  }) =>
    withBrowserFallback(
      () => aiPipelineRequest<NotificationPlanResponse>('/v1/notifications/schedule', input, 'POST'),
      () => aiLocalFallback.requestNotificationPlan(input)
    ),

  chatWithFoxAssistant: (input: FoxAssistantChatRequest) =>
    withBrowserFallback(
      () => aiPipelineRequest<FoxAssistantChatResponse>('/v1/assistant/chat', input, 'POST'),
      () => aiLocalFallback.chatWithFoxAssistant(input)
    ),

  verifyTaskProof: (input: ProofVerificationRequest) =>
    withBrowserFallback(
      () => aiPipelineRequest<ProofVerificationResponse>('/v1/proofs/verify', input, 'POST'),
      () => aiLocalFallback.verifyTaskProof(input)
    ),

  generateAlarmMinigame: (input?: {
    miniGameType?: PlayableAlarmMiniGameType
    difficulty?: 'EASY' | 'MEDIUM' | 'HARD'
    morningQuestTitle?: string
    snoozeCount?: number
  }) =>
    withBrowserFallback(
      () => aiPipelineRequest<AlarmMinigameChallenge>('/v1/alarms/minigames/generate', input ?? {}, 'POST'),
      () => aiLocalFallback.generateAlarmMinigame(input)
    ),

  getDailyWakeupAlarm: (input?: { userId?: string; dateKey?: string; alarmTime?: string }) => {
    const params = new URLSearchParams()
    if (input?.userId) params.set('userId', input.userId)
    if (input?.dateKey) params.set('dateKey', input.dateKey)
    if (input?.alarmTime) params.set('alarmTime', input.alarmTime)
    const qs = params.toString()
    return withBrowserFallback(
      () =>
        aiPipelineRequest<DailyWakeupAlarmStatus>(
          `/v1/alarms/daily-wakeup${qs ? `?${qs}` : ''}`,
          undefined,
          'GET'
        ),
      () => aiLocalFallback.getDailyWakeupAlarm(input)
    )
  },

  completeDailyWakeupAlarm: (input?: { userId?: string; dateKey?: string }) =>
    withBrowserFallback(
      () =>
        aiPipelineRequest<DailyWakeupAlarmStatus>(
          '/v1/alarms/daily-wakeup/complete',
          input ?? {},
          'POST'
        ),
      () => aiLocalFallback.completeDailyWakeupAlarm(input)
    ),

  refineRoadmap: (input: CreateAiPlanRequest & { feedback: string }) =>
    withBrowserFallback(
      () => aiPipelineRequest<GeneratedAiPlanPayload>('/v1/roadmaps/refine', input, 'POST'),
      () => aiLocalFallback.previewPlan(input)
    ),

  requestDailyReflection: (input: DailyReflectionRequest) =>
    withBrowserFallback(
      () => aiPipelineRequest<DailyReflectionResponse>('/v1/reflections/daily-summary', input, 'POST'),
      () => aiLocalFallback.requestDailyReflection(input)
    ),

  requestFriendSuggestionsPreview: () =>
    aiPipelineRequest<FriendSuggestionsResponse>('/v1/social/friend-suggestions-preview', {}, 'POST'),

  requestMemoriesCollagePreview: (
    collageMode: 'FRIENDS_SOCIAL' | 'PERSONAL_PRIVATE' = 'FRIENDS_SOCIAL',
    extraPhotos: Array<{
      postId: string
      mediaId: string
      authorId: string
      authorName: string
      visibility: 'PRIVATE' | 'FRIENDS'
      imageUrl?: string
      caption?: string
      questTitle?: string
      isFriendWithViewer?: boolean
    }> = []
  ) =>
    aiPipelineRequest<MemoriesCollageResponse>(
      '/v1/social/memories-collage-preview',
      {
        collageMode,
        photos: extraPhotos.length > 0 ? extraPhotos : undefined,
        useMockIfEmpty: true
      },
      'POST'
    ),

  evaluateSocialProofPeerReview: (input: {
    postId: string
    questTitle: string
    authorName?: string
    legitVotes: number
    flagVotes: number
    currentStreak?: number
  }) =>
    aiPipelineRequest<SocialProofReviewResponse>('/v1/social/proof-review-preview', input, 'POST'),

  requestChallengeStreakRescue: (input: {
    userName?: string
    partnerName?: string
    challengeTitle?: string
    currentStreak?: number
    freezeCount?: number
    userCompletedToday?: boolean
    partnerCompletedToday?: boolean
    challengeProgressPercent?: number
    localHour?: number
  }) =>
    aiPipelineRequest<SocialChallengeRescueResponse>('/v1/challenges/streak-rescue', input, 'POST')
}
