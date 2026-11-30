import test from 'node:test'
import assert from 'node:assert/strict'
import { aiPipelineClient } from '../../src/common/clients/aiPipelineClient.js'
import { aiPlansValidation } from '../../src/modules/ai-plans/aiPlansValidation.js'
import {
  buildApplyTransactionPayload,
  enforceDailyAiPlanLimit,
  normalizeAiPlanInput
} from '../../src/modules/ai-plans/aiPlansService.js'

test('1. aiPipelineClient gracefully reports AI_PIPELINE_UNAVAILABLE on unreachable port', async () => {
  const res = await aiPipelineClient.generatePlan(
    { prompt: 'Học Node.js 14 ngày' },
    { baseUrl: 'http://127.0.0.1:1', timeoutMs: 800 }
  )
  assert.equal(res.ok, false)
  assert.ok(['AI_PIPELINE_UNAVAILABLE', 'AI_PIPELINE_TIMEOUT'].includes(res.error))
})

test('2. aiPlansValidation accepts both legacy and Branch 5 alias fields', () => {
  const legacy = aiPlansValidation.createAiPlan.validate({
    body: { prompt: 'Học tiếng Anh', timeframeDays: 21, dailyAvailableMinutes: 45, targetCategory: 'Học tập' }
  })
  assert.equal(legacy.error, undefined)

  const branch5 = aiPlansValidation.createAiPlan.validate({
    body: { prompt: 'Học tiếng Anh', durationDays: 14, availableMinutesPerDay: 30, level: 'INTERMEDIATE' }
  })
  assert.equal(branch5.error, undefined)

  const normalized = normalizeAiPlanInput(branch5.value.body)
  assert.equal(normalized.durationDays, 14)
  assert.equal(normalized.timeframeDays, 14)
  assert.equal(normalized.availableMinutesPerDay, 30)
  assert.equal(normalized.level, 'INTERMEDIATE')
})

test('3. buildApplyTransactionPayload creates valid Goal (startDate/dueDate, no priority) and QuestSchedule', () => {
  const now = new Date('2026-11-27T00:00:00.000Z')
  const payload = buildApplyTransactionPayload(
    {
      timeframeDays: 14,
      goal: { title: 'Chinh phục IELTS', description: 'Lộ trình 14 ngày', durationDays: 14 },
      milestones: [
        {
          title: 'Tuần 1',
          position: 1,
          quests: [
            {
              title: 'Luyện nghe',
              type: 'FOCUS',
              priority: 2,
              estimatedDurationSeconds: 1800,
              xpReward: 60,
              coinReward: 25,
              scheduleSuggestion: { scheduleType: 'RECURRING', timeOfDay: '20:00', daysOfWeek: [1, 3, 5] }
            }
          ]
        }
      ]
    },
    { timezone: 'Asia/Ho_Chi_Minh' },
    now
  )

  assert.equal(payload.goal.status, 'ACTIVE')
  assert.equal('priority' in payload.goal, false)
  assert.ok(payload.goal.startDate instanceof Date)
  assert.ok(payload.goal.dueDate > payload.goal.startDate)
  assert.equal(payload.milestones[0].quests[0].schedule.scheduleType, 'RECURRING')
  assert.equal(payload.milestones[0].quests[0].schedule.recurrenceRule.timeOfDay, '20:00')
})

test('4. enforceDailyAiPlanLimit counts generate + regenerate events and throws 429 when reached', async () => {
  const mockPrisma = {
    behaviorEvent: {
      count: async () => 10
    }
  }
  await assert.rejects(
    () => enforceDailyAiPlanLimit('user-1', { prismaClient: mockPrisma, dailyLimit: 10 }),
    (err) => err.statusCode === 429 && err.errorCode === 'AI_PLAN_RATE_LIMITED'
  )

  const okPrisma = {
    behaviorEvent: {
      count: async () => 4
    }
  }
  const ok = await enforceDailyAiPlanLimit('user-1', { prismaClient: okPrisma, dailyLimit: 10 })
  assert.equal(ok.usedToday, 4)
})
