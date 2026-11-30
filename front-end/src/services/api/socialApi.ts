import { apiRequest, apiRequestBlob } from './httpClient'
import type { PrivacyMode } from '@/types/domain'

export interface SocialPostRecord {
  id: string
  userId: string
  postType: string
  visibility: PrivacyMode
  sourceType: string | null
  sourceId: string | null
  caption: string | null
  createdAt: string
  user: {
    id: string
    username: string
    profile: { displayName?: string | null; title?: string | null; avatarUrl?: string | null } | null
  }
  reactions?: Array<{ id: string; userId: string; reactionType: string }>
  media?: Array<{
    id: string
    postId: string
    mediaId: string
    position: number
    media: {
      id: string
      ownerUserId: string
      mimeType: string
      sizeBytes: string
      status: string
      deletedAt: string | null
      originalName?: string | null
    }
  }>
  _count?: { reactions: number; comments: number }
}

export interface SocialCommentRecord {
  id: string
  postId: string
  userId: string
  content: string
  createdAt: string
  user: {
    id: string
    username: string
    profile: { displayName?: string | null } | null
  }
}

export const socialApi = {
  getFeed: (page = 1, limit = 20) =>
    apiRequest<SocialPostRecord[]>('/feed', { method: 'GET', query: { page, limit } }),

  createPost: (input: { caption: string; visibility: PrivacyMode }) =>
    apiRequest<SocialPostRecord>('/posts', { method: 'POST', body: input }),

  createPostWithMedia: (input: { caption: string; visibility: PrivacyMode; mediaIds: string[] }) =>
    apiRequest<SocialPostRecord>('/posts', { method: 'POST', body: input }),

  uploadPostMedia: (file: File) =>
    apiRequest<{ id: string; sizeBytes: string }>('/media/uploads', {
      method: 'POST',
      headers: {
        'Content-Type': file.type,
        'X-File-Name': encodeURIComponent(file.name),
        'X-Media-Category': 'social-posts',
      },
      body: file,
    }),

  deleteUploadedMedia: (mediaId: string) =>
    apiRequest<{ id: string; deletedAt: string }>(`/media/${encodeURIComponent(mediaId)}`, {
      method: 'DELETE',
    }),

  getPostMediaContent: (postId: string, mediaId: string) =>
    apiRequestBlob(`/posts/${encodeURIComponent(postId)}/media/${encodeURIComponent(mediaId)}/content`),

  reportPost: (postId: string, reason: string, description?: string) =>
    apiRequest<{ id: string; targetType: 'POST'; targetId: string; reason: string; status: string }>(
      '/reports',
      { method: 'POST', body: { targetType: 'POST', targetId: postId, reason, description } }
    ),

  getPostById: (postId: string) =>
    apiRequest<SocialPostRecord>(`/posts/${encodeURIComponent(postId)}`, { method: 'GET' }),

  updatePost: (postId: string, input: { caption?: string; visibility?: PrivacyMode }) =>
    apiRequest<SocialPostRecord>(`/posts/${encodeURIComponent(postId)}`, { method: 'PATCH', body: input }),

  deletePost: (postId: string) =>
    apiRequest<{ success: boolean; message: string }>(`/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' }),

  toggleReaction: (postId: string, reactionType: 'LIKE' = 'LIKE') =>
    apiRequest<{ reacted: boolean; reactionType: string; message: string }>(
      `/posts/${encodeURIComponent(postId)}/reactions`,
      { method: 'POST', body: { reactionType } }
    ),

  getComments: (postId: string, page = 1, limit = 50) =>
    apiRequest<SocialCommentRecord[]>(`/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'GET',
      query: { page, limit },
    }),

  createComment: (postId: string, content: string) =>
    apiRequest<SocialCommentRecord>(`/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: { content },
    }),

  deleteComment: (commentId: string) =>
    apiRequest<{ success: boolean; message: string }>(`/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
    }),
}
