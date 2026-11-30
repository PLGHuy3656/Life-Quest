import type { DialogueEmotion } from '@/features/mascot/dialogue/types'
import type { QuestType } from './domain'

export type PlanLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
export type AiDataSource = 'LIVE' | 'MOCK' | 'HYBRID' | 'PREVIEW'

export interface AiScheduleSuggestion {
  scheduleType: 'ONE_TIME' | 'RECURRING'
  timeOfDay: string
  daysOfWeek?: number[]
}

export interface AiPlanQuestDraft {
  title: string
  description: string
  priority: number
  type: QuestType
  estimatedDurationSeconds: number
  xpReward: number
  coinReward: number
  scheduleSuggestion?: AiScheduleSuggestion
}

export interface AiPlanMilestoneDraft {
  title: string
  description?: string
  position: number
  quests: AiPlanQuestDraft[]
}

export interface GeneratedAiPlanPayload {
  title: string
  category: string
  timeframeDays: number
  dailyAvailableMinutes: number
  level?: PlanLevel
  feedbackNote?: string
  appliedGoalId?: string
  goal: {
    title: string
    description: string
    durationDays?: number
  }
  milestones: AiPlanMilestoneDraft[]
  generationMeta?: {
    provider: 'gemini' | 'deterministic-fallback'
    model: string
    fallbackUsed: boolean
    tokenUsage?: {
      promptTokens: number
      candidatesTokens: number
      totalTokens: number
    }
  }
}

