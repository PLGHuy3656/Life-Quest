import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AiStudioPage } from './AiStudioPage'
import { FoxAiStudioOverlay } from './FoxAiStudioOverlay'
import { aiPlansApi } from '@/services/api/aiPlansApi'

vi.mock('@/services/api/aiPlansApi', () => ({
  aiPlansApi: {
    getStatus: vi.fn(),
    listPlans: vi.fn(),
    createPlan: vi.fn(),
    updatePlan: vi.fn(),
    regeneratePlan: vi.fn(),
    applyPlan: vi.fn(),
    rejectPlan: vi.fn()
  }
}))

describe('MERGE-05-R1 Fox AI Studio Overlay & Workspace', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows concise unavailable badge and honest Trò chuyện tab when unconfigured', async () => {
    const user = userEvent.setup()
    vi.mocked(aiPlansApi.getStatus).mockResolvedValue({
      configured: false,
      provider: 'GEMINI',
      model: 'gemini-3.5-flash-lite',
      status: 'CONFIG_REQUIRED',
      proofReviewMode: 'ADVISORY_DEFERRED',
      rateLimit: { maxRequestsPerWindow: 10, windowMs: 60000 }
    })
    vi.mocked(aiPlansApi.listPlans).mockResolvedValue([])

    render(
      <MemoryRouter>
        <AiStudioPage />
      </MemoryRouter>
    )

    expect(await screen.findByTestId('ai-status-badge')).toHaveTextContent('Tạm chưa sẵn sàng')
    await user.click(screen.getByTestId('ai-tab-chat'))
    expect(screen.getByTestId('ai-chat-unavailable')).toBeInTheDocument()
  })

  it('generates plan preview, opens explicit confirmation, applies cleanly, and supports Escape close in overlay', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    vi.mocked(aiPlansApi.getStatus).mockResolvedValue({
      configured: true,
      provider: 'GEMINI',
      model: 'gemini-3.5-flash-lite',
      status: 'READY',
      proofReviewMode: 'ADVISORY_DEFERRED',
      rateLimit: { maxRequestsPerWindow: 10, windowMs: 60000 }
    })
    vi.mocked(aiPlansApi.listPlans).mockResolvedValue([])

    const mockPlan = {
      id: 'plan-1',
      userId: 'u-1',
      input: { prompt: 'Chạy bộ 5km trong 30 ngày', timeframeDays: 30, dailyAvailableMinutes: 30 },
      status: 'DRAFT' as const,
      model: 'gemini-3.5-flash-lite',
      version: '1.0',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      generatedPlan: {
        title: 'Lộ trình 5km',
        category: 'Sức khỏe',
        timeframeDays: 30,
        dailyAvailableMinutes: 30,
        goal: { title: 'Hoàn thành 5km không nghỉ', description: 'Tăng sức bền từng tuần' },
        milestones: [
          {
            title: 'Tuần 1-2: Khởi động',
            position: 1,
            quests: [
              {
                title: 'Chạy bộ nhẹ 20 phút mỗi sáng',
                priority: 1 as const,
                type: 'DURATION' as const,
                estimatedDurationSeconds: 1200,
                scheduleType: 'RECURRING' as const,
                dayOffset: 0,
                recurrenceFrequency: 'DAILY' as const,
                xpReward: 30,
                coinReward: 15
              }
            ]
          }
        ]
      }
    }

    vi.mocked(aiPlansApi.createPlan).mockResolvedValue(mockPlan)
    vi.mocked(aiPlansApi.updatePlan).mockResolvedValue(mockPlan)
    vi.mocked(aiPlansApi.applyPlan).mockResolvedValue({
      success: true,
      idempotentReplay: false,
      message: 'Applied',
      goalId: 'goal-1',
      milestoneCount: 1,
      questCount: 1,
      scheduleCount: 1
    })

    render(
      <MemoryRouter>
        <FoxAiStudioOverlay open onClose={onClose} />
      </MemoryRouter>
    )

    expect(await screen.findByTestId('fox-ai-studio-overlay')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('ai-status-badge')).toHaveTextContent('Fox AI sẵn sàng'))

    await user.click(screen.getByTestId('ai-tab-plan'))
    await user.type(screen.getByLabelText('Bạn muốn chinh phục điều gì?'), 'Chạy bộ 5km trong 30 ngày')
    await user.click(screen.getByTestId('ai-generate-btn'))

    expect(await screen.findByDisplayValue('Hoàn thành 5km không nghỉ')).toBeInTheDocument()
    await user.click(screen.getByTestId('ai-open-apply-confirm'))
    expect(screen.getByTestId('ai-apply-confirm-box')).toBeInTheDocument()

    await user.click(screen.getByTestId('ai-confirm-apply-btn'))
    expect(await screen.findByTestId('ai-apply-success')).toBeInTheDocument()
    expect(aiPlansApi.applyPlan).toHaveBeenCalledWith('plan-1')

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
