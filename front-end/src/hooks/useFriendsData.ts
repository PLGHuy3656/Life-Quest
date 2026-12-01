import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { friendsApi } from '@/services/api/friendsApi'
import { useAuthStore } from '@/stores/authStore'

export const friendsKeys = {
  all: (userKey: string) => ['friends', userKey] as const,
  blocked: (userKey: string) => ['friends', userKey, 'blocked'] as const,
  list: (userKey: string) => ['friends', userKey, 'list'] as const,
  profile: (userKey: string, friendId: string | null) => ['friends', userKey, 'profile', friendId] as const,
  requests: (userKey: string, type: 'incoming' | 'outgoing') =>
    ['friends', userKey, 'requests', type] as const,
  search: (userKey: string, query: string) => ['friends', userKey, 'search', query] as const
}

function useFriendsAuthScope() {
  const userKey = useAuthStore((s) =>
    s.accessToken.trim() && s.user?.id ? s.user.id : 'guest'
  )
  return { isAuthenticated: userKey !== 'guest', userKey }
}

export function useFriendsQuery() {
  const { isAuthenticated, userKey } = useFriendsAuthScope()
  return useQuery({
    queryKey: friendsKeys.list(userKey),
    queryFn: () => friendsApi.listFriends(),
    enabled: isAuthenticated,
    refetchOnWindowFocus: true,
    retry: false
  })
}

export function useBlockedFriendsQuery() {
  const { isAuthenticated, userKey } = useFriendsAuthScope()
  return useQuery({
    queryKey: friendsKeys.blocked(userKey),
    queryFn: () => friendsApi.listBlocked(),
    enabled: isAuthenticated,
    retry: false
  })
}

export function useFriendRequestsQuery(type: 'incoming' | 'outgoing') {
  const { isAuthenticated, userKey } = useFriendsAuthScope()
  return useQuery({
    queryKey: friendsKeys.requests(userKey, type),
    queryFn: () => friendsApi.listRequests(type),
    enabled: isAuthenticated,
    refetchOnWindowFocus: true,
    retry: false
  })
}

export function useFriendProfileQuery(friendId: string | null) {
  const { isAuthenticated, userKey } = useFriendsAuthScope()
  return useQuery({
    queryKey: friendsKeys.profile(userKey, friendId),
    queryFn: () => friendsApi.getFriendProfile(friendId!),
    enabled: isAuthenticated && Boolean(friendId),
    retry: false
  })
}

export function useFriendSearchQuery(queryText: string) {
  const { isAuthenticated, userKey } = useFriendsAuthScope()
  const trimmed = queryText.trim()
  return useQuery({
    queryKey: friendsKeys.search(userKey, trimmed),
    queryFn: () => friendsApi.searchUsers(trimmed),
    enabled: isAuthenticated && trimmed.length >= 1,
    refetchOnWindowFocus: true,
    retry: false
  })
}

export function useFriendMutations() {
  const qc = useQueryClient()
  const { userKey } = useFriendsAuthScope()

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: friendsKeys.all(userKey) })
    qc.invalidateQueries({ queryKey: ['social', userKey] })
    qc.invalidateQueries({ queryKey: ['notifications', userKey] })
  }

  return {
    sendRequest: useMutation({
      mutationFn: (receiverId: string) => friendsApi.sendRequest(receiverId),
      onSuccess: invalidateAll
    }),
    acceptRequest: useMutation({
      mutationFn: (requestId: string) => friendsApi.acceptRequest(requestId),
      onSuccess: invalidateAll
    }),
    rejectRequest: useMutation({
      mutationFn: (requestId: string) => friendsApi.rejectRequest(requestId),
      onSuccess: invalidateAll
    }),
    cancelRequest: useMutation({
      mutationFn: friendsApi.cancelRequest,
      onSuccess: invalidateAll
    }),
    unblockUser: useMutation({
      mutationFn: friendsApi.unblockUser,
      onSuccess: invalidateAll
    }),
    removeFriend: useMutation({
      mutationFn: (friendId: string) => friendsApi.removeFriend(friendId),
      onSuccess: invalidateAll
    }),
    blockUser: useMutation({
      mutationFn: (friendId: string) => friendsApi.blockUser(friendId),
      onSuccess: invalidateAll
    }),
    sendPoke: useMutation({
      mutationFn: (receiverId: string) => friendsApi.sendPoke(receiverId)
    })
  }
}
