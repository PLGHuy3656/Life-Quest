import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { aiPipelineApi } from '@/services/api/aiPipelineApi'
import { useAuthStore } from '@/stores/authStore'
import { FoxAiStudioSheet } from './FoxAiStudioSheet'

function renderStudio(open = true) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <FoxAiStudioSheet open={open} onClose={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('FoxAiStudioSheet (Fox Support)', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    foxDialogueBus.resetForTests()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders 2 tabs (Lập kế hoạch & Social & Nhóm), generates editable quest plan, and saves to quests', async () => {
    vi.spyOn(aiPipelineApi, 'previewPlan').mockResolvedValue({
      title: 'Lộ trình 14 ngày: Học IELTS',
      category: 'Học tập & Tri thức',
      timeframeDays: 14,
      dailyAvailableMinutes: 45,
      level: 'INTERMEDIATE',
      goal: { title: 'Chinh phục IELTS', description: 'Mục tiêu 14 ngày', durationDays: 14 },
      milestones: [
        {
          title: 'Giai đoạn 1: Khởi động',
          position: 1,
          quests: [
            {
              title: 'Luyện nghe Part 1',
              description: '30 phút',
              priority: 2,
              type: 'FOCUS',
              estimatedDurationSeconds: 1800,
              xpReward: 50,
              coinReward: 20,
              scheduleSuggestion: { scheduleType: 'RECURRING', timeOfDay: '20:00' }
            }
          ]
        }
      ],
      generationMeta: { provider: 'deterministic-fallback', model: 'preview', fallbackUsed: false }
    })

    vi.spyOn(aiPipelineApi, 'requestMascotDialogue').mockResolvedValue({
      text: 'Fox vừa phác thảo xong lộ trình!',
      emotion: 'happy',
      source: 'AI_PIPELINE',
      toneMode: 'deterministic'
    })

    renderStudio(true)
    expect(screen.getByText('Fox Support')).toBeInTheDocument()
    expect(screen.getByTestId('ai-tab-plans')).toBeInTheDocument()
    expect(screen.getByTestId('ai-tab-group-chat')).toBeInTheDocument()
    expect(screen.queryByTestId('ai-tab-recommendations')).not.toBeInTheDocument()
    expect(screen.queryByTestId('ai-tab-stylist-alarm')).not.toBeInTheDocument()

    fireEvent.change(screen.getByTestId('ai-plan-prompt-input'), {
      target: { value: 'Học IELTS 45 phút trong 14 ngày' }
    })

    fireEvent.click(screen.getByTestId('ai-plan-generate-btn'))
    await waitFor(() => {
      expect(screen.getByTestId('ai-plan-draft-card')).toBeInTheDocument()
    })

    const questInput = screen.getByTestId('ai-draft-quest-0-0') as HTMLInputElement
    fireEvent.change(questInput, { target: { value: 'Luyện nghe Part 1 & 2' } })
    expect(questInput.value).toBe('Luyện nghe Part 1 & 2')

    fireEvent.click(screen.getByTestId('ai-plan-apply-btn'))
    await waitFor(() => {
      expect(screen.getByTestId('ai-plan-goto-quests-btn')).toBeInTheDocument()
    })
  })
})
