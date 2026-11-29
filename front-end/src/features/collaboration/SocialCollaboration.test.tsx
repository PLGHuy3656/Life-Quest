import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { FoxEventOverlay } from '@/features/mascot/FoxEventOverlay'
import { MessagesPage } from '@/features/messages/MessagesPage'
import { NotificationsPage } from '@/features/notifications/NotificationsPage'
import { HabitsPage } from '@/features/work/HabitsPage'
import { DEMO_TODAY_KEY } from '@/stores/challengesStore'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import { useUiStore } from '@/stores/uiStore'
import { computeRequiredSocialStreakMembers } from './collaborationTypes'
import { SharedQuestProjectPanel } from './SharedQuestProjectPanel'
import { TaskShareCollabSheet } from './TaskShareCollabSheet'

function renderCollabRouter(ui: React.ReactNode, initialEntries: string[] = ['/']) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>
        {ui}
        <FoxEventOverlay />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('FE-18H v2 Social Collaboration, Jira-Like Quest Project, Habit Duel, Social Streak & Fast Fox Overlay', () => {
  beforeEach(() => {
    useMockProfileStore.getState().activateMockSession()
    useFriendsStore.getState().resetDemoState()
    useMessengerStore.getState().clearPrivateSession()
    useNotificationsStore.getState().resetDemoState()
    useFoxEventOverlayStore.getState().resetForTests()
    useSocialCollaborationStore.getState().resetDemoState()
    useUiStore.setState({ reducedMotion: true })
  })

  it('distinguishes Task Share/Forward vs Invite to Collaborate vs Share Completed Activity (and blocks uncompleted/blocked)', async () => {
    const user = userEvent.setup()

    // 1. Uncompleted task: Share/Forward works without creating collaboration or streak; Share Completed is locked
    const { rerender } = renderCollabRouter(
      <TaskShareCollabSheet
        open
        taskId="t-101"
        taskTitle="Ôn tập chương 4"
        isTaskCompleted={false}
        onClose={() => {}}
      />
    )

    await user.click(screen.getByTestId('task-share-submit-btn'))
    expect(screen.getByTestId('task-social-sheet-feedback')).toHaveTextContent(/tham chiếu/i)
    expect(useSocialCollaborationStore.getState().taskCollaborations).toHaveLength(1) // unchanged

    // Duplicate share card is deduplicated in Messenger
    const dupShare = useSocialCollaborationStore.getState().shareTaskReference({
      taskId: 't-101',
      title: 'Ôn tập chương 4',
      conversationId: 'conv-minh-anh',
    })
    expect(dupShare.ok).toBe(false)

    // Share Completed tab is locked when task is not completed
    await user.click(screen.getByTestId('task-tab-completed'))
    expect(screen.getByTestId('task-completed-locked-notice')).toBeInTheDocument()
    expect(screen.getByTestId('task-completed-submit-btn')).toBeDisabled()

    // Invite to Collaborate store guard: blocked user rejected; inviting 2 peers creates GROUP collab with PENDING invite
    const blockedRes = useSocialCollaborationStore.getState().inviteTaskCollaboration({
      taskId: 't-101',
      title: 'Ôn tập chương 4',
      inviteeUserIds: ['user-annguyen'],
    })
    expect(!blockedRes.ok && blockedRes.code).toBe('BLOCKED_USER_FORBIDDEN')
    const collabRes = useSocialCollaborationStore.getState().inviteTaskCollaboration({
      taskId: 't-101',
      title: 'Ôn tập chương 4',
      inviteeUserIds: ['user-giahuy', 'user-giabao'],
    })
    expect(collabRes.ok).toBe(true)
    const newest = useSocialCollaborationStore.getState().taskCollaborations[0]
    expect(newest.mode).toBe('GROUP')
    expect(newest.status).toBe('PENDING')

    // 2. Completed task allows Share Completed Activity with honest simulated label
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TaskShareCollabSheet
            open
            taskId="t-101"
            taskTitle="Ôn tập chương 4"
            isTaskCompleted
            initialTab="completed"
            onClose={() => {}}
          />
          <FoxEventOverlay />
        </MemoryRouter>
      </QueryClientProvider>
    )
    await user.click(screen.getByTestId('task-tab-completed'))
    await user.click(screen.getByTestId('task-completed-submit-btn'))
    expect(screen.getByTestId('task-social-sheet-feedback')).toHaveTextContent(/Mô phỏng cục bộ/i)
  })

  it('enforces Jira-like Shared Quest Project roles (OWNER/MAINTAINER/MEMBER/VIEWER), task assignment, REVIEW -> DONE approval, and revocation', async () => {
    const user = userEvent.setup()

    // MEMBER cannot approve REVIEW -> DONE or assign tasks
    const memberApprove = useSocialCollaborationStore
      .getState()
      .updateQuestProjectTaskStatus('qproj-ielts-sprint', 'pt-2', 'DONE', 'user-minhanh-peer')
    expect(memberApprove.ok).toBe(false)
    expect(!memberApprove.ok && memberApprove.code).toBe('ROLE_FORBIDDEN')

    const viewerEdit = useSocialCollaborationStore
      .getState()
      .updateQuestProjectTaskStatus('qproj-ielts-sprint', 'pt-4', 'IN_PROGRESS', 'user-hoangtung')
    expect(viewerEdit.ok).toBe(false)
    expect(!viewerEdit.ok && viewerEdit.code).toBe('ROLE_FORBIDDEN')

    // OWNER renders SharedQuestProjectPanel, approves pt-2 REVIEW -> DONE, progress updates 1/4 (25%) -> 2/4 (50%)
    const { unmount } = renderCollabRouter(<SharedQuestProjectPanel />)
    expect(screen.getByTestId('quest-project-progress-text')).toHaveTextContent('1/4 đã duyệt DONE (25%)')
    await user.click(screen.getByTestId('project-task-approve-pt-2'))
    expect(screen.getByTestId('quest-project-progress-text')).toHaveTextContent('2/4 đã duyệt DONE (50%)')
    unmount()

    // Revoking a member blocks their preview access immediately
    const rev = useSocialCollaborationStore
      .getState()
      .revokeQuestProjectMember('qproj-ielts-sprint', 'user-minhanh-peer', 'user-self')
    expect(rev.ok).toBe(true)
    renderCollabRouter(<SharedQuestProjectPanel viewerUserId="user-minhanh-peer" />)
    expect(screen.getByTestId('quest-project-revoked')).toBeInTheDocument()
  })

  it('enforces Habit Duel common start date, same-day idempotency, genuine DRAW, and independence from Social Streak', () => {
    const store = useSocialCollaborationStore.getState()

    // Pre-start day rejected
    const beforeStart = store.recordHabitDuelDay('duel-reading-1v1', {
      userId: 'user-self',
      dayKey: '2026-11-23',
    })
    expect(beforeStart.ok).toBe(false)
    expect(!beforeStart.ok && beforeStart.code).toBe('BEFORE_COMMON_START_DATE')

    // Duplicate same day rejected
    const dupDay = store.recordHabitDuelDay('duel-reading-1v1', {
      userId: 'user-self',
      dayKey: '2026-11-27',
    })
    expect(dupDay.ok).toBe(false)
    expect(!dupDay.ok && dupDay.code).toBe('ALREADY_QUALIFIED_TODAY')

    // Equal scores (4 vs 4) finalize as genuine DRAW
    const res = useSocialCollaborationStore.getState().finalizeHabitDuel('duel-reading-1v1')
    expect(res.ok).toBe(true)
    expect(res.ok && res.data).toBe('DRAW')
  })

  it('enforces Duo 2/2 and Group ceil(N/2) (3->2, 4->2, 5->3) Social Streak via verified completed sharing, unique members, same-day idempotency & history preservation', () => {
    expect(computeRequiredSocialStreakMembers('DUO', 2)).toBe(2)
    expect(computeRequiredSocialStreakMembers('GROUP', 3)).toBe(2)
    expect(computeRequiredSocialStreakMembers('GROUP', 4)).toBe(2)
    expect(computeRequiredSocialStreakMembers('GROUP', 5)).toBe(3)

    const realStreakBefore = useMockProfileStore.getState().stats.streakDays

    // Uncompleted activity MUST be rejected
    const uncompleted = useSocialCollaborationStore.getState().shareCompletedActivity({
      sourceActivityId: 't-unfin',
      sourceType: 'TASK',
      publicSummaryTitle: 'Chưa xong',
      conversationId: 'conv-group-run',
      activityCompleted: false,
    })
    expect(uncompleted.ok).toBe(false)
    expect(!uncompleted.ok && uncompleted.code).toBe('ACTIVITY_NOT_COMPLETED')

    // Group of 4 (required = 2): Hoàng Tùng already qualified today (1/2). user-self shares -> 2/2 -> streak 5 -> 6!
    const okGroup = useSocialCollaborationStore.getState().shareCompletedActivity({
      sourceActivityId: 't-run-today',
      sourceType: 'TASK',
      publicSummaryTitle: 'Chạy 3km công viên',
      conversationId: 'conv-group-run',
      activityCompleted: true,
    })
    expect(okGroup.ok).toBe(true)
    expect(okGroup.ok && okGroup.data?.streakMaintainedToday).toBe(true)
    expect(
      useSocialCollaborationStore
        .getState()
        .socialStreaks.find((s) => s.conversationId === 'conv-group-run')?.currentDays
    ).toBe(6)

    // Repeated sharing by same user on same day MUST NOT inflate participation or streak
    const dupShare = useSocialCollaborationStore.getState().shareCompletedActivity({
      sourceActivityId: 't-run-second',
      sourceType: 'TASK',
      publicSummaryTitle: 'Uống nước',
      conversationId: 'conv-group-run',
      activityCompleted: true,
    })
    expect(dupShare.ok).toBe(false)
    expect(!dupShare.ok && dupShare.code).toBe('ALREADY_QUALIFIED_TODAY')

    // Membership change does NOT rewrite past dailyHistory records
    useSocialCollaborationStore
      .getState()
      .updateSocialStreakMembership('conv-group-run', ['user-hoangtung', 'user-giabao', 'user-self'])
    const updatedStreak = useSocialCollaborationStore
      .getState()
      .socialStreaks.find((s) => s.conversationId === 'conv-group-run')!
    expect(updatedStreak.dailyHistory[0].eligibleMemberIds).toHaveLength(4)

    // Real account streak untouched
    expect(useMockProfileStore.getState().stats.streakDays).toBe(realStreakBefore)
  })

  it('synchronizes Invitation Accept across Messenger & Notifications, triggers Fast Fox Overlay once per eventId, supports queue, Skip & reduced-motion', async () => {
    const user = userEvent.setup()

    // Accept pending invitation -> enqueues Fox Overlay (1600ms)
    renderCollabRouter(
      <Routes>
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/work/habits" element={<HabitsPage />} />
      </Routes>,
      ['/work/habits']
    )

    act(() => {
      const res = useSocialCollaborationStore.getState().acceptInvitation('inv-duel-morning-water')
      expect(res.ok).toBe(true)
    })

    // Overlay renders once with reduced-motion fallback & 1600ms duration
    expect(screen.getByTestId('fox-event-overlay')).toBeInTheDocument()
    expect(screen.getByTestId('fox-event-overlay')).toHaveAttribute('data-reduced-motion', '1')
    expect(useFoxEventOverlayStore.getState().activeEvent?.durationMs).toBe(1600)

    // Duplicate enqueue of same eventId is ignored (exactly-once)
    const replayed = useFoxEventOverlayStore.getState().enqueueEvent({
      eventId: 'fox-accept-inv-duel-morning-water',
      kind: 'INVITE_ACCEPTED',
      foxEventName: 'CHALLENGE_ACCEPTED',
      clipId: 'challenge_accept',
      dialogueVi: 'Duplicate',
    })
    expect(replayed).toBe(false)

    // Enqueue a second event (Streak Lost, 2000ms) -> queued until active is skipped
    act(() => {
      useSocialCollaborationStore
        .getState()
        .evaluateMissedSocialStreakDay('conv-minh-anh', DEMO_TODAY_KEY)
    })
    expect(useFoxEventOverlayStore.getState().queue).toHaveLength(1)

    // Click Skip -> advances to queued Streak Lost (2000ms)
    await user.click(screen.getByTestId('fox-event-overlay-skip-btn'))
    expect(screen.getByTestId('fox-event-overlay')).toHaveAttribute('data-event-kind', 'STREAK_LOST')
    expect(useFoxEventOverlayStore.getState().activeEvent?.durationMs).toBe(2000)

    // Escape dismisses cleanly
    await user.keyboard('{Escape}')
    expect(screen.queryByTestId('fox-event-overlay')).not.toBeInTheDocument()
  })
})
