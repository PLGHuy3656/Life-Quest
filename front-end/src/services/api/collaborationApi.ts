import { apiRequest } from './httpClient'

export interface SocialStreakSummaryDto {
  conversationId: string
  conversationType: 'DIRECT' | 'GROUP'
  timezone: string
  businessDay: string
  status: 'FORMING' | 'ACTIVE' | 'LOST'
  formationDays: number
  formationTarget: number
  currentStreak: number
  longestStreak: number
  lastQualifiedDay: string | null
  lostAt: string | null
  eligibleMemberCount: number
  requiredContributors: number
  todayContributorCount: number
  remainingContributors: number
  todayQualified: boolean
  todayContributedByMe: boolean
  todayContributorUserIds: string[]
  pendingToday: boolean
}

export interface ShareableActivitiesDto {
  businessDay: string
  timezone: string
  tasks: Array<{ id: string; title: string; kind: 'TASK'; status: string; priority: string; dueAt: string | null }>
  habits: Array<{ id: string; title: string; kind: 'HABIT'; status: string; priority: string; dueAt: string | null }>
  quests: Array<{ id: string; title: string; status: string; progress: number }>
  completedActivities: Array<{
    executionId: string
    questId: string
    title: string
    activityKind: 'TASK' | 'HABIT'
    completedAt: string
    businessDay: string
    streakEligible: boolean
    ineligibleReason: string | null
    hasProof: boolean
    proofMediaId: string | null
  }>
}

export interface ActivityCardDto {
  messageId?: string
  refType: 'TASK' | 'HABIT' | 'QUEST' | 'COMPLETED_EXECUTION' | 'COLLABORATION' | 'CHALLENGE' | 'GROUP_QUEST'
  refId: string
  unavailable: boolean
  title?: string
  status?: string
  priority?: string
  dueAt?: string | null
  progress?: number
  questId?: string
  goalId?: string
  activityKind?: 'TASK' | 'HABIT'
  completedAt?: string | null
  proofMediaId?: string | null
  proofUrl?: string | null
  mode?: 'DUO' | 'GROUP'
  description?: string | null
  outcome?: string | null
  winnerUserId?: string | null
  targetCount?: number
  startAt?: string
  endAt?: string
  ownerId?: string
  myStatus?: string | null
  canRespond?: boolean
  canCancel?: boolean
  totalCompletedCount?: number
  participants?: Array<{ userId: string; role: string; status: string; completedCount: number }>
  members?: Array<{ userId: string; status: string; progress: number; rank: number | null }>
}

export interface HubUserDto {
  userId: string
  username: string
  displayName: string
  avatarUrl: string | null
}

export interface WorkHubCollaborationDto {
  collaborations: Array<{
    id: string
    conversationId: string
    conversationType: 'DIRECT' | 'GROUP'
    conversationName: string | null
    title: string
    activityKind: 'TASK' | 'HABIT'
    hasRecurringSchedule?: boolean
    status: string
    ownerId: string
    sourceQuestId: string
    myRole: string
    myStatus: string
    myParticipantQuestId: string | null
    myCompletedCount: number
    totalCompletedCount: number
    canRespond: boolean
    canCancel: boolean
    participants: Array<HubUserDto & { role: string; status: string; completedCount: number }>
    updatedAt: string
  }>
  challenges: Array<{
    id: string
    conversationId: string | null
    conversationType: 'DIRECT' | 'GROUP'
    conversationName: string | null
    mode: 'DUO' | 'GROUP'
    title: string
    description: string | null
    status: string
    outcome: string | null
    winnerUserId: string | null
    creatorId: string
    sourceQuestId?: string | null
    hasRecurringSchedule?: boolean
    targetCount: number
    startAt: string
    endAt: string
    remainingMs: number
    myStatus: string
    myParticipantQuestId: string | null
    myProgress: number
    canRespond: boolean
    canCancel: boolean
    canFinalize: boolean
    members: Array<HubUserDto & { status: string; progress: number; rank: number | null }>
    updatedAt: string
  }>
  groupQuests: Array<{
    id: string
    conversationId: string
    conversationType?: 'DIRECT' | 'GROUP'
    conversationName: string
    goalId: string
    ownerId: string
    ownerDisplayName?: string
    ownerUsername?: string
    title: string
    description?: string | null
    goalStatus?: string
    startDate?: string
    dueDate?: string
    milestoneCount?: number
    authorizedTaskCount?: number
    status: string
    myRole: string
    myStatus: string
    myParticipantQuestId: string | null
    myCompletedCount: number
    totalCompletedCount: number
    canRespond: boolean
    participants: Array<HubUserDto & { role: string; status: string; completedCount: number }>
    updatedAt: string
  }>
  excludedFromPersonalTasksQuestIds?: string[]
}

