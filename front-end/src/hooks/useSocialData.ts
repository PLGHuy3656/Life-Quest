import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { socialApi, type SocialReactionType } from '@/services/api/socialApi'
import { useAuthStore } from '@/stores/authStore'
import type { PrivacyMode } from '@/types/domain'

export const socialKeys = {
  all: (userKey: string) => ['social', userKey] as const,
  feed: (userKey: string, page: number, limit: number) =>
    ['social', userKey, 'feed', page, limit] as const,
  saved: (userKey: string, page: number, limit: number) =>
    ['social', userKey, 'saved', page, limit] as const,
  post: (userKey: string, postId: string | null) => ['social', userKey, 'post', postId] as const,
  comments: (userKey: string, postId: string) => ['social', userKey, 'comments', postId] as const
}

function useSocialAuthScope() {
  const userKey = useAuthStore((s) =>
    s.accessToken.trim() ? s.user?.id || 'auth-pending' : 'guest'
  )
  return { isAuthenticated: userKey !== 'guest', userKey }
}

export function useSocialFeedQuery(page = 1, limit = 20) {
  const { isAuthenticated, userKey } = useSocialAuthScope()
  return useQuery({
    queryKey: socialKeys.feed(userKey, page, limit),
    queryFn: () => socialApi.getFeed({ page, limit }),
    enabled: isAuthenticated,
    refetchOnWindowFocus: true,
    retry: false
  })
}

export function useSavedPostsQuery(enabled = true, page = 1, limit = 20) {
  const { isAuthenticated, userKey } = useSocialAuthScope()
  return useQuery({
    queryKey: socialKeys.saved(userKey, page, limit),
    queryFn: () => socialApi.getSavedPosts({ page, limit }),
    enabled: isAuthenticated && enabled,
    refetchOnWindowFocus: true,
    retry: false
  })
}

export function useSocialPostQuery(postId: string | null) {
  const { isAuthenticated, userKey } = useSocialAuthScope()
  return useQuery({
    queryKey: socialKeys.post(userKey, postId),
    queryFn: () => socialApi.getPostById(postId!),
    enabled: isAuthenticated && userKey !== 'auth-pending' && Boolean(postId),
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    retry: false,
  })
}

export function usePostCommentsQuery(postId: string, enabled: boolean) {
  const { isAuthenticated, userKey } = useSocialAuthScope()
  return useQuery({
    queryKey: socialKeys.comments(userKey, postId),
    queryFn: () => socialApi.getComments(postId, { page: 1, limit: 50 }),
    enabled: isAuthenticated && enabled && Boolean(postId),
    retry: false
  })
}

export function useSocialMutations() {
  const qc = useQueryClient()
  const { userKey } = useSocialAuthScope()

  const invalidateFeed = () => {
    qc.invalidateQueries({ queryKey: socialKeys.all(userKey) })
    qc.invalidateQueries({ queryKey: ['friends', userKey] })
  }

  return {
    createPost: useMutation({
      mutationFn: (input: {
        caption?: string
        visibility: PrivacyMode
        postType?: 'MANUAL' | 'QUEST_COMPLETED' | 'ACHIEVEMENT_UNLOCKED' | 'STREAK_MILESTONE' | 'SHARED'
        mediaIds?: string[]
        sourceType?: string
        sourceId?: string
      }) => socialApi.createPost(input),
      onSuccess: invalidateFeed
    }),
    sharePost: useMutation({
      mutationFn: ({
        postId,
        caption,
        visibility
      }: {
        postId: string
        caption?: string
        visibility?: PrivacyMode
      }) => socialApi.sharePost(postId, { caption, visibility }),
      onSuccess: invalidateFeed
    }),
    toggleSavePost: useMutation({
      mutationFn: (postId: string) => socialApi.toggleSavePost(postId),
      onSuccess: invalidateFeed
    }),
    updatePost: useMutation({
      mutationFn: ({
        postId,
        caption,
        visibility
      }: {
        postId: string
        caption?: string
        visibility?: PrivacyMode
      }) => socialApi.updatePost(postId, { caption, visibility }),
      onSuccess: invalidateFeed
    }),
    deletePost: useMutation({
      mutationFn: (postId: string) => socialApi.deletePost(postId),
      onSuccess: invalidateFeed
    }),
    toggleReaction: useMutation({
      mutationFn: ({
        postId,
        reactionType
      }: {
        postId: string
        reactionType: SocialReactionType
      }) => socialApi.toggleReaction(postId, reactionType),
      onSuccess: invalidateFeed
    }),
    addComment: useMutation({
      mutationFn: ({ postId, content }: { postId: string; content: string }) =>
        socialApi.addComment(postId, content),
      onSuccess: invalidateFeed
    }),
    deleteComment: useMutation({
      mutationFn: ({ commentId }: { commentId: string; postId: string }) =>
        socialApi.deleteComment(commentId),
      onSuccess: invalidateFeed
    })
  }
}
