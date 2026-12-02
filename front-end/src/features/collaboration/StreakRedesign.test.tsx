import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { FoxEventOverlay } from '@/features/mascot/FoxEventOverlay'
import { DEMO_TODAY_KEY } from '@/stores/challengesStore'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { usePersonalStreakStore } from '@/stores/personalStreakStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import { useUiStore } from '@/stores/uiStore'
import { MessengerStreakCard } from './MessengerStreakCard'
import { PersonalStreakCard } from './PersonalStreakCard'

function renderWithOverlay(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        {ui}
        <FoxEventOverlay />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('FE-18I Personal Streak & TASK-Only Social Streak Redesign + Fox Replay', () => {
  beforeEach(() => {
    useMockProfileStore.getState().activateMockSession()
    useFriendsStore.getState().resetDemoState()
    useMessengerStore.getState().clearPrivateSession()
    useNotificationsStore.getState().resetDemoState()
    useFoxEventOverlayStore.getState().resetForTests()
    usePersonalStreakStore.getState().resetDemoState()
    useSocialCollaborationStore.getState().resetDemoState()
    useUiStore.setState({ reducedMotion: true })
  })

  it('enforces Personal Streak mixed Task+Habit on-time rules, future-task exclusion, late-completion rejection, duplicate guard, and neutral day policy', () => {
    const store = usePersonalStreakStore.getState()

    // Initial: 1/2 tasks, 1/2 habits -> AT_RISK (5 days)
    expect(store.currentStreak).toBe(5)
    expect(store.state).toBe('AT_RISK')

    // Completing a future task (2026-11-30) MUST NOT qualify today prematurely
    const afterFuture = usePersonalStreakStore.getState().completeDemoTask('ps-task-future')
    expect(afterFuture?.status).toBe('AT_RISK')
    expect(usePersonalStreakStore.getState().currentStreak).toBe(5)

    // Completing today's task LATE (after 23:59) MUST NOT count as on-time
    const afterLate = usePersonalStreakStore
      .getState()
      .completeDemoTask('ps-task-2', '2026-11-29T00:15:00+07:00')
    expect(afterLate?.tasksCompletedOnTime).toBe(1)
    expect(afterLate?.status).toBe('AT_RISK')

    // Completing today's task ON TIME still waits for today's remaining habit
    const afterOnTimeTask = usePersonalStreakStore
      .getState()
      .completeDemoTask('ps-task-2', '2026-11-28T21:00:00+07:00')
    expect(afterOnTimeTask?.tasksCompletedOnTime).toBe(2)
    expect(afterOnTimeTask?.status).toBe('AT_RISK')

    // Checking in today's remaining habit ON TIME -> both pass -> MAINTAINED, streak 5 -> 6!
    const afterHabit = usePersonalStreakStore
      .getState()
      .checkInDemoHabit('ps-hab-2', '2026-11-28T21:15:00+07:00')
    expect(afterHabit?.status).toBe('MAINTAINED')
    expect(afterHabit?.streakIncremented).toBe(true)
    expect(usePersonalStreakStore.getState().currentStreak).toBe(6)

    // Re-evaluating the same day MUST NOT double-increment streak
    const dupEval = usePersonalStreakStore.getState().evaluateDay(DEMO_TODAY_KEY)
    expect(dupEval.streakIncremented).toBe(false)
    expect(usePersonalStreakStore.getState().currentStreak).toBe(6)

    // Neutral Day (0 scheduled Tasks & 0 scheduled Habits) -> NEUTRAL, no award, no loss!
    usePersonalStreakStore.getState().setScheduleForDay('2026-11-29', [], [])
    const neutral = usePersonalStreakStore.getState().evaluateDay('2026-11-29')
    expect(neutral.status).toBe('NEUTRAL')
    expect(neutral.streakIncremented).toBe(false)
    expect(usePersonalStreakStore.getState().currentStreak).toBe(6)

    // End-of-day cutoff with incomplete scheduled task -> LOST, streak resets to 0
    usePersonalStreakStore.getState().setScheduleForDay(
      '2026-11-30',
      [
        {
          id: 't-miss',
          title: 'Chưa làm',
          dueDayKey: '2026-11-30',
          dueAtIso: '2026-11-30T23:59:00+07:00',
          completedAtIso: null,
        },
      ],
      []
    )
    const lost = usePersonalStreakStore
      .getState()
      .evaluateDay('2026-11-30', { isEndOfDayCutoff: true })
    expect(lost.status).toBe('LOST')
    expect(usePersonalStreakStore.getState().currentStreak).toBe(0)
  })

  it('enforces Social Streak TASK-only eligibility (rejects HABIT & QUEST), Duo 2/2, and Personal/Social independence', () => {
    const personalBefore = usePersonalStreakStore.getState().currentStreak

    // HABIT check-in MUST be rejected for Social Streak
    const habitRejected = useSocialCollaborationStore.getState().shareCompletedActivity({
      sourceActivityId: 'hab-1',
      sourceType: 'HABIT',
      publicSummaryTitle: 'Uống nước',
      conversationId: 'conv-minh-anh',
      activityCompleted: true,
    })
    expect(habitRejected.ok).toBe(false)
    expect(!habitRejected.ok && habitRejected.code).toBe('INVALID_STATE_TRANSITION')

    // QUEST completion MUST be rejected for Social Streak
    const questRejected = useSocialCollaborationStore.getState().shareCompletedActivity({
      sourceActivityId: 'quest-1',
      sourceType: 'QUEST',
      publicSummaryTitle: 'Hoàn thành Quest',
      conversationId: 'conv-minh-anh',
      activityCompleted: true,
    })
    expect(questRejected.ok).toBe(false)

    // TASK completion accepted for Duo 2/2 (Minh Anh already shared today -> user-self makes 2/2 -> streak 6 -> 7)
    const duoOk = useSocialCollaborationStore.getState().shareCompletedActivity({
      sourceActivityId: 'task-duo-1',
      sourceType: 'TASK',
      publicSummaryTitle: 'Hoàn thành bài tập chương 5',
      conversationId: 'conv-minh-anh',
      activityCompleted: true,
    })
    expect(duoOk.ok).toBe(true)
    expect(duoOk.ok && duoOk.data?.streakMaintainedToday).toBe(true)
    expect(
      useSocialCollaborationStore
        .getState()
        .socialStreaks.find((s) => s.conversationId === 'conv-minh-anh')?.currentDays
    ).toBe(7)

    // Personal Streak remains completely independent
    expect(usePersonalStreakStore.getState().currentStreak).toBe(personalBefore)
  })

  it('renders MessengerStreakCard without auto-triggering Fox on open, and replays Fox on click WITHOUT mutating streak or notifications', async () => {
    const user = userEvent.setup()
    const daysBefore = useSocialCollaborationStore
      .getState()
      .socialStreaks.find((s) => s.conversationId === 'conv-group-run')!.currentDays
    const notifCountBefore = useNotificationsStore.getState().items.length

    renderWithOverlay(
      <>
        <PersonalStreakCard />
        <MessengerStreakCard conversationId="conv-group-run" />
      </>
    )

    // Opening chat MUST NOT auto-trigger Fox overlay
    expect(screen.getByTestId('messenger-chat-streak-card')).toBeInTheDocument()
    expect(screen.queryByTestId('fox-event-overlay')).not.toBeInTheDocument()

    // Explicit click replays Fox overlay with reduced-motion fallback
    await user.click(screen.getByTestId('messenger-chat-replay-fox-btn'))
    expect(screen.getByTestId('fox-event-overlay')).toBeInTheDocument()
    expect(screen.getByTestId('fox-event-overlay')).toHaveAttribute('data-reduced-motion', '1')

    // Zero mutation to Streak days or Notifications!
    expect(
      useSocialCollaborationStore
        .getState()
        .socialStreaks.find((s) => s.conversationId === 'conv-group-run')!.currentDays
    ).toBe(daysBefore)
    expect(useNotificationsStore.getState().items.length).toBe(notifCountBefore)

    // Skip dismisses and clicking Fox icon directly replays cleanly without mutating state
    await user.click(screen.getByTestId('fox-event-overlay-skip-btn'))
    expect(screen.queryByTestId('fox-event-overlay')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('messenger-chat-fox-tap'))
    expect(screen.getByTestId('fox-event-overlay')).toBeInTheDocument()
    expect(
      useSocialCollaborationStore
        .getState()
        .socialStreaks.find((s) => s.conversationId === 'conv-group-run')!.currentDays
    ).toBe(daysBefore)
  })

  it('FE-18K: enforces Personal Streak retroactive lock & compact view, rejects forwarded/out-of-policy Social shares, handles NEUTRAL membership, and prevents duplicate STREAK_LOST', () => {
    // 1. Personal Streak canonical fields & past/closed-day anti-manipulation lock
    const ps = usePersonalStreakStore.getState()
    expect(ps.currentStreakDays).toBe(5)
    expect(ps.bestStreakDays).toBe(12)
    expect(ps.qualifiedDayKeys).toHaveLength(5)
    expect(ps.dailyState).toBe('AT_RISK')

    // Attempting to rewrite a past day or re-evaluate a locked day never awards +1
    ps.setScheduleForDay('2026-11-25', [], [])
    const pastRes = usePersonalStreakStore.getState().evaluateDay('2026-11-25')
    expect(pastRes.streakIncremented).toBe(false)
    expect(usePersonalStreakStore.getState().currentStreakDays).toBe(5)

    // Compact PersonalStreakCard renders cleanly for Dashboard / Profile
    renderWithOverlay(<PersonalStreakCard compact />)
    expect(screen.getByTestId('personal-streak-compact')).toBeInTheDocument()
    expect(screen.getByTestId('personal-streak-compact-days')).toHaveTextContent('5')

    // 2. Social Streak rejects forwarded references & out-of-policy completions
    const fwd = useSocialCollaborationStore.getState().shareCompletedActivity({
      sourceActivityId: 't-fwd',
      sourceType: 'TASK',
      publicSummaryTitle: 'Task chuyển tiếp',
      conversationId: 'conv-minh-anh',
      activityCompleted: true,
      isForwardedReference: true,
    })
    expect(fwd.ok).toBe(false)

    const outOfPolicy = useSocialCollaborationStore.getState().shareCompletedActivity({
      sourceActivityId: 't-late-policy',
      sourceType: 'TASK',
      publicSummaryTitle: 'Task quá khung giờ',
      conversationId: 'conv-minh-anh',
      activityCompleted: true,
      isWithinValidTimePolicy: false,
    })
    expect(outOfPolicy.ok).toBe(false)

    // 3. Duplicate STREAK_LOST prevented & automatic Fox dedupe enforced
    const lost1 = useSocialCollaborationStore
      .getState()
      .evaluateMissedSocialStreakDay('conv-minh-anh', '2026-11-29')
    expect(lost1.ok).toBe(true)
    const lost2 = useSocialCollaborationStore
      .getState()
      .evaluateMissedSocialStreakDay('conv-minh-anh', '2026-11-29')
    expect(lost2.ok).toBe(false)

    // 4. Membership dropping below 2 -> NEUTRAL without rewriting dailyHistory
    const historyLenBefore = useSocialCollaborationStore
      .getState()
      .socialStreaks.find((s) => s.conversationId === 'conv-group-run')!.dailyHistory.length
    useSocialCollaborationStore
      .getState()
      .updateSocialStreakMembership('conv-group-run', ['user-self'])
    const updatedGroup = useSocialCollaborationStore
      .getState()
      .socialStreaks.find((s) => s.conversationId === 'conv-group-run')!
    expect(updatedGroup.state).toBe('NEUTRAL')
    expect(updatedGroup.dailyHistory).toHaveLength(historyLenBefore)
  })
})
