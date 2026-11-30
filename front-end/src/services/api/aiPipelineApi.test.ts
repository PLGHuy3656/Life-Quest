import { afterEach, describe, expect, it, vi } from 'vitest'
import { FoxDialogueEngine } from '@/features/mascot/dialogue/FoxDialogueEngine'
import { aiPipelineApi } from './aiPipelineApi'

describe('aiPipelineApi & FoxDialogueEngine.emitCustomBubble', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('calls /ai-api/v1/plans/preview and unwraps GeneratedAiPlanPayload', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            title: 'Lộ trình 14 ngày',
            category: 'Học tập',
            timeframeDays: 14,
            dailyAvailableMinutes: 45,
            goal: { title: 'IELTS', description: 'Mục tiêu' },
            milestones: []
          }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const res = await aiPipelineApi.previewPlan({
      prompt: 'Học IELTS',
      durationDays: 14,
      availableMinutesPerDay: 45,
      level: 'BEGINNER'
    })
    expect(fetchSpy).toHaveBeenCalledWith(
      '/ai-api/v1/plans/preview',
      expect.objectContaining({ method: 'POST' })
    )
    expect(res.timeframeDays).toBe(14)
  })

  it('throws AI_PIPELINE_UNAVAILABLE on network failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(aiPipelineApi.parseMascotIntent('Học React 14 ngày')).rejects.toMatchObject({
      code: 'AI_PIPELINE_UNAVAILABLE'
    })
  })

  it('emitCustomBubble displays AI Fox text and respects urgent deadline priority', () => {
    let clock = 500_000
    const engine = new FoxDialogueEngine({ now: () => clock, random: () => 0.2 })

    const custom = engine.emitCustomBubble({ text: 'Fox vừa tạo xong lộ trình rồi nè!', emotion: 'happy' })
    expect(custom.accepted).toBe(true)
    expect(custom.active?.text).toBe('Fox vừa tạo xong lộ trình rồi nè!')

    clock += 1000
    engine.emit({ event: 'DEADLINE_15M', dedupeKey: 'urgent-1', taskTitle: 'Nộp đồ án' })
    const blocked = engine.emitCustomBubble({ text: 'Gợi ý thường' })
    expect(blocked.accepted).toBe(false)
    expect(blocked.reason).toBe('blocked_by_urgent_alert')
  })
})
