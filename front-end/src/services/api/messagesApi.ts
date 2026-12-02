import { apiRequest, apiRequestEnvelope } from './httpClient'
import type { ActivityCardDto, SocialStreakSummaryDto } from './collaborationApi'

export interface ConversationMemberDto {
  id: string
  conversationId: string
  userId: string
  role: 'OWNER' | 'ADMIN' | 'MEMBER'
  lastReadMessageId?: string | null
  muted: boolean
  joinedAt: string
  user?: {
    id: string
    username: string
    profile?: {
      displayName?: string | null
      title?: string | null
    } | null
  }
}

export interface MessageAttachmentDto {
  id: string
  mediaId: string
  media?: {
    id: string
    url: string | null
    mimeType: string
    sizeBytes: number
  } | null
}

export interface GroupInvitationDto {
  id: string
  conversationId: string
  inviterId: string
  recipientId: string
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELED'
  createdAt: string
  conversation?: { id: string; name: string | null }
  inviter?: { id: string; username: string }
}

export interface SharedPostSummaryDto {
  id: string
  caption: string | null
  visibility: string
  createdAt: string
  author: {
    id: string
    username: string
    displayName: string
    avatarUrl: string | null
  }
  mediaCount: number
  firstMediaUrl: string | null
}

export interface ChatMessageDto {
  id: string
  conversationId: string
  senderId: string
  type:
    | 'TEXT'
    | 'IMAGE'
    | 'POST_SHARE'
    | 'PROOF_SHARE'
    | 'QUEST_INVITE'
    | 'CHALLENGE'
    | 'STREAK_NOTICE'
    | 'TASK_COLLAB_INVITE'
    | 'HABIT_DUEL_INVITE'
    | 'DUEL_RESULT'
    | 'SHARED_COMPLETED_ACTIVITY'
    | 'SYSTEM'
  content?: string | null
  metadata?: Record<string, unknown> | null
  clientTempId?: string | null
  sharedPostId?: string | null
  sharedPost?: SharedPostSummaryDto | null
  sharedPostUnavailable?: boolean
  activityRefType?: string | null
  activityRefId?: string | null
  activityCard?: ActivityCardDto | null
  recalled?: boolean
  recalledAt?: string | null
  createdAt: string
  sender?: {
    id: string
    username: string
    profile?: {
      displayName?: string | null
      title?: string | null
      avatarUrl?: string | null
    } | null
  }
  attachments?: MessageAttachmentDto[]
}

export interface ConversationSharedMediaDto {
  images: Array<{
    id: string
    mediaId: string
    messageId: string
    senderId: string
    createdAt: string
  }>
  sharedPosts: Array<{
    messageId: string
    senderId: string
    createdAt: string
    caption: string | null
    sharedPost: SharedPostSummaryDto | null
    sharedPostUnavailable: boolean
  }>
}

export interface ConversationDto {
  id: string
  type: 'DIRECT' | 'GROUP'
  directKey?: string | null
  name?: string | null
  avatarUrl?: string | null
  createdById: string
  lastMessageAt?: string | null
  createdAt: string
  updatedAt: string
  members: ConversationMemberDto[]
  lastMessage?: ChatMessageDto | null
  unreadCount: number
  canSend?: boolean
  socialStreak?: SocialStreakSummaryDto | null
}

export const messagesApi = {
  getConversations: () => apiRequest<ConversationDto[]>('/conversations'),

  createDirectConversation: (targetUserId: string) =>
    apiRequest<ConversationDto>('/conversations/direct', {
      method: 'POST',
      body: { targetUserId }
    }),

  createGroupConversation: (input: { name: string; memberIds: string[] }) =>
    apiRequest<{ conversation: ConversationDto; invitations: GroupInvitationDto[] }>('/conversations/group', {
      method: 'POST',
      body: input
    }),

  deleteGroupConversation: (conversationId: string) =>
    apiRequest<{ conversationId: string; deleted: boolean }>(`/conversations/${conversationId}`, {
      method: 'DELETE'
    }),

  getInvitations: () => apiRequest<GroupInvitationDto[]>('/conversations/invitations'),
  getGroupInvitations: (conversationId: string) => apiRequest<GroupInvitationDto[]>(`/conversations/${conversationId}/invitations`),

  invite: (conversationId: string, recipientId: string) =>
    apiRequest<GroupInvitationDto>(`/conversations/${conversationId}/invitations`, {
      method: 'POST', body: { recipientId }
    }),

  respondToInvitation: (invitationId: string, accept: boolean) =>
    apiRequest<GroupInvitationDto>(`/conversations/invitations/${invitationId}/respond`, {
      method: 'POST', body: { accept }
    }),

  cancelInvitation: (invitationId: string) =>
    apiRequest<GroupInvitationDto>(`/conversations/invitations/${invitationId}/cancel`, { method: 'POST' }),

  manageGroup: (conversationId: string, action:
    | { type: 'rename'; name: string }
    | { type: 'dissolve' }
    | { type: 'remove' | 'transfer'; targetUserId: string }
    | { type: 'set-role'; targetUserId: string; role: 'ADMIN' | 'MEMBER' }) =>
    apiRequest<unknown>(`/conversations/${conversationId}/manage`, { method: 'POST', body: action }),

  uploadImage: (file: File) => apiRequest<{ mediaId: string }>('/media/messages', {
    method: 'PUT', rawBody: file, headers: { 'Content-Type': file.type }
  }),

  leaveGroupConversation: (conversationId: string) =>
    apiRequest<{ conversationId: string; left: boolean }>(`/conversations/${conversationId}/leave`, {
      method: 'POST'
    }),

  getMessages: (conversationId: string, query?: { cursor?: string; limit?: number }) =>
    apiRequestEnvelope<{ success: true; data: ChatMessageDto[]; pagination: { nextCursor: string | null; hasMore: boolean; limit: number } }>(`/conversations/${conversationId}/messages`, { query }),

  searchMessages: (conversationId: string, query: { q: string; cursor?: string; limit?: number }) =>
    apiRequestEnvelope<{ success: true; data: ChatMessageDto[]; pagination: { nextCursor: string | null; hasMore: boolean; limit: number } }>(`/conversations/${conversationId}/messages/search`, { query }),

  getSharedMedia: (conversationId: string) =>
    apiRequest<ConversationSharedMediaDto>(`/conversations/${conversationId}/media`),

  recallMessage: (conversationId: string, messageId: string) =>
    apiRequest<ChatMessageDto>(`/conversations/${conversationId}/messages/${messageId}/recall`, {
      method: 'POST'
    }),

  sendMessage: (
    conversationId: string,
    payload: {
      type?: 'TEXT' | 'IMAGE' | 'POST_SHARE'
      content?: string | null
      clientTempId: string
      mediaIds?: string[]
      sharedPostId?: string | null
    }
  ) =>
    apiRequest<ChatMessageDto>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: payload
    }),

  markAsRead: (conversationId: string, messageId?: string) =>
    apiRequest<{ conversationId: string; userId: string; lastReadMessageId: string | null }>(
      `/conversations/${conversationId}/read`,
      {
        method: 'POST',
        body: messageId ? { messageId } : {}
      }
    )
}
