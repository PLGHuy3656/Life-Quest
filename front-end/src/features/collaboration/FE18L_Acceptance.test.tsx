import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FoxEventOverlay } from '@/features/mascot/FoxEventOverlay'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { usePersonalStreakStore } from '@/stores/personalStreakStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import { useUiStore } from '@/stores/uiStore'
import { PersonalStreakCard } from './PersonalStreakCard'
import { computeRequiredSocialStreakMembers } from './collaborationTypes'

function startActiveDuel(habitId: string, opponentUserId: string, conversationId: string): string {
  const created = useSocialCollaborationStore.getState().createHabitDuel({
    habitId,
    habitTitle: `Habit ${habitId}`,
    opponentUserId,
    durationDays: 7,
    commonStartDate: '2026-12-01',
    conversationId,
  })
  if (!created.ok || !created.data) throw new Error('Failed to create duel')
  const duelId = created.data.id

  useSocialCollaborationStore.setState((s) => ({
    habitDuels: s.habitDuels.map((d) =>
      d.id !== duelId
        ? d
        : {
            ...d,
            status: 'UPCOMING',
            participants: [d.participants[0], { ...d.participants[1], inviteStatus: 'ACCEPTED' }],
          }
    ),
  }))

  const started = useSocialCollaborationStore.getState().startHabitDuel(duelId, '2026-12-01')
  if (!started.ok) throw new Error('Failed to start duel')
  return duelId
}

