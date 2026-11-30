import { describe, expect, it } from 'vitest'
import type { Quest } from '@/types/domain'
import { mergeCompletedFromExecutions } from './taskUtils'

function makeQuest(overrides: Partial<Quest> = {}): Quest {
  return {
    id: 'q-1',
    userId: 'u-1',
    goalId: null,
    milestoneId: null,
    title: 'Sample Quest',
    description: null,
    type: 'SIMPLE',
    priority: 2,
    proofRequirement: 'NONE',
    targetValue: null,
    targetUnit: null,
    estimatedDurationSeconds: null,
    xpReward: 0,
    coinReward: 0,
    startAt: null,
    dueAt: null,
    completedAt: null,
    archivedAt: null,
    status: 'ACTIVE',
    isPinned: false,
    createdAt: '2026-11-26T08:00:00.000Z',
    updatedAt: '2026-11-26T08:00:00.000Z',
    deletedAt: null,
    ...overrides
  }
}

describe('mergeCompletedFromExecutions recurring task semantics', () => {
  const todayNoon = new Date(2026, 10, 27, 12, 0, 0).getTime()
  const yesterdayIso = new Date(2026, 10, 26, 18, 0, 0).toISOString()
  const todayIso = new Date(2026, 10, 27, 9, 30, 0).toISOString()
  const tomorrowNoon = new Date(2026, 10, 28, 12, 0, 0).getTime()

  it('does NOT permanently mark a recurring quest completed today when only yesterday was completed', () => {
    const quests = [makeQuest({ id: 'q-recurring' })]
    const executions = [
      { questId: 'q-recurring', status: 'COMPLETED', completedAt: yesterdayIso }
    ]

    const result = mergeCompletedFromExecutions(quests, executions, {
      recurringQuestIds: new Set(['q-recurring']),
      nowMs: todayNoon
    })

    expect(result[0].completedAt).toBeNull()
  })

  it('marks a recurring quest completed for today when completed today, and resets on future day', () => {
    const quests = [makeQuest({ id: 'q-recurring' })]
    const executions = [
      { questId: 'q-recurring', status: 'COMPLETED', completedAt: todayIso }
    ]

    const todayResult = mergeCompletedFromExecutions(quests, executions, {
      recurringQuestIds: new Set(['q-recurring']),
      nowMs: todayNoon
    })
    expect(todayResult[0].completedAt).toBe(todayIso)

    const tomorrowResult = mergeCompletedFromExecutions(quests, executions, {
      recurringQuestIds: new Set(['q-recurring']),
      nowMs: tomorrowNoon
    })
    expect(tomorrowResult[0].completedAt).toBeNull()
  })

  it('preserves completedAt merge for non-recurring quests regardless of completion day', () => {
    const quests = [makeQuest({ id: 'q-onetime' })]
    const executions = [
      { questId: 'q-onetime', status: 'COMPLETED', completedAt: yesterdayIso }
    ]

    const result = mergeCompletedFromExecutions(quests, executions, {
      recurringQuestIds: new Set(['q-other']),
      nowMs: todayNoon
    })

    expect(result[0].completedAt).toBe(yesterdayIso)
  })
})
