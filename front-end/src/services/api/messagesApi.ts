import { apiRequest, apiRequestEnvelope } from './httpClient'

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

export interface ChatMessageDto {
  id: string
  conversationId: string
  senderId: string
  type:
    | 'TEXT'
    | 'IMAGE'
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
  createdAt: string
  sender?: {
    id: string
    username: string
    profile?: {
      displayName?: string | null
      title?: string | null
    } | null
  }
  attachments?: MessageAttachmentDto[]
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
}

export const messagesApi = {
  getConversations: () => apiRequest<ConversationDto[]>('/conversations'),

  createDirectConversation: (targetUserId: string) =>
    apiRequest<ConversationDto>('/conversations/direct', {
      method: 'POST',
      body: { targetUserId }
    }),

  createGroupConversation: (input: { name: string; memberIds: string[]; avatarUrl?: string }) =>
    apiRequest<ConversationDto>('/conversations/group', {
      method: 'POST',
      body: input
    }),

  deleteGroupConversation: (conversationId: string) =>
    apiRequest<{ conversationId: string; deleted: boolean }>(`/conversations/${conversationId}`, {
      method: 'DELETE'
    }),

  leaveGroupConversation: (conversationId: string) =>
    apiRequest<{ conversationId: string; left: boolean }>(`/conversations/${conversationId}/leave`, {
      method: 'POST'
    }),

  getMessages: (conversationId: string, query?: { cursor?: string; limit?: number }) =>
    apiRequestEnvelope<{ success: true; data: ChatMessageDto[]; pagination: { nextCursor: string | null; hasMore: boolean; limit: number } }>(`/conversations/${conversationId}/messages`, { query }),

  sendMessage: (
    conversationId: string,
    payload: {
      type?: 'TEXT' | 'IMAGE'
      content?: string | null
      clientTempId: string
      mediaIds?: string[]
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
