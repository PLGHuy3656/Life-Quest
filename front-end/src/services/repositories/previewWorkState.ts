import type { GeneratedAiPlanPayload } from '@/types/ai'
import type { Goal, Milestone, Quest } from '@/types/domain'
import { MOCK_GOALS, MOCK_MILESTONES, MOCK_QUESTS } from './fixtures'

/**
 * Shared in-memory preview state used ONLY in unauthenticated dev preview mode.
 * Ensures Pin/Unpin toggles and Mock AI Plan Apply stay synchronized across
 * Dashboard, Work Hub, Quests, and PinnedTaskRail without faking LIVE API responses.
 */
let previewQuests: Quest[] = MOCK_QUESTS.map((q) => ({ ...q }))
let previewGoals: Goal[] = MOCK_GOALS.map((g) => ({ ...g }))
let previewMilestones: Record<string, Milestone[]> = Object.fromEntries(
  Object.entries(MOCK_MILESTONES).map(([k, list]) => [k, list.map((m) => ({ ...m }))])
)

export function getPreviewQuests(): Quest[] {
  return previewQuests
}

export function getPreviewGoals(): Goal[] {
  return previewGoals
}

export function getPreviewMilestones(goalId: string): Milestone[] {
  return previewMilestones[goalId] ?? []
}

export function setPreviewQuestPinned(questId: string, isPinned: boolean): Quest | null {
  let updated: Quest | null = null
  previewQuests = previewQuests.map((q) => {
    if (q.id !== questId) return q
    updated = { ...q, isPinned, updatedAt: new Date().toISOString() }
    return updated
  })
  return updated
}

export function completePreviewQuest(questId: string): {
  updatedQuest: Quest | null
  entityId: string
  entityTitle: string
  completedCount: number
  totalCount: number
  nextStepTitle?: string
} {
  const nowIso = new Date().toISOString()
  let updatedQuest: Quest | null = null
  previewQuests = previewQuests.map((q) => {
    if (q.id !== questId) return q
    updatedQuest = { ...q, completedAt: nowIso, updatedAt: nowIso }
    return updatedQuest
  })

  if (!updatedQuest) {
    return {
      updatedQuest: null,
      entityId: questId,
      entityTitle: 'Nhiệm vụ',
      completedCount: 0,
      totalCount: 1
    }
  }

  const targetGoalId = (updatedQuest as Quest).goalId
  const scopeQuests = targetGoalId
    ? previewQuests.filter((q) => q.goalId === targetGoalId && q.status !== 'ARCHIVED')
    : previewQuests.filter((q) => q.status !== 'ARCHIVED')

  const completedCount = scopeQuests.filter((q) => Boolean(q.completedAt)).length
  const totalCount = Math.max(1, scopeQuests.length)
  const nextPending = scopeQuests.find((q) => !q.completedAt)
  const linkedGoal = targetGoalId ? previewGoals.find((g) => g.id === targetGoalId) : null

  return {
    updatedQuest,
    entityId: linkedGoal?.id ?? 'preview-daily-board',
    entityTitle: linkedGoal?.title ?? 'Danh sách nhiệm vụ hôm nay',
    completedCount,
    totalCount,
    nextStepTitle: nextPending?.title
  }
}

export function applyMockAiPlanToPreview(plan: GeneratedAiPlanPayload): {
  goalId: string
  milestoneCount: number
  questCount: number
  scheduleCount: number
} {
  const now = new Date()
  const nowIso = now.toISOString()
  const days = Math.max(1, plan.goal.durationDays ?? plan.timeframeDays ?? 14)
  const dueIso = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString()
  const suffix = Date.now().toString(36)
  const goalId = `mock-ai-goal-${suffix}`

  const newGoal: Goal = {
    id: goalId,
    userId: 'preview-user',
    title: plan.goal.title,
    description: plan.goal.description,
    startDate: nowIso,
    dueDate: dueIso,
    status: 'ACTIVE',
    createdAt: nowIso,
    updatedAt: nowIso
  }

  const createdMilestones: Milestone[] = []
  const createdQuests: Quest[] = []
  let scheduleCount = 0

  plan.milestones.forEach((m, mIdx) => {
    const milestoneId = `mock-ai-ms-${suffix}-${mIdx + 1}`
    createdMilestones.push({
      id: milestoneId,
      goalId,
      title: m.title,
      description: m.description ?? null,
      position: m.position ?? mIdx + 1,
      status: 'ACTIVE',
      completedAt: null,
      deletedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso
    })

    m.quests.forEach((q, qIdx) => {
      if (q.scheduleSuggestion) scheduleCount += 1
      createdQuests.push({
        id: `mock-ai-q-${suffix}-${mIdx + 1}-${qIdx + 1}`,
        userId: 'preview-user',
        goalId,
        milestoneId,
        title: q.title,
        description: q.description,
        type: q.type,
        priority: q.priority,
        proofRequirement: 'NONE',
        targetValue: null,
        targetUnit: null,
        estimatedDurationSeconds: q.estimatedDurationSeconds,
        xpReward: q.xpReward,
        coinReward: q.coinReward,
        startAt: nowIso,
        dueAt: dueIso,
        completedAt: null,
        archivedAt: null,
        status: 'ACTIVE',
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null,
        isPinned: false
      })
    })
  })

  previewGoals = [newGoal, ...previewGoals]
  previewMilestones = {
    ...previewMilestones,
    [goalId]: createdMilestones
  }
  previewQuests = [...createdQuests, ...previewQuests]

  return {
    goalId,
    milestoneCount: createdMilestones.length,
    questCount: createdQuests.length,
    scheduleCount
  }
}

export function addPreviewQuickItem(input: {
  title: string
  entityType: 'TASK' | 'QUEST'
  priority: number
  dueDateIso: string
}): void {
  const nowIso = new Date().toISOString()
  const suffix = Date.now().toString(36)

  if (input.entityType === 'QUEST') {
    const newGoal: Goal = {
      id: `mock-goal-${suffix}`,
      userId: 'preview-user',
      title: input.title,
      description: 'Hành trình tạo nhanh trong chế độ Mock Preview.',
      startDate: nowIso,
      dueDate: input.dueDateIso,
      status: 'ACTIVE',
      createdAt: nowIso,
      updatedAt: nowIso
    }
    previewGoals = [newGoal, ...previewGoals]
    return
  }

  const newQuest: Quest = {
    id: `mock-q-${suffix}`,
    userId: 'preview-user',
    goalId: previewGoals[0]?.id ?? null,
    milestoneId: null,
    title: input.title,
    description: 'Tạo nhanh từ khung Fox đồng hành (Mock Preview).',
    type: 'SIMPLE',
    priority: input.priority,
    proofRequirement: 'NONE',
    targetValue: null,
    targetUnit: null,
    estimatedDurationSeconds: 1800,
    xpReward: 40,
    coinReward: 15,
    startAt: nowIso,
    dueAt: input.dueDateIso,
    completedAt: null,
    archivedAt: null,
    status: 'ACTIVE',
    createdAt: nowIso,
    updatedAt: nowIso,
    deletedAt: null,
    isPinned: false
  }
  previewQuests = [newQuest, ...previewQuests]
}

export function resetPreviewQuestsForTests(): void {
  previewQuests = MOCK_QUESTS.map((q) => ({ ...q }))
  previewGoals = MOCK_GOALS.map((g) => ({ ...g }))
  previewMilestones = Object.fromEntries(
    Object.entries(MOCK_MILESTONES).map(([k, list]) => [k, list.map((m) => ({ ...m }))])
  )
}
