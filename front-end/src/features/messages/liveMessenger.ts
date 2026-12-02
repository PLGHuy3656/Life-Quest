// Adapted from be_api_social MessagesPage DTO mappers. The existing store is shared
// by the full page and floating chat; the server remains the source of truth.
import { messagesApi, type ChatMessageDto, type ConversationDto } from '@/services/api/messagesApi'
import { useAuthStore } from '@/stores/authStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { API_CONFIG } from '@/services/api/config'
import type { ChatMessage, Conversation } from './messengerTypes'

export const messengerLive = import.meta.env.VITE_MESSENGER_LIVE === 'true'
const initials = (name: string) => name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase() || 'LQ'
const display = (user?: { username: string; profile?: { displayName?: string | null } | null }) =>
  user?.profile?.displayName?.trim() || user?.username || 'Thành viên'

export function mapConversation(dto: ConversationDto, self: string): Conversation {
  const other = dto.members.find((member) => member.userId !== self)
  const title = dto.type === 'GROUP' ? dto.name || 'Nhóm chat' : display(other?.user)
  const lastPreview = !dto.lastMessage
    ? 'Chưa có tin nhắn'
    : dto.lastMessage.recalled
      ? 'Tin nhắn đã được thu hồi'
      : dto.lastMessage.type === 'POST_SHARE'
        ? 'Đã chia sẻ một bài viết'
        : dto.lastMessage.content || 'Ảnh đính kèm'
  return {
    id: dto.id, type: dto.type, title, subtitle: dto.type === 'GROUP' ? `${dto.members.length} thành viên` : (other?.user?.username ? `@${other.user.username}` : 'Trò chuyện cá nhân'),
    avatarInitials: initials(title), avatarTone: 'teal', unreadCount: dto.unreadCount ?? 0,
    muted: Boolean(dto.members.find((member) => member.userId === self)?.muted),
    lastMessagePreview: lastPreview,
    lastActivityLabel: dto.lastMessageAt ? new Date(dto.lastMessageAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '',
    members: dto.members.map((member) => ({ id: member.userId, name: display(member.user), initials: initials(display(member.user)),
      tone: 'teal', role: member.role, tagline: member.user?.username ? `@${member.user.username}` : '', lastReadMessageId: member.lastReadMessageId })),
    sharedQuests: [], streakLabel: '', isPreviewFixture: false, canSend: dto.canSend, socialStreak: dto.socialStreak ?? null
  }
}

export function mapMessage(dto: ChatMessageDto, self: string, conversation: Conversation): ChatMessage {
  const name = conversation.members.find((member) => member.id === dto.senderId)?.name || 'Thành viên'
  const date = new Date(dto.createdAt)
  const recalled = Boolean(dto.recalled || dto.recalledAt)
  const hasActivityCard = Boolean(!recalled && dto.activityCard)
  return {
    id: dto.id,
    conversationId: dto.conversationId,
    senderId: dto.senderId,
    senderName: name,
    senderInitials: initials(name),
    senderTone: 'teal',
    isSelf: dto.senderId === self,
    timeLabel: date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    dateGroupLabel: date.toLocaleDateString('vi-VN'),
    kind: recalled
      ? 'TEXT'
      : dto.type === 'POST_SHARE'
        ? 'POST_SHARE'
        : hasActivityCard
          ? 'ACTIVITY_CARD'
          : 'TEXT',
    text: recalled ? undefined : (dto.content ?? undefined),
    recalled,
    recalledAt: dto.recalledAt ?? null,
    sharedPost: recalled ? null : (dto.sharedPost ?? null),
    sharedPostUnavailable: recalled ? false : Boolean(dto.sharedPostUnavailable),
    activityCard: recalled ? null : (dto.activityCard ?? null)
  }
}

const privateImageUrls = new Map<string, string[]>()
const cursors = new Map<string, string | null>()
const historyVersions = new Map<string, number>()
export function hasOlderMessages(conversationId: string) { return Boolean(cursors.get(conversationId)) }
export function clearPrivateImages(conversationId?: string) {
  for (const [id, urls] of privateImageUrls) {
    if (conversationId && id !== conversationId) continue
    urls.forEach((url) => URL.revokeObjectURL(url))
    privateImageUrls.delete(id)
  }
}

async function loadMessageImage(mediaId: string, generation: number): Promise<string> {
  if (!/^[0-9a-f-]{36}$/i.test(mediaId)) throw new Error('Ảnh không hợp lệ')
  const token = useAuthStore.getState().accessToken
  const response = await fetch(`${API_CONFIG.baseUrl}/media/messages/${encodeURIComponent(mediaId)}`, {
    headers: { Authorization: `Bearer ${token}` }, cache: 'no-store'
  })
  if (!response.ok || !stillCurrent(generation)) throw new Error('Không có quyền xem ảnh')
  const blob = await response.blob()
  if (!stillCurrent(generation)) throw new Error('Phiên đã thay đổi')
  return URL.createObjectURL(blob)
}

function currentIdentity() {
  const { user, sessionGeneration } = useAuthStore.getState()
  if (!user?.id) throw new Error('Vui lòng đăng nhập lại.')
  return { id: user.id, generation: sessionGeneration }
}
function stillCurrent(generation: number) { return useAuthStore.getState().sessionGeneration === generation }

export async function refreshConversations() {
  const { id, generation } = currentIdentity()
  const data = await messagesApi.getConversations()
  if (!stillCurrent(generation)) return
  const conversations = data.map((item) => mapConversation(item, id))
  useMessengerStore.setState((state) => {
    const allowed = new Set(conversations.map((item) => item.id))
    for (const existing of state.conversations) if (!allowed.has(existing.id)) clearPrivateImages(existing.id)
    return { conversations, messagesByConv: Object.fromEntries(Object.entries(state.messagesByConv).filter(([id]) => allowed.has(id))),
      selectedMessengerId: conversations.some((item) => item.id === state.selectedMessengerId) ? state.selectedMessengerId : null }
  })
}

export async function loadHistory(conversationId: string, older = false) {
  const { id, generation } = currentIdentity()
  const version = (historyVersions.get(conversationId) || 0) + 1
  historyVersions.set(conversationId, version)
  const cursor = older ? cursors.get(conversationId) : undefined
  if (older && !cursor) return
  const result = await messagesApi.getMessages(conversationId, { limit: 100, cursor: cursor || undefined })
  if (!stillCurrent(generation)) return
  const conversation = useMessengerStore.getState().conversations.find((item) => item.id === conversationId)
  if (!conversation) return
  const urls: string[] = []
  const mapped = await Promise.all([...result.data].reverse().map(async (item) => {
    const message = mapMessage(item, id, conversation)
    if (!item.recalled && item.attachments?.length) {
      const images = await Promise.all(item.attachments.map(async (attachment) => {
        const src = await loadMessageImage(attachment.mediaId, generation)
        urls.push(src)
        return { id: attachment.id, src, alt: 'Ảnh tin nhắn' }
      }))
      message.images = images
      message.kind = message.text ? 'MIXED' : 'IMAGE'
    }
    return message
  })).catch((error) => { urls.forEach((url) => URL.revokeObjectURL(url)); throw error })
  if (!stillCurrent(generation) || historyVersions.get(conversationId) !== version ||
      !useMessengerStore.getState().conversations.some((item) => item.id === conversationId)) {
    urls.forEach((url) => URL.revokeObjectURL(url)); return
  }
  if (!older) clearPrivateImages(conversationId)
  privateImageUrls.set(conversationId, [...(privateImageUrls.get(conversationId) || []), ...urls])
  cursors.set(conversationId, result.pagination.nextCursor)
  useMessengerStore.setState((state) => ({ messagesByConv: { ...state.messagesByConv,
    [conversationId]: older ? [...mapped, ...(state.messagesByConv[conversationId] || [])] : mapped } }))
  if (!older && result.data[0]) {
    await messagesApi.markAsRead(conversationId, result.data[0].id)
    await refreshConversations()
  }
}

const pending = new Map<string, { key: string; id: string; mediaIds: string[] }>()
export async function loadMessageImageUrl(mediaId: string): Promise<string> {
  const { generation } = currentIdentity()
  return loadMessageImage(mediaId, generation)
}

export async function recallLiveMessage(conversationId: string, messageId: string) {
  const { generation } = currentIdentity()
  await messagesApi.recallMessage(conversationId, messageId)
  if (!stillCurrent(generation)) return
  await loadHistory(conversationId)
  await refreshConversations()
}

export async function sendText(conversationId: string) {
  const state = useMessengerStore.getState()
  const text = (state.draftsByConv[conversationId] || '').trim()
  const attachments = state.attachmentsByConv[conversationId] || []
  if (!text && !attachments.length) return
  if (attachments.some((attachment) => !attachment.file)) throw new Error('Ảnh đính kèm không hợp lệ')
  const key = JSON.stringify([text, attachments.map((attachment) => attachment.id)])
  const previous = pending.get(conversationId)
  const request = previous?.key === key ? previous : { key, id: crypto.randomUUID(), mediaIds: [] }
  pending.set(conversationId, request)
  const { generation } = currentIdentity()
  for (let i = request.mediaIds.length; i < attachments.length; i += 1) {
    const uploaded = await messagesApi.uploadImage(attachments[i].file!)
    if (!stillCurrent(generation)) return
    request.mediaIds.push(uploaded.mediaId)
  }
  await messagesApi.sendMessage(conversationId, { type: attachments.length ? 'IMAGE' : 'TEXT', content: text,
    mediaIds: request.mediaIds, clientTempId: request.id })
  if (!stillCurrent(generation)) return
  pending.delete(conversationId)
  if (useMessengerStore.getState().draftsByConv[conversationId]?.trim() === text) {
    useMessengerStore.getState().setDraft(conversationId, '')
  }
  for (const attachment of attachments) useMessengerStore.getState().removeAttachment(conversationId, attachment.id)
  await loadHistory(conversationId)
  await refreshConversations()
}
