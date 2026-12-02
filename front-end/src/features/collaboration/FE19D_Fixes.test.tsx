import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { MessagesPage } from '@/features/messages/MessagesPage'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import { useUiStore } from '@/stores/uiStore'
import { SharedQuestProjectPanel } from './SharedQuestProjectPanel'
import { TaskShareCollabSheet } from './TaskShareCollabSheet'

describe('FE-19D Final Four P1 Fixes (F-01, F-02, F-03, F-04)', () => {
  beforeEach(() => {
    useMockProfileStore.getState().activateMockSession()
    useFriendsStore.getState().resetDemoState()
    useMessengerStore.getState().clearPrivateSession()
    useNotificationsStore.getState().resetDemoState()
    useFoxEventOverlayStore.getState().resetForTests()
    useSocialCollaborationStore.getState().resetDemoState()
    useUiStore.setState({ reducedMotion: true })
  })

  it('F-01: enforces sender vs invitee authorization in store & UI, classifies Task Collaboration under TASKS, and supports sender cancellation', async () => {
    const res = useSocialCollaborationStore.getState().inviteTaskCollaboration({
      taskId: 't-own-1',
      title: 'Viết tài liệu kiến trúc',
      inviteeUserIds: ['user-giahuy'],
    })
    expect(res.ok).toBe(true)
    const inv = res.ok ? res.data!.invitation : null
    expect(inv).not.toBeNull()

    // Notification is categorized under TASK_HABIT (NOT CHALLENGES)
    const notif = useNotificationsStore.getState().items.find((n) => n.invitationId === inv!.id)
    expect(notif?.category).toBe('TASK_HABIT')

    // Store rejects sender trying to accept or decline their own invitation
    const selfAccept = useSocialCollaborationStore.getState().acceptInvitation(inv!.id, 'user-self')
    expect(!selfAccept.ok && selfAccept.code).toBe('UNAUTHORIZED')
    const selfDecline = useSocialCollaborationStore.getState().declineInvitation(inv!.id, 'user-self')
    expect(!selfDecline.ok && selfDecline.code).toBe('UNAUTHORIZED')

    // Messenger renders sender state ("Đã gửi · Đang chờ phản hồi" + "Hủy lời mời"), NO Accept/Decline
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/messages?conv=${inv!.conversationId}`]}>
          <Routes>
            <Route path="/messages" element={<MessagesPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(screen.queryByTestId(`messenger-inv-accept-${inv!.id}`)).not.toBeInTheDocument()
    expect(screen.queryByTestId(`messenger-inv-decline-${inv!.id}`)).not.toBeInTheDocument()
    expect(screen.getByTestId(`messenger-inv-cancel-${inv!.id}`)).toBeInTheDocument()

    // Eligible invitee CAN accept cleanly
    const inviteeAccept = useSocialCollaborationStore.getState().acceptInvitation(inv!.id, 'user-giahuy')
    expect(inviteeAccept.ok).toBe(true)
    // Already processed invitation cannot be accepted again
    expect(
      useSocialCollaborationStore.getState().acceptInvitation(inv!.id, 'user-giahuy').ok
    ).toBe(false)

    // Sender can cancel another pending invitation
    const res2 = useSocialCollaborationStore.getState().inviteTaskCollaboration({
      taskId: 't-own-2',
      title: 'Ôn thi cuối kỳ',
      inviteeUserIds: ['user-giabao'],
    })
    const inv2 = res2.ok ? res2.data!.invitation : null
    expect(useSocialCollaborationStore.getState().cancelInvitation(inv2!.id, 'user-self').ok).toBe(
      true
    )
    expect(
      useSocialCollaborationStore.getState().acceptInvitation(inv2!.id, 'user-giabao').ok
    ).toBe(false)
  })

  it('F-02: resolves exact 1:1 conversation for Gia Huy & Gia Bảo (never Minh Anh) and requires explicit group selection', async () => {
    const user = userEvent.setup()
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const minhAnhBefore = useMessengerStore.getState().messagesByConv['conv-minh-anh'].length

    // 1. Invite Gia Huy -> lands in conv-gia-huy, NEVER conv-minh-anh
    const { unmount } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <TaskShareCollabSheet
            open
            taskId="t-f02-huy"
            taskTitle="Chạy bộ 5km"
            isTaskCompleted={false}
            initialTab="collaborate"
            onClose={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>
    )
    await user.click(screen.getByTestId('task-collab-peer-gia-huy'))
    await user.click(screen.getByTestId('task-collab-submit-btn'))
    expect(useMessengerStore.getState().messagesByConv['conv-minh-anh']).toHaveLength(minhAnhBefore)
    expect(useMessengerStore.getState().messagesByConv['conv-gia-huy']?.length).toBeGreaterThan(0)
    unmount()

    // 2. Invite Gia Bảo -> lands in conv-gia-bao
    const giaBaoBefore = useMessengerStore.getState().messagesByConv['conv-gia-bao'].length
    const resBao = useSocialCollaborationStore.getState().inviteTaskCollaboration({
      taskId: 't-f02-bao',
      title: 'Luyện đề IELTS',
      inviteeUserIds: ['user-giabao'],
    })
    expect(resBao.ok && resBao.data?.collaboration.conversationId).toBe('conv-gia-bao')
    expect(useMessengerStore.getState().messagesByConv['conv-gia-bao']).toHaveLength(
      giaBaoBefore + 1
    )

    // 3. Group invite (2 peers) without explicit group choice shows error and does NOT fall back
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <TaskShareCollabSheet
            open
            taskId="t-f02-group"
            taskTitle="Tổng ôn nhóm"
            isTaskCompleted={false}
            initialTab="collaborate"
            onClose={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>
    )
    await user.click(screen.getByTestId('task-collab-peer-gia-huy'))
    await user.click(screen.getByTestId('task-collab-peer-gia-bao'))
    await user.click(screen.getByTestId('task-collab-submit-btn'))
    expect(screen.getByTestId('task-social-sheet-feedback')).toHaveTextContent(/chọn nhóm chat/i)
    expect(useMessengerStore.getState().messagesByConv['conv-minh-anh']).toHaveLength(minhAnhBefore)
  })

  it('F-04: resolves SharedQuestProjectPanel strictly by questId and shows empty state for unlinked quests', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { rerender } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <SharedQuestProjectPanel questId="collab-preview-1" />
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(screen.getByText(/Sprint hoàn thiện đồ án cuối kỳ/i)).toBeInTheDocument()
    expect(screen.queryByText(/Chinh phục IELTS 7\.0/i)).not.toBeInTheDocument()

    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <SharedQuestProjectPanel questId="goal-1" />
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(screen.getByText(/Chinh phục IELTS 7\.0/i)).toBeInTheDocument()

    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <SharedQuestProjectPanel questId="personal-quest-no-project" />
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(screen.getByTestId('quest-project-empty')).toBeInTheDocument()
  })
})
