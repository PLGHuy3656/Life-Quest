import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShareProofToSocialModal } from './ShareProofToSocialModal'
import { HabitDetailModal } from '@/features/work/HabitDetailModal'
import { socialApi, type LiveSocialPost } from '@/services/api/socialApi'

vi.mock('@/hooks/usePrivatePhoto', () => ({
  usePrivatePhoto: (pointer: string | null) => (pointer ? `blob:mock-auth-${pointer}` : null)
}))

vi.mock('@/services/api/socialApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api/socialApi')>()
  return {
    ...actual,
    socialApi: {
      ...actual.socialApi,
      createPost: vi.fn()
    }
  }
})

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  })
  return {
    qc,
    ...render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    )
  }
}

describe('FINAL-HOTFIX-01: ShareProofToSocialModal & Habit historical occurrence sharing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('attaches existing authenticated proof, defaults to FRIENDS, never auto-publishes, and cancels cleanly', () => {
    const onClose = vi.fn()
    renderWithProviders(
      <ShareProofToSocialModal
        open
        executionId="exec-task-111"
        title="Đọc 20 trang sách"
        proofUrl="/api/v1/media/proof-111"
        onClose={onClose}
      />
    )

    expect(socialApi.createPost).not.toHaveBeenCalled()
    const img = screen.getByTestId('share-proof-preview-img') as HTMLImageElement
    expect(img.src).toContain('blob:mock-auth-/api/v1/media/proof-111')
    expect(screen.getByTestId('share-proof-visibility-FRIENDS')).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByTestId('share-proof-cancel-btn'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(socialApi.createPost).not.toHaveBeenCalled()
  })

  it('publishes EXECUTION_PROOF with edited caption, guards double-click, and offers Xem bài viết', async () => {
    let resolveCreate!: (value: LiveSocialPost) => void
    vi.mocked(socialApi.createPost).mockImplementation(
      () =>
        new Promise<LiveSocialPost>((resolve) => {
          resolveCreate = resolve
        })
    )

    renderWithProviders(
      <ShareProofToSocialModal
        open
        executionId="exec-task-222"
        title="Chạy bộ 5km"
        proofUrl="/api/v1/media/proof-222"
        onClose={vi.fn()}
      />
    )

    const textarea = screen.getByTestId('share-proof-caption-input')
    fireEvent.change(textarea, { target: { value: 'Hoàn thành 5km buổi sáng cực đã!' } })

    const publishBtn = screen.getByTestId('share-proof-publish-btn')
    fireEvent.click(publishBtn)
    fireEvent.click(publishBtn)

    await waitFor(() => {
      expect(socialApi.createPost).toHaveBeenCalledTimes(1)
    })
    expect(socialApi.createPost).toHaveBeenCalledWith({
      postType: 'QUEST_COMPLETED',
      sourceType: 'EXECUTION_PROOF',
      sourceId: 'exec-task-222',
      caption: 'Hoàn thành 5km buổi sáng cực đã!',
      visibility: 'FRIENDS'
    })

    resolveCreate({
      id: 'post-created-999',
      userId: 'u1',
      postType: 'QUEST_COMPLETED',
      caption: 'Hoàn thành 5km buổi sáng cực đã!',
      visibility: 'FRIENDS',
      sourceType: 'EXECUTION_PROOF',
      sourceId: 'exec-task-222',
      media: [],
      reactions: [],
      user: { id: 'u1', username: 'user1' },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      _count: { reactions: 0, comments: 0 }
    } as unknown as LiveSocialPost)

    await waitFor(() => {
      expect(screen.getByTestId('share-proof-success-state')).toBeInTheDocument()
    })
    const viewLink = screen.getByTestId('share-proof-view-post-link')
    expect(viewLink).toHaveAttribute('href', '/posts/post-created-999')
  })

  it('handles publication failure gracefully without losing modal state', async () => {
    vi.mocked(socialApi.createPost).mockRejectedValueOnce(new Error('Mạng tạm gián đoạn'))

    renderWithProviders(
      <ShareProofToSocialModal
        open
        executionId="exec-task-333"
        title="Ôn tập SQL"
        proofUrl="/api/v1/media/proof-333"
        onClose={vi.fn()}
      />
    )

    fireEvent.click(screen.getByTestId('share-proof-publish-btn'))
    await waitFor(() => {
      expect(screen.getByTestId('share-proof-error')).toHaveTextContent('Mạng tạm gián đoạn')
    })
  })

  it('shares the EXACT historical Habit occurrence executionId (not today or scheduleId/questId)', async () => {
    vi.mocked(socialApi.createPost).mockResolvedValueOnce({
      id: 'post-habit-hist-1',
      userId: 'u1',
      postType: 'QUEST_COMPLETED',
      caption: 'ok',
      visibility: 'FRIENDS',
      sourceType: 'EXECUTION_PROOF',
      sourceId: 'exec-habit-old-2026-11-28',
      media: [],
      reactions: [],
      user: { id: 'u1', username: 'user1' },
      createdAt: new Date().toISOString()
    } as never)

    renderWithProviders(
      <HabitDetailModal
        habit={{
          id: 'sched-habit-999',
          title: 'Thiền 15 phút',
          cadence: 'Mỗi ngày',
          shortCadence: 'Mỗi ngày',
          reminderText: 'Mỗi ngày · 07:00',
          linkedQuest: '',
          category: 'mind',
          plannedDays: [],
          previewCurrentStreak: 0,
          previewBestStreak: 0,
          previewWeekDone: 0,
          previewWeekTarget: 0,
          previewXp: 0,
          previewFourWeeks: []
        }}
        onClose={vi.fn()}
        live={{
          questId: 'quest-habit-888',
          goalId: null,
          historyError: false,
          canCheckIn: false,
          onPhoto: vi.fn(),
          history: {
            scheduleId: 'sched-habit-999',
            questId: 'quest-habit-888',
            today: '2026-12-03',
            timezone: 'Asia/Ho_Chi_Minh',
            currentStreak: 2,
            longestStreak: 5,
            weekCompleted: 2,
            weekScheduled: 7,
            days: [
              {
                date: '2026-11-28',
                status: 'COMPLETED',
                occurrenceId: 'occ-old',
                executionId: 'exec-habit-old-2026-11-28',
                completedAt: '2026-11-28T07:15:00.000Z',
                proofUrl: '/api/v1/media/proof-old-28',
                xpEarned: 10,
                coinEarned: 5
              },
              {
                date: '2026-12-03',
                status: 'COMPLETED',
                occurrenceId: 'occ-today',
                executionId: 'exec-habit-today-2026-12-03',
                completedAt: '2026-12-03T07:10:00.000Z',
                proofUrl: '/api/v1/media/proof-today-03',
                xpEarned: 10,
                coinEarned: 5
              }
            ]
          }
        }}
      />
    )

    // Select the OLDER historical occurrence (2026-11-28), NOT today (2026-12-03)
    const oldCell = document.querySelector('[data-date="2026-11-28"]') as HTMLButtonElement
    expect(oldCell).toBeTruthy()
    fireEvent.click(oldCell)

    const shareBtn = screen.getByTestId('habit-occurrence-share-social-btn')
    expect(shareBtn).toHaveAttribute('data-execution-id', 'exec-habit-old-2026-11-28')
    fireEvent.click(shareBtn)

    const modal = screen.getByTestId('share-proof-social-modal')
    expect(modal).toHaveAttribute('data-execution-id', 'exec-habit-old-2026-11-28')
    expect((screen.getByTestId('share-proof-preview-img') as HTMLImageElement).src).toContain('proof-old-28')

    fireEvent.click(screen.getByTestId('share-proof-publish-btn'))
    await waitFor(() => {
      expect(socialApi.createPost).toHaveBeenCalledWith(
        expect.objectContaining({
          sourceType: 'EXECUTION_PROOF',
          sourceId: 'exec-habit-old-2026-11-28',
          visibility: 'FRIENDS'
        })
      )
    })
  })
})
