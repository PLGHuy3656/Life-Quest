import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/authStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { messagesApi } from '@/services/api/messagesApi'
import { friendsApi } from '@/services/api/friendsApi'
import { loadHistory, refreshConversations, sendText } from './liveMessenger'
import { MessagesPage } from './MessagesPage'

vi.mock('@/services/api/messagesApi', () => ({ messagesApi: { getInvitations: vi.fn(), createDirectConversation: vi.fn() } }))
vi.mock('@/services/api/friendsApi', () => ({ friendsApi: { listFriends: vi.fn() } }))
vi.mock('./messengerSocket', () => ({ sendTyping: vi.fn() }))
vi.mock('./liveMessenger', () => ({ messengerLive: true, refreshConversations: vi.fn(), loadHistory: vi.fn(),
  sendText: vi.fn(), hasOlderMessages: vi.fn(() => false) }))

const conversation = { id: 'direct-1', type: 'DIRECT', title: 'An', subtitle: '', avatarInitials: 'A', avatarTone: 'teal',
  unreadCount: 0, muted: false, lastMessagePreview: '', lastActivityLabel: '', members: [], sharedQuests: [], streakLabel: '' }

describe('live Messenger page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ user: { id: 'me' } as never, sessionGeneration: 10 })
    vi.mocked(messagesApi.getInvitations).mockResolvedValue([])
    vi.mocked(friendsApi.listFriends).mockResolvedValue([{ friendId: 'friend', username: 'An', profile: null, friendshipId: 'f', level: 1, totalXp: 0, since: null }])
    vi.mocked(messagesApi.createDirectConversation).mockResolvedValue({ id: 'direct-1' } as never)
    vi.mocked(refreshConversations).mockImplementation(async () => { useMessengerStore.setState({ conversations: [conversation] as never }) })
    vi.mocked(sendText).mockResolvedValue()
    vi.mocked(loadHistory).mockResolvedValue()
  })

  it('opens an accepted friend via sidebar search and sends through the live adapter', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><MessagesPage /></MemoryRouter>)
    await user.type(screen.getByTestId('messenger-search-input'), 'An')
    await user.click(await screen.findByTestId('messenger-search-friend-friend'))
    await waitFor(() => expect(messagesApi.createDirectConversation).toHaveBeenCalledWith('friend'))
    await user.type(await screen.findByTestId('messenger-composer-input'), 'Xin chào')
    await user.click(screen.getByTestId('messenger-send-btn'))
    expect(sendText).toHaveBeenCalledWith('direct-1')
    expect(screen.queryByTestId('messenger-local-sim-badge')).not.toBeInTheDocument()

    // Group creation modal opens from new chat button
    await user.click(screen.getByTestId('messenger-new-chat-btn'))
    expect(await screen.findByTestId('group-create-modal')).toBeInTheDocument()
  })
})