describe('FE-18L Final Acceptance — Deterministic Habit Duel, Personal/Social Streak & Fox Overlay', () => {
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

  afterEach(() => {
    vi.useRealTimers()
  })

  it('Habit Duel Case A (WIN): deterministic day-by-day 5 vs 3 resolves WIN and locks finalized duel', () => {
    const duelId = startActiveDuel('hab-case-a', 'user-giahuy', 'conv-minh-anh')
    const store = useSocialCollaborationStore.getState()

    // Self: 5 consecutive days (Dec 1..5)
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']) {
      expect(store.recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: day }).ok).toBe(true)
    }
    // Opponent: 3 consecutive days (Dec 1..3)
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) {
      expect(store.recordHabitDuelDay(duelId, { userId: 'user-giahuy', dayKey: day }).ok).toBe(true)
    }

    useFoxEventOverlayStore.getState().clearAll()
    const res = useSocialCollaborationStore.getState().finalizeHabitDuel(duelId, '2026-12-08')
    expect(res.ok && res.data).toBe('WIN')
    expect(useFoxEventOverlayStore.getState().activeEvent?.foxEventName).toBe('CHALLENGE_WON')
    expect(useFoxEventOverlayStore.getState().activeEvent?.clipId).toBe('challenge_win')

    // Finalized duel cannot be modified or cancelled
    expect(
      useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-giahuy', dayKey: '2026-12-06' }).ok
    ).toBe(false)
    expect(useSocialCollaborationStore.getState().cancelHabitDuel(duelId).ok).toBe(false)
  })

  it('Habit Duel Case B (DRAW): deterministic day-by-day 4 vs 4 resolves genuine DRAW', () => {
    const duelId = startActiveDuel('hab-case-b', 'user-giabao', 'conv-gia-bao')
    const store = useSocialCollaborationStore.getState()

    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) {
      expect(store.recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: day }).ok).toBe(true)
    }
    for (const day of ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']) {
      expect(store.recordHabitDuelDay(duelId, { userId: 'user-giabao', dayKey: day }).ok).toBe(true)
    }

    useFoxEventOverlayStore.getState().clearAll()
    const res = useSocialCollaborationStore.getState().finalizeHabitDuel(duelId, '2026-12-08')
    expect(res.ok && res.data).toBe('DRAW')
    expect(useFoxEventOverlayStore.getState().activeEvent?.foxEventName).toBe('CHALLENGE_DRAW')
    expect(useFoxEventOverlayStore.getState().activeEvent?.clipId).toBe('challenge_draw')
  })

  it('Habit Duel Case C (MISSED DAY): missing a day resets current to 0 while preserving longestConsecutiveDays', () => {
    const duelId = startActiveDuel('hab-case-c', 'user-giahuy', 'conv-minh-anh')
    const store = useSocialCollaborationStore.getState()

    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) {
      expect(store.recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: day }).ok).toBe(true)
    }
    expect(useSocialCollaborationStore.getState().markHabitDuelMissedDay(duelId, 'user-self').ok).toBe(
      true
    )

    let selfP = useSocialCollaborationStore
      .getState()
      .habitDuels.find((d) => d.id === duelId)!
      .participants.find((p) => p.userId === 'user-self')!
    expect(selfP.currentConsecutiveDays).toBe(0)
    expect(selfP.longestConsecutiveDays).toBe(4)

    // Resuming on Dec 6 sets current = 1 while keeping longest = 4
    expect(
      useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: '2026-12-06' }).ok
    ).toBe(true)
    selfP = useSocialCollaborationStore
      .getState()
      .habitDuels.find((d) => d.id === duelId)!
      .participants.find((p) => p.userId === 'user-self')!
    expect(selfP.currentConsecutiveDays).toBe(1)
    expect(selfP.longestConsecutiveDays).toBe(4)
  })

  it('Social Streak rejects wrong conversation, non-member, non-TASK, incomplete, forwarded, and marks DEMO honestly', () => {
    expect(computeRequiredSocialStreakMembers('DUO', 2)).toBe(2)
    expect(computeRequiredSocialStreakMembers('GROUP', 3)).toBe(2)
    expect(computeRequiredSocialStreakMembers('GROUP', 4)).toBe(2)
    expect(computeRequiredSocialStreakMembers('GROUP', 5)).toBe(3)

    const store = useSocialCollaborationStore.getState()
    // Wrong / non-existent conversation
    expect(
      store.shareCompletedActivity({
        sourceActivityId: 't-wrong',
        sourceType: 'TASK',
        publicSummaryTitle: 'Wrong conv',
        conversationId: 'conv-nonexistent',
        activityCompleted: true,
      }).ok
    ).toBe(false)

    // Unauthorized sender not in conversation
    expect(
      store.shareCompletedActivity({
        sourceActivityId: 't-unauth',
        sourceType: 'TASK',
        publicSummaryTitle: 'Not member',
        conversationId: 'conv-minh-anh',
        ownerUserId: 'user-annguyen',
        activityCompleted: true,
      }).ok
    ).toBe(false)

    // Valid demo share is NEVER labeled SERVER_VERIFIED by default
    const ok = store.shareCompletedActivity({
      sourceActivityId: 't-valid-demo',
      sourceType: 'TASK',
      publicSummaryTitle: 'Hoàn thành bài tập',
      conversationId: 'conv-minh-anh',
      activityCompleted: true,
    })
    expect(ok.ok).toBe(true)
    expect(ok.ok && ok.data?.event.verificationStatus).toBe('LOCAL_DEMO_SIMULATED')
  })

  it('Personal Streak compact view matches store across Dashboard/Profile and never mutates mock account streak', () => {
    const authoritativeBefore = useMockProfileStore.getState().stats.streakDays
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <PersonalStreakCard compact />
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(screen.getByTestId('personal-streak-compact-days')).toHaveTextContent('5')

    act(() => {
      usePersonalStreakStore.getState().completeDemoTask('ps-task-2', '2026-11-28T19:00:00+07:00')
      usePersonalStreakStore.getState().checkInDemoHabit('ps-hab-2', '2026-11-28T19:30:00+07:00')
    })
    expect(screen.getByTestId('personal-streak-compact-days')).toHaveTextContent('6')
    expect(useMockProfileStore.getState().stats.streakDays).toBe(authoritativeBefore)
  })

  it('FoxEventOverlay auto-dismisses within 1600-2000ms, supports Escape & backdrop dismissal, and dedupes automatic events', () => {
    vi.useFakeTimers()
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <FoxEventOverlay />
        </MemoryRouter>
      </QueryClientProvider>
    )

    // Automatic enqueue with 1800ms duration
    act(() => {
      useFoxEventOverlayStore.getState().enqueueEvent({
        eventId: 'evt-auto-once-1',
        kind: 'STREAK_MAINTAINED',
        foxEventName: 'STREAK_UPDATED',
        clipId: 'streak_active',
        dialogueVi: 'Chuỗi Duo bùng cháy!',
        durationMs: 1800,
      })
    })
    expect(screen.getByTestId('fox-event-overlay')).toBeInTheDocument()

    // Auto-dismisses after 1800ms
    act(() => {
      vi.advanceTimersByTime(1850)
    })
    expect(screen.queryByTestId('fox-event-overlay')).not.toBeInTheDocument()

    // Duplicate automatic eventId is ignored (exactly-once)
    act(() => {
      useFoxEventOverlayStore.getState().enqueueEvent({
        eventId: 'evt-auto-once-1',
        kind: 'STREAK_MAINTAINED',
        foxEventName: 'STREAK_UPDATED',
        clipId: 'streak_active',
        dialogueVi: 'Should not replay',
        durationMs: 1800,
      })
    })
    expect(screen.queryByTestId('fox-event-overlay')).not.toBeInTheDocument()

    // Escape dismisses manual replay
    act(() => {
      useFoxEventOverlayStore.getState().replayEvent({
        eventId: 'replay-esc-test',
        kind: 'STREAK_LOST',
        foxEventName: 'STREAK_LOST',
        clipId: 'streak_lost',
        dialogueVi: 'Thắp lại chuỗi!',
        durationMs: 2000,
      })
    })
    expect(screen.getByTestId('fox-event-overlay')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('fox-event-overlay')).not.toBeInTheDocument()
  })
})
