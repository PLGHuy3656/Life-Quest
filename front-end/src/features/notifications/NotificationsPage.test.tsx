import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { FriendsHubPage } from '@/features/friends/FriendsHubPage'
import { ProfileBoundaryPage } from '@/features/profile/ProfileBoundaryPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { shouldQueryLiveNotifications } from '@/hooks/useNotificationsData'
import { useAuthStore } from '@/stores/authStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import {
  formatUnreadBadge,
  projectBackendNotificationDto,
  useNotificationsStore,
} from '@/stores/notificationsStore'
import { NotificationBellDropdown } from './NotificationBellDropdown'
import { NotificationsPage } from './NotificationsPage'

function renderNotificationsApp(initialEntries: string[] = ['/notifications']) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <div style={{ padding: 8 }}>
          <NotificationBellDropdown testId="header-notifications-bell-btn" />
        </div>
        <Routes>
          <Route path="/" element={<div data-testid="home-route-stub">Home</div>} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/friends" element={<FriendsHubPage />} />
          <Route path="/friends/requests" element={<FriendsHubPage />} />
          <Route path="/profile/:userId" element={<ProfileBoundaryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/shop/wallet" element={<div data-testid="wallet-route-stub">Wallet</div>} />
          <Route path="/work/tasks" element={<div data-testid="tasks-route-stub">Tasks</div>} />
          <Route path="/work/habits" element={<div data-testid="habits-route-stub">Habits</div>} />
          <Route path="/work/quests" element={<div data-testid="quests-route-stub">Quests</div>} />
          <Route path="/messages" element={<div data-testid="messages-route-stub">Messages</div>} />
          <Route path="/challenges/:challengeId" element={<div data-testid="challenge-route-stub">Challenge</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('FE-17C Notifications Center, Bell Dropdown, Friends Sync & Edge States', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    useMockProfileStore.getState().deactivateMockSession()
    useFriendsStore.getState().resetDemoState()
    useNotificationsStore.getState().resetDemoState()
  })

  it('enforces guest query isolation, 99+ badge formatting, and Backend DTO LIVE projection', () => {
    expect(shouldQueryLiveNotifications('')).toBe(false)
    expect(shouldQueryLiveNotifications('   ')).toBe(false)
    expect(shouldQueryLiveNotifications('valid-jwt')).toBe(true)

    expect(formatUnreadBadge(0)).toBeNull()
    expect(formatUnreadBadge(7)).toBe('7')
    expect(formatUnreadBadge(100)).toBe('99+')

    const liveItem = projectBackendNotificationDto({
      id: 'srv-1',
      type: 'streak.at_risk',
      title: 'Chuỗi sắp mất',
      body: 'Hoàn thành nhiệm vụ ngay hôm nay',
      readAt: null,
      createdAt: '2026-11-28T10:00:00Z',
    })
    expect(liveItem.source).toBe('LIVE')
    expect(liveItem.isBackendSupportedEvent).toBe(true)
    expect(liveItem.category).toBe('FOX_STREAK')

    renderNotificationsApp(['/notifications'])
    // Strict guest sees guard card and zero unread badge on Bell
    expect(screen.getByTestId('notifications-guest-guard')).toBeInTheDocument()
    expect(screen.queryByTestId('header-notifications-badge')).not.toBeInTheDocument()
  })

  it('supports Bell open/close, unread badge, All/Unread tabs, category filters, mark-read, and mark-all-read', async () => {
    const user = userEvent.setup()
    useMockProfileStore.getState().activateMockSession()
    renderNotificationsApp(['/notifications'])

    expect(screen.getByTestId('header-notifications-badge')).toHaveTextContent('6')
    expect(screen.getByTestId('notifications-source-badge')).toHaveTextContent(/DEMO/i)

    // Bell dropdown open & Escape close
    await user.click(screen.getByTestId('header-notifications-bell-btn'))
    expect(screen.getByTestId('header-notifications-dropdown')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByTestId('header-notifications-dropdown')).not.toBeInTheDocument()

    // Filter by Unread + Friends category
    await user.click(screen.getByTestId('notifications-tab-unread'))
    await user.click(screen.getByTestId('notifications-cat-friends'))
    expect(screen.getByTestId('notif-card-notif-friend-req-thuha')).toBeInTheDocument()
    expect(screen.queryByTestId('notif-card-notif-streak-risk')).not.toBeInTheDocument()

    // Mark single item read
    await user.click(screen.getByTestId('notifications-cat-all'))
    await user.click(screen.getByTestId('notifications-tab-all'))
    await user.click(screen.getByTestId('notif-toggle-read-notif-streak-risk'))
    expect(screen.getByTestId('header-notifications-badge')).toHaveTextContent('5')

    // Mark all read
    await user.click(screen.getByTestId('notifications-mark-all-read-btn'))
    expect(screen.queryByTestId('header-notifications-badge')).not.toBeInTheDocument()
  })

  it('synchronizes Friend Request Accept/Decline bidirectionally with FE-16 friendsStore', async () => {
    const user = userEvent.setup()
    useMockProfileStore.getState().activateMockSession()
    renderNotificationsApp(['/notifications'])

    // Accept Thu Hà directly from notification card
    await user.click(screen.getByTestId('notif-accept-friend-thu-ha'))
    expect(screen.getByTestId('notif-accepted-state-thu-ha')).toBeInTheDocument()
    expect(useFriendsStore.getState().people.find((p) => p.slug === 'thu-ha')?.relation).toBe('FRIEND')

    // Decline Thảo Vy from Friends Store -> notification reflects resolved state automatically
    act(() => {
      useFriendsStore.getState().declineRequest('user-thaovy')
    })
    expect(screen.getByTestId('notif-resolved-state-thao-vy')).toBeInTheDocument()
  })

  it('handles safe navigation edge dialogs (FE18_PENDING, MISSING_DELETED, PERMISSION_REVOKED) and network states', async () => {
    const user = userEvent.setup()
    useMockProfileStore.getState().activateMockSession()
    renderNotificationsApp(['/notifications'])

    // P1-06: Habit Duel invite routes directly to /work/habits?duel=...
    await user.click(screen.getByTestId('notif-open-notif-duo-invite'))
    expect(screen.getByTestId('habits-route-stub')).toBeInTheDocument()

    // Navigate back to /notifications to test earlier edge dialogs
    await user.click(screen.getByTestId('header-notifications-bell-btn'))
    await user.click(screen.getByRole('link', { name: /xem tất cả/i }))

    // Load more to reveal earlier edge items
    await user.click(screen.getByTestId('notifications-load-more-btn'))

    // MISSING_DELETED dialog
    await user.click(screen.getByTestId('notif-open-notif-edge-deleted-task'))
    expect(screen.getByTestId('notif-missing-deleted-dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')

    // PERMISSION_REVOKED dialog
    await user.click(screen.getByTestId('notif-open-notif-edge-revoked-moment'))
    expect(screen.getByTestId('notif-permission-revoked-dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')

    // Loading, Error, Offline, Action Failed states
    act(() => {
      useNotificationsStore.getState().setNetworkMode('loading')
    })
    expect(screen.getByTestId('notifications-loading-skeletons')).toBeInTheDocument()

    act(() => {
      useNotificationsStore.getState().setNetworkMode('error')
    })
    expect(screen.getByTestId('notifications-error-banner')).toBeInTheDocument()

    act(() => {
      useNotificationsStore.getState().setNetworkMode('offline')
    })
    expect(screen.getByTestId('notifications-offline-banner')).toBeInTheDocument()

    act(() => {
      useNotificationsStore.getState().setNetworkMode('action_failed')
    })
    expect(screen.getByTestId('notifications-action-failed-banner')).toBeInTheDocument()
  })

  it('preserves Settings notification preferences with honest Chờ API & Chưa hỗ trợ labels', async () => {
    const user = userEvent.setup()
    renderNotificationsApp(['/settings'])

    await user.click(screen.getByTestId('settings-tab-notifications'))
    expect(screen.getByTestId('settings-notif-categories-preview')).toHaveTextContent(/Chờ API/i)
    expect(screen.getByTestId('settings-web-push-card')).toHaveTextContent(/Chưa hỗ trợ/i)
  })
})