export interface ChallengeDailyDayDto {
  businessDay: string
  state: 'COMPLETED' | 'TODAY_PENDING' | 'FUTURE' | 'MISSED' | 'ENDED' | 'INCOMPLETE'
  executionId: string | null
  completedAt: string | null
  proofMediaId: string | null
  proofUrl: string | null
}

export interface ChallengeDailyDetailDto {
  id: string
  conversationId: string | null
  mode: 'DUO' | 'GROUP'
  title: string
  description: string | null
  status: string
  outcome: string | null
  winnerUserId: string | null
  creatorId: string
  targetCount: number
  startAt: string
  endAt: string
  remainingMs: number
  timezone: string
  todayBusinessDay: string
  eligibleDayCount: number
  myStatus: string
  myParticipantQuestId: string | null
  myScheduleId: string | null
  myProgress: number
  canCompleteToday: boolean
  days: ChallengeDailyDayDto[]
  history: ChallengeDailyDayDto[]
  leaderboard: Array<HubUserDto & { status: string; progress: number; targetCount: number; rank: number | null; completedToday: boolean }>
}

export interface SharedGoalTaskDto {
  id: string
  userId: string
  goalId: string | null
  milestoneId: string | null
  title: string
  description: string | null
  type: 'SIMPLE' | 'QUANTITY' | 'DURATION' | 'PROGRESS' | 'FOCUS'
  status: 'ACTIVE' | 'ARCHIVED'
  priority: number
  xpReward: number
  coinReward: number
  dueAt: string | null
  startAt: string | null
  completedAt: string | null
  completedByUserId: string | null
  assigneeUserId: string | null
  assignedAt: string | null
  assignee: HubUserDto | null
  isCompleted: boolean
  canExecute: boolean
  myProofUrl: string | null
  proofRequirement: 'NONE' | 'OPTIONAL' | 'REQUIRED'
  createdAt: string
  updatedAt: string
}

export interface AuthorizedSharedGoalDto {
  isOwner: boolean
  permissions?: {
    role: 'OWNER' | 'MANAGER' | 'MEMBER'
    canRead: boolean
    canManageStructure: boolean
    canAssignTasks: boolean
    canManageRoles: boolean
    canTransferOwnership: boolean
    canInvite: boolean
    canArchiveGoal: boolean
  }
  questProgress?: {
    completedTasks: number
    totalTasks: number
    percentage: number
  }
  goal: {
    id: string
    userId: string
    title: string
    description: string | null
    status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ARCHIVED'
    startDate: string
    dueDate: string
    createdAt: string
    updatedAt: string
    ownerDisplayName: string
    ownerUsername: string
  }
  milestones: Array<{
    id: string
    goalId: string
    title: string
    description: string | null
    position: number
    status: 'PENDING' | 'ACTIVE' | 'COMPLETED'
    totalTasks?: number
    completedTasks?: number
    percentage?: number
    createdAt: string
    updatedAt: string
  }>
  sharedTasks?: SharedGoalTaskDto[]
  groupQuests: Array<{
    id: string
    conversationId: string
    conversationType: 'DIRECT' | 'GROUP'
    conversationName: string
    goalId: string
    ownerId: string
    title: string
    status: string
    myRole: string
    myStatus: string
    myParticipantQuestId: string | null
    myCompletedCount: number
    totalCompletedCount: number
    totalTaskCount?: number
    participants: Array<HubUserDto & {
      role: string
      status: string
      completedCount: number
      assignedCount?: number
      completedAssignedCount?: number
      percentage?: number
    }>
  }>
  myTasks: SharedGoalTaskDto[]
}