export interface AiPlanRecord {
  id: string
  userId: string
  input: Record<string, unknown>
  generatedPlan: GeneratedAiPlanPayload
  status: 'DRAFT' | 'ACCEPTED' | 'REJECTED' | 'APPLIED'
  model: string | null
  version: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateAiPlanRequest {
  prompt: string
  durationDays: number
  availableMinutesPerDay: number
  level: PlanLevel
  targetCategory?: string
}

export interface ApplyAiPlanResult {
  goalId: string
  milestoneCount: number
  questCount: number
  scheduleCount: number
}

export type RecommendationType =
  | 'SCHEDULE_OPTIMIZATION'
  | 'QUEST_SUGGESTION'
  | 'CHALLENGE_MATCH'
  | 'REWARD_SUGGESTION'
  | 'PROGRESS_NUDGE'
  | 'COSMETIC_SUGGESTION'
  | 'ALARM_OPTIMIZATION'

export interface RecommendationActionPayload {
  kind:
    | 'RESCHEDULE_QUEST'
    | 'SPLIT_QUEST'
    | 'JOIN_CHALLENGE'
    | 'BUY_STREAK_FREEZE'
    | 'OPEN_NEXT_STEP'
    | 'PREVIEW_OR_BUY_COSMETIC'
    | 'UPDATE_ALARM_MINIGAME'
  questId?: string
  questTitle?: string
  scheduleId?: string
  currentTimeOfDay?: string | null
  recommendedTimeOfDay?: string
  suggestedSubQuests?: Array<{
    title: string
    estimatedDurationSeconds: number
    type: QuestType
  }>
  challengeId?: string
  challengeName?: string
  friendNames?: string[]
  priceCoin?: number
  currentStreak?: number
  coinBalance?: number
  targetRoute?: string
  entityId?: string
  progressPercent?: number
  milestoneStage?: 'HALFWAY_50' | 'SPRINT_80' | 'COMPLETED_100' | 'BEHIND_PACE'
  nextStepTitle?: string
  itemId?: string
  itemNameVi?: string
  slot?: string
  outfitThemeId?: string
  coinGap?: number
  completesOutfitSet?: boolean
  alarmId?: string
  recommendedMiniGame?: string
  recommendedDifficulty?: string
  suggestedAffirmation?: string
}

export interface RecommendationItem {
  id: string
  type: RecommendationType | string
  source: string
  title: string
  reason: string
  priorityScore: number
  expiresAt: string | null
  dataSource: 'LIVE' | 'MOCK'
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED'
  actionPayload: RecommendationActionPayload | null
}

export interface RecommendationAcceptResponse {
  data: RecommendationItem
  executionResult?: {
    mode: 'LIVE' | 'MOCK_SIMULATED' | 'DEEP_LINK' | 'NO_ACTION'
    targetRoute?: string
    summary: string
  }
}

export interface MascotDialogueReply {
  text: string
  emotion: DialogueEmotion
  source: 'AI_PIPELINE'
  toneMode: 'deterministic' | 'gemini'
}

export interface MascotIntentParseResult {
  rawText: string
  suggestedEntity: 'AI_PLAN' | 'TASK' | 'GOAL'
  prompt: string
  durationDays: number
  availableMinutesPerDay: number
  level: PlanLevel
  targetCategory: string
  confidence: number
  foxReply: string
}

export interface ProgressNudgeResponse {
  triggered: boolean
  stage: 'HALFWAY_50' | 'SPRINT_80' | 'COMPLETED_100' | 'BEHIND_PACE' | 'ON_TRACK'
  progressPercent: number
  foxMessage: string
  emotion: DialogueEmotion
  nextActionLabel: string
  pushPayload: {
    type: string
    title: string
    body: string
    priority: 'LOW' | 'NORMAL' | 'HIGH'
    data: Record<string, string>
  }
  suggestGroupShare: boolean
}

export interface CosmeticSuggestionItem {
  itemId: string
  displayNameVi: string
  slot: string
  outfitThemeId: string
  outfitThemeVi: string
  priceCoin: number
  coinGap: number
  canAffordNow: boolean
  completesOutfitSet: boolean
  score: number
  reason: string
  targetRoute: string
}

export interface WardrobeStylistResponse {
  dominantTheme: string
  coinBalance: number
  dataSource: 'LIVE' | 'MOCK'
  foxSummary: string
  suggestions: CosmeticSuggestionItem[]
}

export interface AlarmCoachResponse {
  dataSource: 'LIVE' | 'MOCK'
  alarmId: string
  timeOfDay: string
  onTimeRatePercent: number
  avgSnoozeCount: number
  missedCount: number
  currentMiniGame: string
  currentDifficulty: string
  recommendedMiniGame: string
  recommendedDifficulty: string
  recommendedMaxSnooze: number
  suggestedAffirmation: string
  reason: string
  foxAdvice: string
}

export interface NotificationPlanResponse {
  userId: string
  inQuietHours: boolean
  sendNowCount: number
  deferredCount: number
  suppressedCount: number
  items: Array<{
    id: string
    type: string
    decision: 'SEND_NOW' | 'DEFER_UNTIL_MORNING' | 'SUPPRESS_MUTED' | 'DEDUP_DROPPED'
    scheduledLabel: string
    reason: string
    fcmPayload?: {
      notification: { title: string; body: string }
      data: Record<string, string>
    }
  }>
}

export type GroupAssistMode =
  | 'STREAK_RISK_NUDGE'
  | 'SHARED_PLAN_SUMMARY'
  | 'CHALLENGE_INVITE'

export interface GroupAssistMessagePayload {
  conversationId: string
  mode: GroupAssistMode
  messageKind: 'STREAK_NOTICE' | 'QUEST_INVITE' | 'TEXT'
  content: string
  metadata: Record<string, unknown>
  targetPendingUserIds: string[]
  membersNeededToSaveStreak?: number
  currentCompletionPercent?: number
  dataSource: 'LIVE' | 'MOCK'
}

export interface GroupAssistResponse {
  persistedEventId: string
  messagePayload: GroupAssistMessagePayload
  dataSource: 'LIVE' | 'MOCK'
  contractNote: string
}

export interface FoxChatHistoryTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface FoxSuggestedAction {
  id: string
  label: string
  actionType:
    | 'OPEN_ROADMAP_STUDIO'
    | 'OPEN_WARDROBE_STYLIST'
    | 'LAUNCH_ALARM_MINIGAME'
    | 'OPEN_NOTIFICATION_CENTER'
    | 'OPEN_WORK_HUB'
  payload?: Record<string, unknown>
}

export type FoxPersonaStyle = 'WARM_COACH' | 'PLAYFUL_BUDDY' | 'STRICT_MENTOR'

export interface FoxAssistantChatRequest {
  message: string
  personaStyle?: FoxPersonaStyle
  history?: FoxChatHistoryTurn[]
  userContext?: {
    userName?: string
    completedToday?: number
    totalToday?: number
    coinBalance?: number
    currentStreak?: number
    ownedCosmeticIds?: string[]
    pendingQuestTitles?: string[]
  }
}

export interface FoxAssistantChatResponse {
  agent: 'fox-assistant'
  reply: string
  emotion: DialogueEmotion
  scope: 'IN_DOMAIN' | 'OUT_OF_DOMAIN'
  intent: string
  provider: 'gemini' | 'lifequest-knowledge-engine'
  suggestedActions: FoxSuggestedAction[]
}

export type PlayableAlarmMiniGameType = 'MATH' | 'MEMORY_SEQUENCE' | 'TYPING' | 'QUICK_TAP'

export interface AlarmMinigameChallenge {
  agent: 'alarm-coach'
  challengeId: string
  miniGameType: PlayableAlarmMiniGameType
  difficulty: 'EASY' | 'MEDIUM' | 'HARD'
  title: string
  instruction: string
  affirmation: string
  foxPrompt: string
  rewardXp: number
  rewardCoin: number
  mathProblems?: Array<{ expression: string; answer: number }>
  memorySequence?: string[]
  memoryPalette?: Array<{ id: string; label: string; emoji: string }>
  typingTarget?: string
  quickTapTargetCount?: number
  quickTapTimeLimitSeconds?: number
}

export interface DailyWakeupAlarmStatus {
  agent: 'alarm-coach'
  dateKey: string
  alarmTime: string
  questTitle: string
  completedToday: boolean
  completedAt: string | null
  lastPlayedMiniGameType: PlayableAlarmMiniGameType | null
  todayChallenge: AlarmMinigameChallenge
}

export type ProofVerdict = 'APPROVED' | 'NEEDS_REVIEW' | 'REJECTED'
export type ProofShareTarget = 'PRIVATE_JOURNAL' | 'GROUP_CHAT' | 'SOCIAL_FEED'

export interface ProofVerificationRequest {
  questId: string
  questTitle: string
  questDescription?: string
  userNote?: string
  fileName?: string
  imageMimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'
  imageBase64: string
  userName?: string
}

export interface ProofQualityRubric {
  relevanceScore: number
  authenticityScore: number
  effortScore: number
  clarityScore: number
  overallScore: number
}

export interface ProofVerificationResponse {
  questId: string
  verified: boolean
  verdict: ProofVerdict
  qualityBadge?: 'EXCELLENT' | 'VERIFIED' | 'NEEDS_RETRY' | 'REJECTED'
  confidenceScore: number
  bonusXp?: number
  duplicateDetected?: boolean
  qualityRubric?: ProofQualityRubric
  detectedObjects: string[]
  reason: string
  foxReaction: string
  suggestedCaption: string
  recommendedShareTargets: ProofShareTarget[]
  provider: 'gemini-vision' | 'semantic-fallback'
}

export interface DailyReflectionRequest {
  userName?: string
  personaStyle?: FoxPersonaStyle
  mood?: 'GREAT' | 'GOOD' | 'OKAY' | 'TIRED' | 'STRESSED'
  completedCount: number
  totalCount: number
  verifiedProofCount?: number
  currentStreak?: number
}

export interface DailyReflectionResponse {
  headline: string
  summary: string
  highlightOfDay: string
  tomorrowTip: string
  foxSignOff: string
  completionPercent: number
  personaStyle: FoxPersonaStyle
  provider: 'gemini' | 'reflection-engine'
}

export interface FriendSuggestionItem {
  userId: string
  username: string
  displayName: string
  avatarInitials: string
  level: number
  currentStreak: number
  matchScore: number
  mutualFriendsCount: number
  sharedTopics: string[]
  matchTags: string[]
  foxReason: string
  suggestedIcebreaker: string
}

export interface FriendSuggestionsResponse {
  userId: string
  totalEvaluated: number
  totalExcluded: number
  dataSource: 'LIVE' | 'MOCK'
  foxSummary: string
  suggestions: FriendSuggestionItem[]
}

export interface MemoriesCollageResponse {
  eligible: boolean
  skipReason?: string
  collageMode: 'FRIENDS_SOCIAL' | 'PERSONAL_PRIVATE'
  outputVisibility: 'PRIVATE' | 'FRIENDS'
  templateId: string
  allParticipantsAreFriends: boolean
  title: string
  subtitle: string
  participantNames: string[]
  includedPostIds: string[]
  excludedPhotos: Array<{ postId: string; authorId: string; reason: string }>
  canvas: { width: number; height: number; totalSlots: number; filledSlots: number }
  suggestedCaption: string
  foxNote: string
  svgMarkup: string | null
  svgDataUri: string | null
}

export interface SocialChallengeRescueResponse {
  riskLevel: 'SAFE' | 'AT_RISK' | 'CRITICAL'
  recommendedAction: 'POKE_PARTNER' | 'QUICK_RESCUE_QUEST' | 'USE_STREAK_FREEZE' | 'CELEBRATE_AND_COLLAGE'
  currentStreak: number
  freezeCount: number
  challengeTitle: string
  partnerName: string
  pokeMessage: string
  quickRescueQuest: { title: string; estimatedMinutes: number; xpReward: number; coinReward: number }
  shouldOfferFreeze: boolean
  shouldTriggerMemoriesCollage: boolean
  mascotCue: {
    emotion: DialogueEmotion
    animationTrigger: 'CELEBRATE_CHALLENGE' | 'POKE_NUDGE' | 'URGENT_ALERT' | 'ENCOURAGE_RESCUE'
  }
  gamificationBonus: {
    duoMultiplier: number
    bonusXp: number
    bonusCoin: number
    socialTierBadge: string
    nextTierHint: string
    rivalryAlert?: string
    wagerPool?: {
      entryCoin: number
      totalPoolCoin: number
      potentialPayoutCoin: number
    }
  }
  foxAdvice: string
}

export interface SocialProofReviewResponse {
  postId: string
  status: 'PENDING_COMMUNITY' | 'COMMUNITY_VERIFIED' | 'REMOVED_INVALID'
  xpDelta: number
  streakDelta: number
  shouldRemovePost: boolean
  badgeLabel: string
  foxMessage: string
}
