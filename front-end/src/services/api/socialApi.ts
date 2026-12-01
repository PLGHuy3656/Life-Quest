import { apiRequest, apiRequestEnvelope } from './httpClient'
import type { PrivacyMode } from '@/types/domain'

export type SocialReactionType = 'LIKE' | 'CELEBRATE' | 'SUPPORT' | 'FIRE' | 'HEART'

export interface SocialPostAuthor {
  id: string
  username: string
  profile: {
    avatarUrl?: string | null
    displayName?: string | null
    title?: string | null
    bio?: string | null
  } | null
}

export interface SocialPostReactionRecord {
  id: string
  userId: string
  reactionType: SocialReactionType
}

export interface LiveSocialPost {
  id: string
  userId: string
  postType: string
  visibility: PrivacyMode
  sourceType: string | null
  sourceId: string | null
  caption: string | null
  createdAt: string
  updatedAt: string
  user: SocialPostAuthor
  reactions: SocialPostReactionRecord[]
  _count: {
    reactions: number
    comments: number
  }
}

export interface LivePostComment {
  id: string
  postId: string
  userId: string
  content: string
  createdAt: string
  updatedAt: string
  user: SocialPostAuthor
}

export interface SocialPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

interface RawFeedEnvelope {
  success: true
  data: LiveSocialPost[]
  pagination: SocialPagination
}

interface RawCommentsEnvelope {
  success: true
  data: LivePostComment[]
  pagination: SocialPagination
}

export const socialApi = {
  async getFeed(params: { page?: number; limit?: number } = {}): Promise<{
    posts: LiveSocialPost[]
    pagination: SocialPagination
  }> {
    const envelope = await apiRequestEnvelope<RawFeedEnvelope>('/feed', {
      method: 'GET',
      query: { page: params.page ?? 1, limit: params.limit ?? 20 }
    })
    return {
      posts: Array.isArray(envelope.data) ? envelope.data : [],
      pagination: envelope.pagination ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        total: Array.isArray(envelope.data) ? envelope.data.length : 0,
        totalPages: 1
      }
    }
  },

  async getPostById(postId: string): Promise<LiveSocialPost> {
    return apiRequest<LiveSocialPost>(`/posts/${postId}`, { method: 'GET' })
  },

  async createPost(input: {
    caption: string
    visibility: PrivacyMode
    postType?: 'MANUAL' | 'QUEST_COMPLETED' | 'ACHIEVEMENT_UNLOCKED' | 'STREAK_MILESTONE'
  }): Promise<LiveSocialPost> {
    return apiRequest<LiveSocialPost>('/posts', {
      method: 'POST',
      body: {
        postType: input.postType ?? 'MANUAL',
        caption: input.caption,
        visibility: input.visibility
      }
    })
  },

  async updatePost(
    postId: string,
    input: { caption?: string; visibility?: PrivacyMode }
  ): Promise<LiveSocialPost> {
    return apiRequest<LiveSocialPost>(`/posts/${postId}`, {
      method: 'PATCH',
      body: input
    })
  },

  async deletePost(postId: string): Promise<{ success: boolean; message: string }> {
    return apiRequest<{ success: boolean; message: string }>(`/posts/${postId}`, {
      method: 'DELETE'
    })
  },

  async toggleReaction(
    postId: string,
    reactionType: SocialReactionType = 'LIKE'
  ): Promise<{ reacted: boolean; reactionType?: SocialReactionType; message: string }> {
    return apiRequest<{ reacted: boolean; reactionType?: SocialReactionType; message: string }>(
      `/posts/${postId}/reactions`,
      {
        method: 'POST',
        body: { reactionType }
      }
    )
  },

  async getComments(
    postId: string,
    params: { page?: number; limit?: number } = {}
  ): Promise<{ comments: LivePostComment[]; pagination: SocialPagination }> {
    const envelope = await apiRequestEnvelope<RawCommentsEnvelope>(`/posts/${postId}/comments`, {
      method: 'GET',
      query: { page: params.page ?? 1, limit: params.limit ?? 20 }
    })
    return {
      comments: Array.isArray(envelope.data) ? envelope.data : [],
      pagination: envelope.pagination ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        total: Array.isArray(envelope.data) ? envelope.data.length : 0,
        totalPages: 1
      }
    }
  },

  async addComment(postId: string, content: string): Promise<LivePostComment> {
    return apiRequest<LivePostComment>(`/posts/${postId}/comments`, {
      method: 'POST',
      body: { content }
    })
  },

  async deleteComment(commentId: string): Promise<{ success: boolean; message: string }> {
    return apiRequest<{ success: boolean; message: string }>(`/comments/${commentId}`, {
      method: 'DELETE'
    })
  }
}
