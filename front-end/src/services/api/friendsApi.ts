import { apiRequest } from './httpClient'
import type { LiveSocialPost } from './socialApi'

export interface FriendUserProfile {
  avatarUrl?: string | null
  displayName?: string | null
  title?: string | null
  bio?: string | null
}

export interface BlockedFriendRecord {
  friendshipId: string
  blockedUserId: string
  username: string
  profile: FriendUserProfile | null
  level: number
  blockedAt: string | null
}

export interface AcceptedFriendRecord {
  friendshipId: string
  friendId: string
  username: string
  profile: FriendUserProfile | null
  level: number
  totalXp: number
  since: string | null
}

export type SearchRelationshipStatus =
  | 'NONE'
  | 'PENDING_INCOMING'
  | 'PENDING_OUTGOING'
  | 'ACCEPTED'
  | 'DECLINED'

export interface FriendSearchResult {
  id: string
  username: string
  profile: FriendUserProfile | null
  gamification?: { level: number } | null
  friendshipId?: string | null
  relationshipStatus?: SearchRelationshipStatus
}

export interface FriendRequestRecord {
  id: string
  requesterId: string
  receiverId: string
  status: string
  createdAt: string
  requester: {
    id: string
    username: string
    profile: FriendUserProfile | null
  }
  receiver: {
    id: string
    username: string
    profile: FriendUserProfile | null
  }
}

export interface LiveFriendProfile {
  id: string
  username: string
  joinedAt: string
  relationshipStatus: 'SELF' | 'ACCEPTED' | 'PENDING_INCOMING' | 'PENDING_OUTGOING' | 'NONE'
  friendshipId: string | null
  since: string | null
  privacyMode: 'PUBLIC' | 'FRIENDS' | 'PRIVATE'
  canViewPosts: boolean
  profile: {
    displayName: string
    bio: string | null
    title: string | null
    avatarUrl: string | null
  }
  stats: {
    level: number | null
    friendCount: number | null
    postCount: number
  }
  posts: LiveSocialPost[]
}

export const friendsApi = {
  getFriendProfile: (friendId: string) =>
    apiRequest<LiveFriendProfile>(`/friends/${friendId}/profile`, { method: 'GET' }),

  async listFriends(): Promise<AcceptedFriendRecord[]> {
    const data = await apiRequest<unknown>('/friends', { method: 'GET' })
    return Array.isArray(data) ? (data as AcceptedFriendRecord[]) : []
  },

  async searchUsers(queryText: string): Promise<FriendSearchResult[]> {
    const trimmed = queryText.trim()
    if (!trimmed) return []
    const data = await apiRequest<unknown>('/friends/search', {
      method: 'GET',
      query: { q: trimmed }
    })
    return Array.isArray(data) ? (data as FriendSearchResult[]) : []
  },

  async listRequests(type: 'incoming' | 'outgoing'): Promise<FriendRequestRecord[]> {
    const data = await apiRequest<unknown>('/friend-requests', {
      method: 'GET',
      query: { type }
    })
    return Array.isArray(data) ? (data as FriendRequestRecord[]) : []
  },

  async sendRequest(receiverId: string): Promise<{ id: string; status: string }> {
    return apiRequest<{ id: string; status: string }>('/friend-requests', {
      method: 'POST',
      body: { receiverId }
    })
  },

  async acceptRequest(requestId: string): Promise<{ id: string; status: string }> {
    return apiRequest<{ id: string; status: string }>(`/friend-requests/${requestId}/accept`, {
      method: 'POST'
    })
  },

  async rejectRequest(requestId: string): Promise<{ id: string; status: string }> {
    return apiRequest<{ id: string; status: string }>(`/friend-requests/${requestId}/reject`, {
      method: 'POST'
    })
  },

  async removeFriend(friendId: string): Promise<{ success: boolean; message: string }> {
    return apiRequest<{ success: boolean; message: string }>(`/friends/${friendId}`, {
      method: 'DELETE'
    })
  },

  async blockUser(friendId: string): Promise<{ id: string; status: string }> {
    return apiRequest<{ id: string; status: string }>(`/friends/${friendId}/block`, {
      method: 'POST'
    })
  },

  listBlocked: () => apiRequest<BlockedFriendRecord[]>('/friends/blocked', { method: 'GET' }),

  cancelRequest: (requestId: string) =>
    apiRequest<{ id: string; status: 'CANCELLED' }>(`/friend-requests/${requestId}`, { method: 'DELETE' }),

  unblockUser: (userId: string) =>
    apiRequest<{ id: string; status: 'DECLINED' }>(`/friends/${userId}/unblock`, { method: 'POST' }),

  async sendPoke(receiverId: string): Promise<{ id: string; createdAt: string }> {
    return apiRequest<{ id: string; createdAt: string }>('/pokes', {
      method: 'POST',
      body: { receiverId }
    })
  }
}
