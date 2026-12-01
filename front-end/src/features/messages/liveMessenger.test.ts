import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/authStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { messagesApi } from '@/services/api/messagesApi'
import { loadHistory, refreshConversations, sendText } from './liveMessenger'

vi.mock('@/services/api/messagesApi', () => ({ messagesApi: {
  getConversations: vi.fn(), getMessages: vi.fn(), sendMessage: vi.fn(), markAsRead: vi.fn(), uploadImage: vi.fn()
} }))

const conversation = { id: 'conversation', type: 'DIRECT', createdById: 'me', unreadCount: 1,
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  members: [{ id: 'm1', conversationId: 'conversation', userId: 'me', role: 'MEMBER', muted: false, joinedAt: '2026-01-01T00:00:00Z' },
    { id: 'm2', conversationId: 'conversation', userId: 'friend', role: 'MEMBER', muted: false, joinedAt: '2026-01-01T00:00:00Z', user: { id: 'friend', username: 'An' } }] }
const message = { id: 'message', conversationId: 'conversation', senderId: 'friend', type: 'TEXT', content: 'Chào bạn', createdAt: '2026-01-01T00:00:00Z' }

describe('live Messenger API adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ user: { id: 'me' } as never, sessionGeneration: 1 })
    useMessengerStore.setState({ conversations: [], messagesByConv: {}, draftsByConv: {}, attachmentsByConv: {}, selectedMessengerId: null })
    vi.mocked(messagesApi.getConversations).mockResolvedValue([conversation] as never)
    vi.mocked(messagesApi.getMessages).mockResolvedValue({ success: true, data: [message], pagination: { hasMore: false, nextCursor: null, limit: 100 } } as never)
    vi.mocked(messagesApi.markAsRead).mockResolvedValue({} as never)
  })

  it('maps a server conversation, loads history and marks its newest message read', async () => {
    await refreshConversations()
    expect(useMessengerStore.getState().conversations[0].title).toBe('An')
    await loadHistory('conversation')
    expect(useMessengerStore.getState().messagesByConv.conversation[0].text).toBe('Chào bạn')
    expect(messagesApi.markAsRead).toHaveBeenCalledWith('conversation', 'message')
  })

  it('preserves the draft and request identity on failed send, then refreshes persisted history', async () => {
    await refreshConversations()
    useMessengerStore.getState().setDraft('conversation', 'Xin chào')
    vi.mocked(messagesApi.sendMessage).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(message as never)
    await expect(sendText('conversation')).rejects.toThrow('offline')
    expect(useMessengerStore.getState().draftsByConv.conversation).toBe('Xin chào')
    await sendText('conversation')
    const calls = vi.mocked(messagesApi.sendMessage).mock.calls
    expect(calls[0][1].clientTempId).toBe(calls[1][1].clientTempId)
    expect(useMessengerStore.getState().draftsByConv.conversation).toBe('')
    expect(messagesApi.getMessages).toHaveBeenCalled()
  })

  it('uploads an image before sending and reuses the uploaded media after a failed send', async () => {
    await refreshConversations()
    const file = new File(['image'], 'photo.jpg', { type: 'image/jpeg' })
    useMessengerStore.setState({ attachmentsByConv: { conversation: [{ id: 'photo', file, fileName: file.name, objectUrl: 'blob:test', sizeLabel: '5B' }] } })
    vi.mocked(messagesApi.uploadImage).mockResolvedValue({ mediaId: 'media' })
    vi.mocked(messagesApi.sendMessage).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(message as never)
    await expect(sendText('conversation')).rejects.toThrow('offline')
    await sendText('conversation')
    expect(messagesApi.uploadImage).toHaveBeenCalledTimes(1)
    expect(messagesApi.sendMessage).toHaveBeenLastCalledWith('conversation', expect.objectContaining({ type: 'IMAGE', mediaIds: ['media'] }))
  })
})
