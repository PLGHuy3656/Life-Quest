import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { MessagesPage } from '@/features/messages/MessagesPage'
import { DEMO_TODAY_KEY } from '@/stores/challengesStore'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import { useUiStore } from '@/stores/uiStore'
import { HabitDuelStreakSheet } from './HabitDuelStreakSheet'

describe('FE-18J Habit Duel 1v1 — Simplified Challenge Lifecycle, Consecutive Scoring, Messenger & Privacy', () => {
  beforeEach(() => {
    useMockProfileStore.getState().activateMockSession()
    useFriendsStore.getState().resetDemoState()
    useMessengerStore.getState().clearPrivateSession()
    useNotificationsStore.getState().resetDemoState()
    useFoxEventOverlayStore.getState().resetForTests()
    useSocialCollaborationStore.getState().resetDemoState()
    useUiStore.setState({ reducedMotion: true })
  })

  it('enforces 2 participants, 7/14/30d setup, FRIEND-only privacy, blocked rejection, INVITED start, and duplicate prevention', () => {
    const store = useSocialCollaborationStore.getState()

    // Non-friend group member rejected (group !== friend)
    const nonFriend = store.createHabitDuel({
      habitId: 'hab-1',
      habitTitle: 'Đọc sách',
      opponentUserId: 'user-hoangtung',
      durationDays: 14,
      commonStartDate: '2026-11-29',
    })
    expect(!nonFriend.ok && nonFriend.code).toBe('FRIEND_REQUIRED')

    // Blocked user rejected
    const blocked = store.createHabitDuel({
      habitId: 'hab-1',
      habitTitle: 'Đọc sách',
      opponentUserId: 'user-annguyen',
      durationDays: 7,
      commonStartDate: '2026-11-29',
    })
    expect(!blocked.ok && blocked.code).toBe('BLOCKED_USER_FORBIDDEN')

    // Valid 14-day duel starts strictly in INVITED (never starts immediately)
    const created = store.createHabitDuel({
      habitId: 'hab-30',
      habitTitle: 'Thiền 10 phút mỗi sáng',
      opponentUserId: 'user-giahuy',
      durationDays: 14,
      commonStartDate: '2026-11-29',
      conversationId: 'conv-minh-anh',
    })
    expect(created.ok).toBe(true)
    expect(created.ok && created.data?.mode).toBe('HABIT_DUEL')
    expect(created.ok && created.data?.status).toBe('INVITED')
    expect(created.ok && created.data?.durationDays).toBe(14)
    expect(created.ok && created.data?.endDate).toBe('2026-12-13')
    expect(created.ok && created.data?.participants).toHaveLength(2)

    // Duplicate active/pending invitation for same pair & habit rejected
    const dup = useSocialCollaborationStore.getState().createHabitDuel({
      habitId: 'hab-30',
      habitTitle: 'Thiền 10 phút mỗi sáng',
      opponentUserId: 'user-giahuy',
      durationDays: 30,
      commonStartDate: '2026-11-29',
    })
    expect(!dup.ok && dup.code).toBe('DUPLICATE_INVITATION')

    // Notification deep-links to conversation
    const notif = useNotificationsStore
      .getState()
      .items.find((n) => n.id === `notif-duel-inv-${created.ok ? created.data!.id : ''}`)
    expect(notif?.destination.route).toBe('/messages?conv=conv-minh-anh')
  })

  it('tracks consecutive days, resets current on missed day while preserving longestConsecutiveDays, rejects boundaries/duplicates/early finalization, and scores WIN/LOSE/DRAW by longestConsecutiveDays', () => {
    // 1. Create & start a fresh 7-day duel (2026-12-01 -> 2026-12-08)
    const created = useSocialCollaborationStore.getState().createHabitDuel({
      habitId: 'hab-run',
      habitTitle: 'Chạy bộ 20 phút',
      opponentUserId: 'user-giabao',
      durationDays: 7,
      commonStartDate: '2026-12-01',
      conversationId: 'conv-gia-bao',
    })
    const duelId = created.ok ? created.data!.id : ''

    // Accept opponent manually -> UPCOMING, then start on 2026-12-01 -> ACTIVE + Fox challenge_start
    useSocialCollaborationStore.setState((s) => ({
      habitDuels: s.habitDuels.map((d) =>
        d.id !== duelId
          ? d
          : {
              ...d,
              status: 'UPCOMING',
              participants: [
                d.participants[0],
                { ...d.participants[1], inviteStatus: 'ACCEPTED' },
              ],
            }
      ),
    }))
    // Starting before commonStartDate fails
    expect(
      !useSocialCollaborationStore.getState().startHabitDuel(duelId, '2026-11-30').ok
    ).toBe(true)
    // Starting on commonStartDate succeeds & emits Fox challenge_start
    expect(useSocialCollaborationStore.getState().startHabitDuel(duelId, '2026-12-01').ok).toBe(
      true
    )
    expect(useFoxEventOverlayStore.getState().activeEvent?.clipId).toBe('challenge_start')

    // Pre-start & post-end boundaries rejected
    expect(
      !useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: '2026-11-30' }).ok
    ).toBe(true)
    expect(
      !useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: '2026-12-09' }).ok
    ).toBe(true)

    // Self: 3 consecutive days (Dec 1, 2, 3), misses Dec 4 (current -> 0, longest stays 3), checks in Dec 5 (current -> 1, longest stays 3)
    expect(
      useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: '2026-12-01' }).ok
    ).toBe(true)
    // Duplicate same day rejected
    expect(
      !useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: '2026-12-01' }).ok
    ).toBe(true)
    expect(
      useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: '2026-12-02' }).ok
    ).toBe(true)
    expect(
      useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: '2026-12-03' }).ok
    ).toBe(true)
    useSocialCollaborationStore.getState().markHabitDuelMissedDay(duelId, 'user-self')
    let selfP = useSocialCollaborationStore
      .getState()
      .habitDuels.find((d) => d.id === duelId)!
      .participants.find((p) => p.userId === 'user-self')!
    expect(selfP.currentConsecutiveDays).toBe(0)
    expect(selfP.longestConsecutiveDays).toBe(3)

    expect(
      useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-self', dayKey: '2026-12-05' }).ok
    ).toBe(true)
    selfP = useSocialCollaborationStore
      .getState()
      .habitDuels.find((d) => d.id === duelId)!
      .participants.find((p) => p.userId === 'user-self')!
    expect(selfP.currentConsecutiveDays).toBe(1)
    expect(selfP.longestConsecutiveDays).toBe(3)

    // Opponent (Gia Bảo): 2 consecutive days (Dec 1, 2) -> longest = 2
    expect(
      useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-giabao', dayKey: '2026-12-01' }).ok
    ).toBe(true)
    expect(
      useSocialCollaborationStore
        .getState()
        .recordHabitDuelDay(duelId, { userId: 'user-giabao', dayKey: '2026-12-02' }).ok
    ).toBe(true)

    // Cannot finalize early (Dec 6 < Dec 8)
    const early = useSocialCollaborationStore.getState().finalizeHabitDuel(duelId, '2026-12-06')
    expect(!early.ok && early.code).toBe('DUEL_NOT_ENDED_YET')

    // Finalize on Dec 8 -> Self wins (3 > 2), Fox plays challenge_win, cannot finalize again
    useFoxEventOverlayStore.getState().clearAll()
    const winRes = useSocialCollaborationStore.getState().finalizeHabitDuel(duelId, '2026-12-08')
    expect(winRes.ok && winRes.data).toBe('WIN')
    expect(useFoxEventOverlayStore.getState().activeEvent?.clipId).toBe('challenge_win')
    expect(!useSocialCollaborationStore.getState().finalizeHabitDuel(duelId, '2026-12-09').ok).toBe(
      true
    )

    // Expired invitation cannot be accepted
    expect(
      useSocialCollaborationStore.getState().expireHabitDuelInvitation('duel-water-1v1').ok
    ).toBe(true)
    expect(
      !useSocialCollaborationStore.getState().acceptInvitation('inv-duel-morning-water').ok
    ).toBe(true)
  })

  it('renders compact 7/14/30d Habit Duel sheet and embeds synced Habit Duel card in 1:1 Messenger', async () => {
    const user = userEvent.setup()
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const { unmount } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <HabitDuelStreakSheet
            open
            habitId="hab-yoga"
            habitTitle="Giãn cơ 15 phút"
            onClose={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>
    )

    await user.click(screen.getByTestId('habit-duel-opp-gia-bao'))
    await user.click(screen.getByTestId('habit-duel-duration-30'))
    await user.click(screen.getByTestId('habit-duel-submit-btn'))
    expect(screen.getByTestId('habit-duel-sheet-feedback')).toHaveTextContent(/30 ngày/i)
    unmount()

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/messages?conv=conv-gia-bao']}>
          <Routes>
            <Route path="/messages" element={<MessagesPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    )

    const duelCard = screen.getByTestId('messenger-social-card-habit_duel_invite')
    expect(duelCard).toBeInTheDocument()
    expect(duelCard).toHaveAttribute('data-duel-status', 'INVITED')
    expect(duelCard).toHaveTextContent(/Giãn cơ 15 phút/i)
    expect(duelCard).toHaveTextContent(/30 ngày/i)

    // Demo today key sanity check
    expect(DEMO_TODAY_KEY).toBe('2026-11-28')
  })
})
