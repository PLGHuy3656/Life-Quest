import { apiRequest } from './httpClient'

export interface SocialUserSummary {
  id: string
  username: string
  profile?: {
    displayName?: string | null
    title?: string | null
  } | null
}

export interface SocialPostDto {
  id: string
  userId: string
  postType: string
  visibility: 'PRIVATE' | 'FRIENDS' | 'PUBLIC'
  sourceType?: string | null
  sourceId?: string | null
  caption?: string | null
  mediaUrl?: string | null
  mediaUrls?: string[]
  imageShape?: 'RECTANGLE' | 'SQUARE' | 'CIRCLE' | 'TRIANGLE' | null
  questTitle?: string | null
  media?: {
    id: string
    url: string | null
    mimeType: string
  } | null
  createdAt: string
  user?: SocialUserSummary
  reactions?: Array<{ id: string; userId: string; reactionType: string }>
  _count?: { reactions: number; comments: number }
}

export interface SocialCommentDto {
  id: string
  postId: string
  userId: string
  content: string
  createdAt: string
  user?: SocialUserSummary
}

export interface FriendItemDto {
  id: string
  friendUserId: string
  friendshipId?: string
  username: string
  displayName: string
  profile?: { displayName?: string | null; bio?: string | null; title?: string | null } | null
  gamification?: { level?: number; totalXp?: number } | null
}

export interface ActivityProofItemDto {
  id: string
  scopeType: 'DUO' | 'CHALLENGE'
  scopeId: string
  userId: string
  mediaId: string
  dayKey: string
  caption?: string | null
  createdAt: string
  user?: SocialUserSummary
  media?: { id: string; url: string | null; mimeType: string } | null
}

export interface ActivityProofDayDto {
  dayKey: string
  allSubmitted: boolean
  memberStatuses: Array<{
    userId: string
    username?: string
    displayName?: string
    submitted: boolean
    proofs: ActivityProofItemDto[]
  }>
}

export function normalizeFriendItem(raw: Record<string, unknown>): FriendItemDto {
  const friendUserId = String(raw.friendId || raw.id || raw.userId || '')
  const username = String(raw.username || 'user')
  const profile = (raw.profile as FriendItemDto['profile']) ?? null
  const displayName = profile?.displayName?.trim() || username
  return {
    id: friendUserId,
    friendUserId,
    friendshipId: typeof raw.friendshipId === 'string' ? raw.friendshipId : undefined,
    username,
    displayName,
    profile,
    gamification: {
      level: typeof raw.level === 'number' ? raw.level : (raw.gamification as { level?: number })?.level ?? 1,
      totalXp:
        typeof raw.totalXp === 'number'
          ? raw.totalXp
          : (raw.gamification as { totalXp?: number })?.totalXp ?? 0
    }
  }
}

export interface FriendRequestDto {
  id: string
  requesterId: string
  receiverId: string
  status: string
  createdAt: string
  requester?: SocialUserSummary
  receiver?: SocialUserSummary
}

export interface DuoDto {
  id: string
  createdBy: string
  title?: string | null
  durationDays?: number | null
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'DISBANDED'
  currentStreak: number
  longestStreak: number
  stakeCoins?: number
  winnerUserId?: string | null
  settledAt?: string | null
  activatedAt?: string | null
  pendingStakeCoins?: number | null
  pendingStakeByUserId?: string | null
  createdAt: string
  members?: Array<{
    id: string
    userId: string
    status: string
    user?: SocialUserSummary
  }>
}

export interface ChallengeDto {
  id: string
  creatorId: string
  name: string
  description?: string | null
  conditionType: string
  conditionConfig: Record<string, unknown>
  startAt: string
  endAt: string
  status: 'UPCOMING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
  rewardConfig?: Record<string, unknown> | null
  members?: Array<{
    id: string
    userId: string
    status: string
    progress: number | string
    rank?: number | null
    user?: SocialUserSummary
  }>
}

