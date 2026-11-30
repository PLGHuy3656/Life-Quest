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

describe('FoxAiStudioSheet', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    foxDialogueBus.resetForTests()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders 4 tabs, runs direct parse-intent, and renders editable preview plan draft', async () => {
    vi.spyOn(aiPipelineApi, 'parseMascotIntent').mockResolvedValue({
      rawText: 'Học IELTS 45 phút trong 14 ngày',
      suggestedEntity: 'AI_PLAN',
      prompt: 'Học IELTS 45 phút trong 14 ngày',
      durationDays: 14,
      availableMinutesPerDay: 45,
      level: 'INTERMEDIATE',
      targetCategory: 'Học tập & Tri thức',
      confidence: 0.91,
      foxReply: 'Fox đã điền sẵn 14 ngày và 45 phút/ngày cho bạn!'
    })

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
    expect(screen.getByTestId('ai-tab-plans')).toBeInTheDocument()
    expect(screen.getByTestId('ai-tab-recommendations')).toBeInTheDocument()
    expect(screen.getByTestId('ai-tab-stylist-alarm')).toBeInTheDocument()
    expect(screen.getByTestId('ai-tab-group-chat')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('ai-quick-intent-input'), {
      target: { value: 'Học IELTS 45 phút trong 14 ngày' }
    })
    fireEvent.click(screen.getByTestId('ai-parse-intent-btn'))

    await waitFor(() => {
      expect(screen.getByTestId('ai-plan-prompt-input')).toHaveValue('Học IELTS 45 phút trong 14 ngày')
    })

    fireEvent.click(screen.getByTestId('ai-plan-generate-btn'))
    await waitFor(() => {
      expect(screen.getByTestId('ai-plan-draft-card')).toBeInTheDocument()
    })

    const questInput = screen.getByTestId('ai-draft-quest-0-0') as HTMLInputElement
    fireEvent.change(questInput, { target: { value: 'Luyện nghe Part 1 & 2' } })
    expect(questInput.value).toBe('Luyện nghe Part 1 & 2')
  })

  it('loads Wardrobe Stylist, Alarm Coach, and triggers 50% Progress Nudge in Stylist & 50% tab', async () => {
    vi.spyOn(aiPipelineApi, 'requestWardrobeStylist').mockResolvedValue({
      dominantTheme: 'outfit_student',
      coinBalance: 320,
      dataSource: 'MOCK',
      foxSummary: 'Fox chọn Kính Học Giả là món đáng mua nhất hôm nay!',
      suggestions: [
        {
          itemId: 'student_glasses',
          displayNameVi: 'Kính Học Giả',
          slot: 'FACE',
          outfitThemeId: 'outfit_student',
          outfitThemeVi: 'Bộ Học Giả (Student)',
          priceCoin: 120,
          coinGap: 0,
          canAffordNow: true,
          completesOutfitSet: true,
          score: 99,
          reason: 'Hoàn thiện trọn bộ Học Giả (2/3).',
          targetRoute: '/wardrobe/shop'
        }
      ]
    })

    vi.spyOn(aiPipelineApi, 'requestAlarmCoach').mockResolvedValue({
      dataSource: 'MOCK',
      alarmId: 'mock-alarm-0630',
      timeOfDay: '06:30',
      onTimeRatePercent: 60,
      avgSnoozeCount: 2.3,
      missedCount: 4,
      currentMiniGame: 'MATH',
      currentDifficulty: 'EASY',
      recommendedMiniGame: 'MEMORY_SEQUENCE',
      recommendedDifficulty: 'MEDIUM',
      recommendedMaxSnooze: 1,
      suggestedAffirmation: 'Hôm nay tôi dậy sớm đúng 06:30!',
      reason: 'Hay bấm snooze',
      foxAdvice: 'Đổi sang MEMORY_SEQUENCE MEDIUM'
    })

    vi.spyOn(aiPipelineApi, 'evaluateProgressNudge').mockResolvedValue({
      triggered: true,
      stage: 'HALFWAY_50',
      progressPercent: 50,
      foxMessage: 'Tuyệt vời! Bạn đã đạt 50% tiến độ rồi!',
      emotion: 'happy',
      nextActionLabel: 'Tiếp tục nửa sau',
      pushPayload: {
        type: 'ai.progress.halfway',
        title: 'Đạt mốc 50%',
        body: 'Giữ nhịp!',
        priority: 'NORMAL',
        data: {}
      },
      suggestGroupShare: true
    })

    renderStudio(true)
    fireEvent.click(screen.getByTestId('ai-tab-stylist-alarm'))

    await waitFor(() => {
      expect(screen.getByTestId('ai-cosmetic-student_glasses')).toBeInTheDocument()
      expect(screen.getByTestId('ai-alarm-coach-card')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('ai-sim-progress-50'))
    await waitFor(() => {
      expect(screen.getByTestId('ai-progress-sim-result')).toBeInTheDocument()
      expect(foxDialogueBus.getActive()?.text).toContain('50%')
    })
  })
})
