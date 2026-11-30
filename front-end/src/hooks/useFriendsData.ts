import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { friendsApi } from '@/services/api/friendsApi'
import { useAuthStore } from '@/stores/authStore'

export const friendKeys = {
  friends: ['friends', 'list'] as const,
  blocked: ['friends', 'blocked'] as const,
  requests: (type: 'incoming' | 'outgoing') => ['friends', 'requests', type] as const,
  search: (query: string) => ['friends', 'search', query] as const
}

export function useFriendsQuery() {
  const authenticated = useAuthStore((state) => Boolean(state.accessToken.trim()))
  return useQuery({
    queryKey: friendKeys.friends,
    queryFn: friendsApi.listFriends,
    enabled: authenticated,
    retry: false
  })
}

export function useBlockedFriendsQuery() {
  const authenticated = useAuthStore((state) => Boolean(state.accessToken.trim()))
  return useQuery({
    queryKey: friendKeys.blocked,
    queryFn: friendsApi.listBlocked,
    enabled: authenticated,
    retry: false
  })
}

export function useFriendRequestsQuery(type: 'incoming' | 'outgoing') {
  const authenticated = useAuthStore((state) => Boolean(state.accessToken.trim()))
  return useQuery({
    queryKey: friendKeys.requests(type),
    queryFn: () => friendsApi.listRequests(type),
    enabled: authenticated,
    retry: false
  })
}

export function useFriendSearchQuery(query: string, enabled: boolean) {
  const authenticated = useAuthStore((state) => Boolean(state.accessToken.trim()))
  return useQuery({
    queryKey: friendKeys.search(query.trim()),
    queryFn: () => friendsApi.search(query.trim()),
    enabled: authenticated && enabled && query.trim().length > 0,
    retry: false
  })
}

export function useFriendMutations() {
  const queryClient = useQueryClient()
  const invalidateFriends = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: friendKeys.friends }),
      queryClient.invalidateQueries({ queryKey: friendKeys.blocked }),
      queryClient.invalidateQueries({ queryKey: ['friends', 'requests'] }),
      queryClient.invalidateQueries({ queryKey: ['friends', 'search'] })
    ])

  return {
    sendRequest: useMutation({ mutationFn: friendsApi.sendRequest, onSuccess: invalidateFriends }),
    acceptRequest: useMutation({ mutationFn: friendsApi.acceptRequest, onSuccess: invalidateFriends }),
    rejectRequest: useMutation({ mutationFn: friendsApi.rejectRequest, onSuccess: invalidateFriends }),
    cancelRequest: useMutation({ mutationFn: friendsApi.cancelRequest, onSuccess: invalidateFriends }),
    removeFriend: useMutation({ mutationFn: friendsApi.removeFriend, onSuccess: invalidateFriends }),
    blockUser: useMutation({ mutationFn: friendsApi.blockUser, onSuccess: invalidateFriends }),
    unblockUser: useMutation({ mutationFn: friendsApi.unblockUser, onSuccess: invalidateFriends }),
    sendPoke: useMutation({ mutationFn: friendsApi.sendPoke })
  }
}
