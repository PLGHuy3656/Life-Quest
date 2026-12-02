import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AiStudioPage } from './AiStudioPage'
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

describe('INT-01L AiStudioPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('displays honest CONFIG_REQUIRED banner when server AI provider is unconfigured', async () => {
    vi.mocked(aiPlansApi.getStatus).mockResolvedValue({
      configured: false,
      provider: 'GEMINI',
      model: 'gemini-2.0-flash',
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

    expect(await screen.findByTestId('ai-config-notice')).toBeInTheDocument()
    expect(screen.getByTestId('ai-status-badge')).toHaveTextContent('Cần cấu hình khóa AI phía máy chủ')
  })

  it('generates preview, opens explicit confirmation, and applies plan cleanly', async () => {
    const user = userEvent.setup()
    vi.mocked(aiPlansApi.getStatus).mockResolvedValue({
      configured: true,
      provider: 'GEMINI',
      model: 'gemini-2.0-flash',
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
      model: 'gemini-2.0-flash',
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
        <AiStudioPage />
      </MemoryRouter>
    )

    await waitFor(() => expect(screen.getByTestId('ai-status-badge')).toHaveTextContent('AI sẵn sàng'))

    await user.type(screen.getByLabelText('Mục tiêu của bạn'), 'Chạy bộ 5km trong 30 ngày')
    await user.click(screen.getByTestId('ai-generate-btn'))

    expect(await screen.findByDisplayValue('Hoàn thành 5km không nghỉ')).toBeInTheDocument()
    await user.click(screen.getByTestId('ai-open-apply-confirm'))
    expect(screen.getByTestId('ai-apply-confirm-box')).toBeInTheDocument()

    await user.click(screen.getByTestId('ai-confirm-apply-btn'))
    expect(await screen.findByTestId('ai-apply-success')).toBeInTheDocument()
    expect(aiPlansApi.applyPlan).toHaveBeenCalledWith('plan-1')
  })
})