export const socialApi = {
  getFeed: async (query?: { page?: number; limit?: number }): Promise<SocialPostDto[]> => {
    try {
      const raw = await apiRequest<
        SocialPostDto[] | { posts?: SocialPostDto[]; items?: SocialPostDto[] }
      >('/feed', {
        query: { page: query?.page ?? 1, limit: query?.limit ?? 20 }
      })
      if (Array.isArray(raw)) return raw
      return raw?.posts ?? raw?.items ?? []
    } catch (err) {
      console.error('[socialApi.getFeed] failed:', err)
      throw err
    }
  },

  createPost: (input: {
    postType?: string
    caption?: string
    visibility?: 'PUBLIC' | 'FRIENDS' | 'PRIVATE'
    sourceType?: string | null
    sourceId?: string | null
    mediaIds?: string[]
    imageShape?: 'RECTANGLE' | 'SQUARE' | 'CIRCLE' | 'TRIANGLE'
  }) =>
    apiRequest<SocialPostDto>('/posts', {
      method: 'POST',
      body: input
    }),

  toggleReaction: (postId: string, reactionType = 'LIKE') =>
    apiRequest<{ reacted: boolean; reactionType: string }>(`/posts/${postId}/reactions`, {
      method: 'POST',
      body: { reactionType }
    }),

  getComments: (postId: string, query?: { page?: number; limit?: number }) =>
    apiRequest<SocialCommentDto[]>(`/posts/${postId}/comments`, { query }),

  addComment: (postId: string, content: string) =>
    apiRequest<SocialCommentDto>(`/posts/${postId}/comments`, {
      method: 'POST',
      body: { content }
    }),

  forwardPost: (postId: string, input: { conversationId: string; message?: string }) =>
    apiRequest<Record<string, unknown>>(`/posts/${postId}/forward`, {
      method: 'POST',
      body: input
    }),

  reportPost: (postId: string, input: { reason: string; description?: string }) =>
    apiRequest<{ id: string; flagged: boolean; uniqueReportCount: number }>(
      `/posts/${postId}/report`,
      {
        method: 'POST',
        body: input
      }
    ),

  // Friends & Pokes
  getFriends: async (): Promise<FriendItemDto[]> => {
    const rawList = await apiRequest<Array<Record<string, unknown>>>('/friends')
    return (Array.isArray(rawList) ? rawList : [])
      .map(normalizeFriendItem)
      .filter((f) => Boolean(f.friendUserId))
  },
  searchUsers: (q: string) => apiRequest<SocialUserSummary[]>('/friends/search', { query: { q } }),
  getFriendRequests: () => apiRequest<FriendRequestDto[]>('/friend-requests'),
  sendFriendRequest: (receiverId: string) =>
    apiRequest<FriendRequestDto>('/friend-requests', {
      method: 'POST',
      body: { receiverId }
    }),
  acceptFriendRequest: (requestId: string) =>
    apiRequest<FriendRequestDto>(`/friend-requests/${requestId}/accept`, { method: 'POST' }),
  declineFriendRequest: (requestId: string) =>
    apiRequest<FriendRequestDto>(`/friend-requests/${requestId}/reject`, { method: 'POST' }),
  removeFriend: (friendId: string) =>
    apiRequest<{ message: string }>(`/friends/${friendId}`, { method: 'DELETE' }),
  blockUser: (targetUserId: string) =>
    apiRequest<{ message: string }>(`/friends/${targetUserId}/block`, { method: 'POST' }),
  sendPoke: (receiverId: string) =>
    apiRequest<Record<string, unknown>>('/pokes', {
      method: 'POST',
      body: { receiverId }
    }),

  // Duos
  getDuos: () => apiRequest<DuoDto[]>('/duos'),
  getDuoById: (duoId: string) => apiRequest<DuoDto>(`/duos/${duoId}`),
  createDuo: (partnerId: string, title?: string, durationDays?: number, stakeCoins?: number) =>
    apiRequest<DuoDto>('/duos', {
      method: 'POST',
      body: {
        partnerId,
        ...(title ? { title } : {}),
        ...(durationDays ? { durationDays } : {}),
        ...(typeof stakeCoins === 'number' ? { stakeCoins } : {})
      }
    }),
  acceptDuo: (duoId: string, memberId: string) =>
    apiRequest<DuoDto>(`/duos/${duoId}/invitations/${memberId}/accept`, { method: 'POST' }),
  declineDuo: (duoId: string, memberId: string) =>
    apiRequest<{ success: boolean; message: string }>(
      `/duos/${duoId}/invitations/${memberId}/reject`,
      { method: 'POST' }
    ),
  leaveDuo: (duoId: string) =>
    apiRequest<{ success: boolean; message: string }>(`/duos/${duoId}/leave`, { method: 'POST' }),
  settleDuo: (duoId: string) =>
    apiRequest<{
      duoId: string
      settled: boolean
      status: string
      winnerUserId: string | null
      stakeCoins: number
      potCoins: number
      settledAt: string
    }>(`/duos/${duoId}/settle`, { method: 'POST' }),
  proposeDuoWager: (duoId: string, stakeCoins: number) =>
    apiRequest<DuoDto>(`/duos/${duoId}/wager/propose`, {
      method: 'POST',
      body: { stakeCoins }
    }),
  respondDuoWager: (duoId: string, accept: boolean) =>
    apiRequest<DuoDto>(`/duos/${duoId}/wager/respond`, {
      method: 'POST',
      body: { accept }
    }),
  claimGroupInvite: (input: { messageId: string; conversationId?: string }) =>
    apiRequest<DuoDto>('/duos/claim-group-invite', {
      method: 'POST',
      body: input
    }),

  // Challenges
  getChallenges: () => apiRequest<ChallengeDto[]>('/challenges'),
  createChallenge: (input: {
    name: string
    description?: string
    conditionType: string
    conditionConfig: Record<string, unknown>
    startAt: string
    endAt: string
    rewardConfig?: Record<string, unknown>
  }) =>
    apiRequest<ChallengeDto>('/challenges', {
      method: 'POST',
      body: input
    }),
  inviteToChallenge: (challengeId: string, targetUserId: string) =>
    apiRequest<Record<string, unknown>>(
      `/challenges/${challengeId}/members/${targetUserId}/invite`,
      {
        method: 'POST'
      }
    ),
  acceptChallenge: (challengeId: string) =>
    apiRequest<Record<string, unknown>>(`/challenges/${challengeId}/accept`, { method: 'POST' }),
  declineChallenge: (challengeId: string) =>
    apiRequest<{ success: boolean; message: string }>(`/challenges/${challengeId}/decline`, {
      method: 'POST'
    }),
  joinChallenge: (challengeId: string) =>
    apiRequest<Record<string, unknown>>(`/challenges/${challengeId}/join`, { method: 'POST' }),
  getChallengeLeaderboard: (challengeId: string) =>
    apiRequest<Array<{ userId: string; progress: number; rank: number; user?: SocialUserSummary }>>(
      `/challenges/${challengeId}/leaderboard`
    ),
  submitDuoProof: (duoId: string, input: { mediaId: string; caption?: string }) =>
    apiRequest<{
      proof: ActivityProofItemDto
      duoId: string
      currentStreak: number
      longestStreak: number
      todayKey: string
      proofsByDay: ActivityProofDayDto[]
    }>(`/duos/${duoId}/proofs`, {
      method: 'POST',
      body: input
    }),
  getDuoProofs: (duoId: string) =>
    apiRequest<{
      duoId: string
      currentStreak: number
      longestStreak: number
      todayKey: string
      proofsByDay: ActivityProofDayDto[]
    }>(`/duos/${duoId}/proofs`),
  submitChallengeProof: (challengeId: string, input: { mediaId: string; caption?: string }) =>
    apiRequest<{
      proof: ActivityProofItemDto
      challengeId: string
      todayKey: string
      proofsByDay: ActivityProofDayDto[]
    }>(`/challenges/${challengeId}/proofs`, {
      method: 'POST',
      body: input
    }),
  getChallengeProofs: (challengeId: string) =>
    apiRequest<{
      challengeId: string
      todayKey: string
      proofsByDay: ActivityProofDayDto[]
    }>(`/challenges/${challengeId}/proofs`),

  // Notifications
  getNotifications: (query?: { page?: number; limit?: number; unreadOnly?: boolean }) =>
    apiRequest<{ notifications: Array<Record<string, unknown>>; unreadCount: number }>(
      '/notifications',
      { query }
    ),
  markAllNotificationsRead: () =>
    apiRequest<{ success: boolean }>('/notifications/read-all', { method: 'PATCH' })
}
