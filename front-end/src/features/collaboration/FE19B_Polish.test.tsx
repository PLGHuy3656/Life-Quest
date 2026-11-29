import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { ErrorBanner } from '@/components/ui/StateViews'
import { FoxEventOverlay } from '@/features/mascot/FoxEventOverlay'
import { MessagesPage } from '@/features/messages/MessagesPage'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { DEFAULT_MOCK_PROFILE, useMockProfileStore } from '@/stores/mockProfileStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import { useUiStore } from '@/stores/uiStore'
import { ApiClientError } from '@/types/api'
import { MessengerStreakCard } from './MessengerStreakCard'
import { TaskShareCollabSheet } from './TaskShareCollabSheet'

describe('FE-19B Final Polish — P0/P1 Fixes Verification', () => {
  beforeEach(() => {
    useMockProfileStore.getState().activateMockSession()
    useFriendsStore.getState().resetDemoState()
    useMessengerStore.getState().clearPrivateSession()
    useNotificationsStore.getState().resetDemoState()
    useFoxEventOverlayStore.getState().resetForTests()
    useSocialCollaborationStore.getState().resetDemoState()
    useUiStore.setState({ reducedMotion: true })
  })

  it('P0-01: TaskShareCollabSheet exposes 3 modes including Mời đồng hành, excludes BLOCKED users, and syncs Duo/Group invites', async () => {
    const user = userEvent.setup()
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <TaskShareCollabSheet
            open
            taskId="task-fe19b"
            taskTitle="Luyện đọc 30 phút"
            isTaskCompleted={false}
            onClose={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(screen.getByTestId('task-tab-share')).toBeInTheDocument()
    expect(screen.getByTestId('task-tab-collaborate')).toBeInTheDocument()
    expect(screen.getByTestId('task-tab-completed')).toBeInTheDocument()

    await user.click(screen.getByTestId('task-tab-collaborate'))
    // Blocked user is excluded from picker
    expect(screen.queryByTestId('task-collab-peer-an-nguyen')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('task-collab-peer-gia-huy'))
    await user.click(screen.getByTestId('task-collab-peer-gia-bao'))
    await user.click(screen.getByTestId('task-collab-group-conv-group-run'))
    await user.click(screen.getByTestId('task-collab-submit-btn'))

    const newest = useSocialCollaborationStore.getState().taskCollaborations[0]
    expect(newest.mode).toBe('GROUP')
    expect(newest.status).toBe('PENDING')
  })

  it('P0-02: Messenger renders ZERO legacy Challenge Duo/Group or FE-06B Quest Invite strings', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/messages?conv=conv-minh-anh']}>
          <Routes>
            <Route path="/messages" element={<MessagesPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(screen.queryByText(/Thử thách Nhóm/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Thử thách Đôi/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/FE-06B/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Lời mời Quest/i)).not.toBeInTheDocument()
  })

  it('P1-05, P1-06, P1-08, P1-10: no mock self-collision, Habit Duel notification routes, friendly error copy, and honest PENDING Fox dialogue', async () => {
    // P1-05: Mock profile displayName does NOT collide with friend/conversation fixtures
    const friends = useFriendsStore.getState().people
    expect(friends.some((f) => f.displayName === DEFAULT_MOCK_PROFILE.displayName)).toBe(false)

    // P1-06: Notifications use Habit Duel wording & route to /work/habits?duel=...
    const duoNotif = useNotificationsStore
      .getState()
      .items.find((n) => n.id === 'notif-duo-invite')
    expect(duoNotif?.title).toMatch(/Habit Duel/i)
    expect(duoNotif?.title).not.toMatch(/Duo Challenge/i)
    expect(duoNotif?.destination.route).toMatch(/^\/work\/habits\?duel=/)

    // P1-08: ErrorBanner hides raw HTTP_500 from primary visible copy
    render(
      <ErrorBanner
        error={new ApiClientError({ message: 'Yêu cầu thất bại (500)', status: 500, code: 'HTTP_500' })}
      />
    )
    expect(screen.getByRole('alert')).not.toHaveTextContent('HTTP_500')
    expect(screen.getByRole('alert')).toHaveTextContent(/Chưa kết nối được máy chủ/i)

    // P1-10: Pending group streak (1/2) Fox replay asks for remaining member instead of praising "rực sáng"
    const user = userEvent.setup()
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <MessengerStreakCard conversationId="conv-group-run" />
          <FoxEventOverlay />
        </MemoryRouter>
      </QueryClientProvider>
    )
    await user.click(screen.getByTestId('messenger-chat-fox-tap'))
    expect(screen.getByTestId('fox-event-overlay-dialogue')).toHaveTextContent(/cần thêm 1 người/i)
    expect(screen.getByTestId('fox-event-overlay-dialogue')).not.toHaveTextContent(/rực sáng/i)
  })
})
