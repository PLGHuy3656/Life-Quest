import { apiRequest } from './httpClient'

export interface FriendUserSummary {
  id: string
  username: string
  profile: {
    displayName?: string | null
    title?: string | null
    avatarUrl?: string | null
  } | null
  gamification?: { level: number; totalXp?: string | number } | null
}

export interface FriendshipRequest {
  id: string
  requesterId: string
  receiverId: string
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'BLOCKED'
  createdAt: string
  acceptedAt: string | null
  blockedAt: string | null
  requester?: FriendUserSummary
  receiver?: FriendUserSummary
}

export interface FriendRecord {
  friendshipId: string
  friendId: string
  username: string
  profile: FriendUserSummary['profile']
  level: number
  totalXp: number
  since: string | null
}

export interface BlockedUserRecord {
  friendshipId: string
  blockedUserId: string
  username: string
  profile: FriendUserSummary['profile']
  level: number
  blockedAt: string
}

export type FriendSearchResult = FriendUserSummary

export const friendsApi = {
  listFriends: () => apiRequest<FriendRecord[]>('/friends', { method: 'GET' }),
  search: (query: string) =>
    apiRequest<FriendSearchResult[]>('/friends/search', { method: 'GET', query: { q: query } }),
  listBlocked: () => apiRequest<BlockedUserRecord[]>('/friends/blocked', { method: 'GET' }),
  listRequests: (type: 'incoming' | 'outgoing') =>
    apiRequest<FriendshipRequest[]>('/friend-requests', { method: 'GET', query: { type } }),
  sendRequest: (receiverId: string) =>
    apiRequest<FriendshipRequest>('/friend-requests', { method: 'POST', body: { receiverId } }),
  acceptRequest: (requestId: string) =>
    apiRequest<FriendshipRequest>(`/friend-requests/${requestId}/accept`, { method: 'POST' }),
  rejectRequest: (requestId: string) =>
    apiRequest<FriendshipRequest>(`/friend-requests/${requestId}/reject`, { method: 'POST' }),
  cancelRequest: (requestId: string) =>
    apiRequest<{ id: string; status: 'CANCELLED' }>(`/friend-requests/${requestId}`, { method: 'DELETE' }),
  removeFriend: (friendId: string) =>
    apiRequest<{ success: boolean; message: string }>(`/friends/${friendId}`, { method: 'DELETE' }),
  blockUser: (friendId: string) =>
    apiRequest<FriendshipRequest>(`/friends/${friendId}/block`, { method: 'POST' }),
  unblockUser: (friendId: string) =>
    apiRequest<FriendshipRequest>(`/friends/${friendId}/unblock`, { method: 'POST' }),
  sendPoke: (receiverId: string) =>
    apiRequest<{ id: string; senderId: string; receiverId: string; createdAt: string }>(
      '/pokes',
      { method: 'POST', body: { receiverId } }
    )
}
