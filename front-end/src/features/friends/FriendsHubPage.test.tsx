import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { DashboardSheets } from '@/features/dashboard/DashboardSheets'
import { ConversationDetailsPanel } from '@/features/messages/ConversationDetailsPanel'
import { PREVIEW_CONVERSATIONS } from '@/features/messages/messengerFixtures'
import { ProfileBoundaryPage } from '@/features/profile/ProfileBoundaryPage'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useUiStore } from '@/stores/uiStore'
import { FriendsHubPage } from './FriendsHubPage'

function renderFriendsApp(initialEntries: string[] = ['/friends']) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/friends" element={<FriendsHubPage />} />
          <Route path="/friends/requests" element={<FriendsHubPage />} />
          <Route path="/friends/suggestions" element={<FriendsHubPage />} />
          <Route path="/profile" element={<ProfileBoundaryPage />} />
          <Route path="/profile/:userId" element={<ProfileBoundaryPage />} />
          <Route path="/messages" element={<div data-testid="messages-route-stub">Messages</div>} />
          <Route path="/work/quests" element={<div data-testid="quests-route-stub">Quests</div>} />
        </Routes>
        <DashboardSheets quests={[]} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('FE-16C Friends & Friend Requests Hub + Shared Store', () => {
  beforeEach(() => {
    useFriendsStore.getState().resetDemoState()
    useMockProfileStore.getState().deactivateMockSession()
    useUiStore.getState().closeSheet()
  })

  it('renders /friends list, navigates to /friends/requests and /friends/suggestions, and keeps honest preview badge', async () => {
    const user = userEvent.setup()
    renderFriendsApp(['/friends'])

    expect(screen.getByTestId('friends-hub-page')).toHaveAttribute('data-mode', 'friends')
    expect(screen.getByTestId('friends-preview-pill')).toHaveTextContent(/Xem trước cục bộ/i)
    expect(screen.getByTestId('friends-count-badge')).toHaveTextContent('3')
    expect(screen.getByTestId('friend-card-gia-huy')).toBeInTheDocument()

    // Navigate to Requests
    await user.click(screen.getByTestId('friends-tab-requests'))
    expect(screen.getByTestId('friends-hub-page')).toHaveAttribute('data-mode', 'requests')
    expect(screen.getByTestId('incoming-request-card-thu-ha')).toBeInTheDocument()

    // Switch to Outgoing sub-tab
    await user.click(screen.getByTestId('requests-subtab-outgoing'))
    expect(screen.getByTestId('outgoing-request-card-lan-chi')).toBeInTheDocument()

    // Navigate to Suggestions
    await user.click(screen.getByTestId('friends-tab-suggestions'))
    expect(screen.getByTestId('friends-hub-page')).toHaveAttribute('data-mode', 'suggestions')
    expect(screen.getByTestId('suggestion-card-hoang-tung')).toBeInTheDocument()
    // Group membership is shown separately from friendship state
    expect(
      within(screen.getByTestId('suggestion-card-hoang-tung')).getAllByText(/Cùng nhóm/i).length
    ).toBeGreaterThan(0)
  })

  it('supports inline people search (/friends?q=...), hides blocked users, and transitions relation states', async () => {
    const user = userEvent.setup()
    renderFriendsApp(['/friends'])

    // Blocked user An Nguyễn must NEVER appear in search results
    await user.type(screen.getByTestId('friends-search-input'), 'An Nguyễn')
    expect(screen.getByTestId('friends-search-empty')).toBeInTheDocument()

    // Clear and search for Minh Khôi (NON_FRIEND)
    await user.click(screen.getByTestId('friends-search-clear-btn'))
    await user.type(screen.getByTestId('friends-search-input'), 'Minh Khôi')
    expect(screen.getByTestId('search-person-card-minh-khoi')).toHaveAttribute('data-relation', 'NON_FRIEND')

    // Send request -> PENDING_OUT -> Cancel -> NON_FRIEND
    await user.click(screen.getByTestId('search-send-req-minh-khoi'))
    expect(screen.getByTestId('search-person-card-minh-khoi')).toHaveAttribute('data-relation', 'PENDING_OUT')
    await user.click(screen.getByTestId('search-cancel-req-minh-khoi'))
    expect(screen.getByTestId('search-person-card-minh-khoi')).toHaveAttribute('data-relation', 'NON_FRIEND')
  })

  it('synchronizes Accept, Decline, Unfriend, Block, and Unblock across Friends Hub and Profile', async () => {
    const user = userEvent.setup()
    renderFriendsApp(['/friends/requests'])

    // Accept Thu Hà -> becomes FRIEND
    await user.click(screen.getByTestId('accept-request-btn-thu-ha'))
    expect(screen.queryByTestId('incoming-request-card-thu-ha')).not.toBeInTheDocument()
    expect(screen.getByTestId('friends-count-badge')).toHaveTextContent('4')

    // Decline Thảo Vy
    await user.click(screen.getByTestId('decline-request-btn-thao-vy'))
    expect(screen.getByTestId('requests-incoming-empty')).toBeInTheDocument()

    // Go to Friends list and Unfriend Gia Huy via confirmation dialog
    await user.click(screen.getByTestId('friends-tab-list'))
    await user.click(screen.getByTestId('friend-menu-btn-gia-huy'))
    await user.click(screen.getByTestId('friend-unfriend-btn-gia-huy'))
    expect(screen.getByTestId('friends-unfriend-confirm-dialog')).toBeInTheDocument()
    await user.click(screen.getByTestId('confirm-unfriend-btn'))
    expect(screen.queryByTestId('friend-card-gia-huy')).not.toBeInTheDocument()
    expect(screen.getByTestId('friends-count-badge')).toHaveTextContent('3')

    // Block Gia Bảo via confirmation dialog -> verify blocked list + unblock
    await user.click(screen.getByTestId('friend-menu-btn-gia-bao'))
    await user.click(screen.getByTestId('friend-block-btn-gia-bao'))
    expect(screen.getByTestId('friends-block-confirm-dialog')).toBeInTheDocument()
    await user.click(screen.getByTestId('confirm-block-btn'))
    expect(screen.queryByTestId('friend-card-gia-bao')).not.toBeInTheDocument()

    // Open Blocked Users modal and unblock Gia Bảo -> becomes NON_FRIEND (not auto-friend)
    await user.click(screen.getByTestId('friends-open-blocked-btn'))
    expect(screen.getByTestId('blocked-user-row-gia-bao')).toBeInTheDocument()
    await user.click(screen.getByTestId('unblock-btn-gia-bao'))
    expect(screen.queryByTestId('blocked-user-row-gia-bao')).not.toBeInTheDocument()
    expect(useFriendsStore.getState().people.find((p) => p.slug === 'gia-bao')?.relation).toBe('NON_FRIEND')
  })

  it('connects Own Profile friend count, Messenger peer profile route, and Notification sheet entry', async () => {
    const user = userEvent.setup()
    useMockProfileStore.getState().activateMockSession()
    renderFriendsApp(['/profile'])

    // Own Profile friend count navigates to /friends
    await user.click(screen.getByTestId('profile-friends-link'))
    expect(screen.getByTestId('friends-hub-page')).toBeInTheDocument()

    // Notification sheet displays incoming Friend Requests and navigates to /friends/requests
    useUiStore.getState().openSheet('notifications')
    expect(await screen.findByTestId('notif-friend-request-thu-ha')).toBeInTheDocument()
    await user.click(screen.getByTestId('notif-open-request-thu-ha'))
    expect(screen.getByTestId('friends-hub-page')).toHaveAttribute('data-mode', 'requests')
  })

  it('opens the selected peer Profile (not /profile) from Messenger ConversationDetailsPanel', async () => {
    const user = userEvent.setup()
    const navigatedRoutes: string[] = []
    const giaBaoConv = PREVIEW_CONVERSATIONS.find((c) => c.id === 'conv-gia-bao')!

    render(
      <ConversationDetailsPanel
        conversation={giaBaoConv}
        sharedImages={[]}
        onClose={() => {}}
        onToggleMute={() => {}}
        onOpenImage={() => {}}
        onNavigate={(route) => navigatedRoutes.push(route)}
      />
    )

    await user.click(screen.getByTestId('messenger-profile-shortcut-btn'))
    expect(navigatedRoutes).toEqual(['/profile/gia-bao'])
  })

  it('renders loading, error, offline, and suggestion dismiss/restore states cleanly', async () => {
    const user = userEvent.setup()
    useFriendsStore.getState().setNetworkPreviewMode('loading')
    renderFriendsApp(['/friends'])
    expect(screen.getByTestId('friends-loading-skeletons')).toBeInTheDocument()

    useFriendsStore.getState().setNetworkPreviewMode('error')
    expect(await screen.findByTestId('friends-error-banner')).toBeInTheDocument()

    useFriendsStore.getState().setNetworkPreviewMode('offline')
    expect(await screen.findByTestId('friends-offline-banner')).toBeInTheDocument()

    useFriendsStore.getState().setNetworkPreviewMode('ready')
    await user.click(screen.getByTestId('friends-tab-suggestions'))
    await user.click(screen.getByTestId('dismiss-suggestion-btn-minh-khoi'))
    expect(screen.queryByTestId('suggestion-card-minh-khoi')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('restore-suggestions-btn'))
    expect(screen.getByTestId('suggestion-card-minh-khoi')).toBeInTheDocument()
  })
})