export interface AuthorizedSharedDetailDto {
  messageId: string
  conversationId: string
  refType: 'TASK' | 'HABIT' | 'QUEST' | 'COMPLETED_EXECUTION' | 'COLLABORATION' | 'CHALLENGE' | 'GROUP_QUEST'
  refId: string
  sharedAt: string
  sender: { userId: string; username: string; displayName: string }
  isOwner: boolean
  ownerRoute?: string | null
  title: string
  description?: string | null
  status?: string
  priority?: number
  dueAt?: string | null
  startDate?: string
  dueDate?: string
  isHabit?: boolean
  activityKind?: 'TASK' | 'HABIT'
  completedAt?: string | null
  proofUrl?: string | null
  milestones?: Array<{ id: string; title: string; position: number; status: string }>
  mode?: 'DUO' | 'GROUP'
  outcome?: string | null
  targetCount?: number
  startAt?: string
  endAt?: string
  myStatus?: string | null
  myParticipantQuestId?: string | null
  totalCompletedCount?: number
  participants?: Array<HubUserDto & { role: string; status: string; completedCount: number }>
  members?: Array<HubUserDto & { status: string; progress: number; rank: number | null }>
}

export const collaborationApi = {
  listShareable: () => apiRequest<ShareableActivitiesDto>('/collaboration/shareable'),
  getHub: () => apiRequest<WorkHubCollaborationDto>('/collaboration/hub'),
  getSharedDetail: (messageId: string) =>
    apiRequest<AuthorizedSharedDetailDto>(`/collaboration/shared-detail?messageId=${encodeURIComponent(messageId)}`),
  getSharedGoal: (goalId: string) =>
    apiRequest<AuthorizedSharedGoalDto>(`/collaboration/shared-goal/${encodeURIComponent(goalId)}`),

  shareActivity: (payload: {
    conversationId: string
    refType: 'TASK' | 'HABIT' | 'QUEST' | 'COMPLETED_EXECUTION'
    refId: string
    content?: string
    clientTempId?: string
    includeProof?: boolean
  }) =>
    apiRequest<{ message: unknown; socialStreak: SocialStreakSummaryDto | null }>('/collaboration/share', {
      method: 'POST',
      body: payload,
    }),

  getConversationStreak: (conversationId: string) =>
    apiRequest<SocialStreakSummaryDto>(`/collaboration/conversations/${conversationId}/streak`),

  createCollaboration: (payload: {
    conversationId: string
    sourceQuestId: string
    inviteeIds: string[]
    clientTempId?: string
  }) => apiRequest<{ collab: unknown; message: unknown }>('/collaboration/invitations', { method: 'POST', body: payload }),

  respondCollaboration: (collaborationId: string, accept: boolean) =>
    apiRequest<unknown>(`/collaboration/invitations/${collaborationId}/respond`, {
      method: 'POST',
      body: { accept },
    }),

  cancelCollaboration: (collaborationId: string) =>
    apiRequest<unknown>(`/collaboration/invitations/${collaborationId}/cancel`, { method: 'POST' }),

  completeCollaboration: (collaborationId: string, executionId: string) =>
    apiRequest<unknown>(`/collaboration/invitations/${collaborationId}/complete`, {
      method: 'POST',
      body: { executionId },
    }),

  createChallenge: (payload: {
    conversationId: string
    mode: 'DUO' | 'GROUP'
    name: string
    description?: string
    sourceQuestId?: string | null
    targetCount?: number
    startAt?: string
    endAt?: string
    inviteeIds?: string[]
    clientTempId?: string
  }) => apiRequest<{ challenge: unknown; message: unknown }>('/collaboration/challenges', { method: 'POST', body: payload }),

  respondChallenge: (challengeId: string, accept: boolean) =>
    apiRequest<unknown>(`/collaboration/challenges/${challengeId}/respond`, {
      method: 'POST',
      body: { accept },
    }),

  progressChallenge: (challengeId: string, executionId: string) =>
    apiRequest<unknown>(`/collaboration/challenges/${challengeId}/progress`, {
      method: 'POST',
      body: { executionId },
    }),

  finalizeChallenge: (challengeId: string) =>
    apiRequest<unknown>(`/collaboration/challenges/${challengeId}/finalize`, { method: 'POST' }),

  cancelChallenge: (challengeId: string) =>
    apiRequest<unknown>(`/collaboration/challenges/${challengeId}/cancel`, { method: 'POST' }),

  getChallengeDetail: (challengeId: string) =>
    apiRequest<ChallengeDailyDetailDto>(`/collaboration/challenges/${encodeURIComponent(challengeId)}/detail`),

  completeChallengeDay: (
    challengeId: string,
    payload: { mediaId: string; businessDay?: string; acknowledgeSimilarProof?: boolean }
  ) =>
    apiRequest<{
      executionId: string
      proofMediaId: string
      businessDay: string
      progress: number
      detail: ChallengeDailyDetailDto
    }>(`/collaboration/challenges/${encodeURIComponent(challengeId)}/complete-day`, {
      method: 'POST',
      body: payload,
    }),

  createGroupQuest: (payload: {
    conversationId: string
    goalId: string
    inviteeIds: string[]
    clientTempId?: string
  }) => apiRequest<{ groupQuest: unknown; message: unknown }>('/collaboration/group-quests', { method: 'POST', body: payload }),

  respondGroupQuest: (groupQuestId: string, accept: boolean) =>
    apiRequest<unknown>(`/collaboration/group-quests/${groupQuestId}/respond`, {
      method: 'POST',
      body: { accept },
    }),

  progressGroupQuest: (groupQuestId: string, executionId: string) =>
    apiRequest<unknown>(`/collaboration/group-quests/${groupQuestId}/progress`, {
      method: 'POST',
      body: { executionId },
    }),

  assignGroupQuestTask: (groupQuestId: string, questId: string, assigneeUserId: string | null) =>
    apiRequest<unknown>(
      `/collaboration/group-quests/${encodeURIComponent(groupQuestId)}/tasks/${encodeURIComponent(questId)}/assign`,
      { method: 'POST', body: { assigneeUserId } }
    ),

  updateGroupQuestMemberRole: (groupQuestId: string, targetUserId: string, role: 'MANAGER' | 'MEMBER') =>
    apiRequest<unknown>(
      `/collaboration/group-quests/${encodeURIComponent(groupQuestId)}/members/${encodeURIComponent(targetUserId)}/role`,
      { method: 'PATCH', body: { role } }
    ),

  removeGroupQuestMember: (groupQuestId: string, targetUserId: string) =>
    apiRequest<unknown>(
      `/collaboration/group-quests/${encodeURIComponent(groupQuestId)}/members/${encodeURIComponent(targetUserId)}`,
      { method: 'DELETE' }
    ),

  leaveGroupQuest: (groupQuestId: string) =>
    apiRequest<unknown>(`/collaboration/group-quests/${encodeURIComponent(groupQuestId)}/leave`, {
      method: 'POST',
    }),

  transferGroupQuestOwnership: (groupQuestId: string, newOwnerUserId: string) =>
    apiRequest<unknown>(`/collaboration/group-quests/${encodeURIComponent(groupQuestId)}/transfer-ownership`, {
      method: 'POST',
      body: { newOwnerUserId },
    }),

  inviteGroupQuestMembers: (groupQuestId: string, inviteeIds: string[]) =>
    apiRequest<unknown>(`/collaboration/group-quests/${encodeURIComponent(groupQuestId)}/invite`, {
      method: 'POST',
      body: { inviteeIds },
    }),
}
