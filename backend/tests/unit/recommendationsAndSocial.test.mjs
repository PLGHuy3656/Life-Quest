import test from 'node:test'
import assert from 'node:assert/strict'
import {
  checkRefreshCooldown,
  clearRefreshCooldownForTests,
  executeRecommendationAction,
  sortAndFormatRecommendations
} from '../../src/modules/recommendations/recommendationsService.js'
import { buildGroupAssist } from '../../src/modules/ai-social/aiSocialService.js'

test('1. checkRefreshCooldown enforces 15m window and respects dev-only force bypass', () => {
  clearRefreshCooldownForTests()
  const t0 = 1_700_000_000_000

  const first = checkRefreshCooldown('u-cd', { nowMs: t0, nodeEnv: 'development' })
  assert.equal(first.allowed, true)

  assert.throws(
    () => checkRefreshCooldown('u-cd', { nowMs: t0 + 60_000, nodeEnv: 'development' }),
    (err) => err.statusCode === 429 && err.errorCode === 'RECOMMENDATION_REFRESH_COOLDOWN'
  )

  // Force bypass allowed in non-production
  const forced = checkRefreshCooldown('u-cd', { nowMs: t0 + 60_000, force: true, nodeEnv: 'development' })
  assert.equal(forced.allowed, true)

  // Force bypass blocked in production
  assert.throws(
    () => checkRefreshCooldown('u-cd', { nowMs: t0 + 120_000, force: true, nodeEnv: 'production' }),
    (err) => err.statusCode === 429
  )
})

test('2. sortAndFormatRecommendations filters expired PENDING rows and sorts by priorityScore DESC', () => {
  const now = new Date('2026-11-27T10:00:00.000Z')
  const records = [
    {
      id: 'r1',
      type: 'CHALLENGE_MATCH',
      createdAt: '2026-11-27T08:00:00.000Z',
      payload: { title: 'C1', priorityScore: 75, expiresAt: '2026-11-28T10:00:00.000Z', dataSource: 'LIVE' }
    },
    {
      id: 'r2',
      type: 'REWARD_SUGGESTION',
      createdAt: '2026-11-27T07:00:00.000Z',
      payload: { title: 'R2', priorityScore: 95, expiresAt: '2026-11-28T10:00:00.000Z', dataSource: 'MOCK' }
    },
    {
      id: 'r3',
      type: 'QUEST_SUGGESTION',
      createdAt: '2026-11-26T07:00:00.000Z',
      payload: { title: 'Expired', priorityScore: 99, expiresAt: '2026-11-27T09:00:00.000Z', dataSource: 'LIVE' }
    }
  ]

  const sorted = sortAndFormatRecommendations(records, 'PENDING', now)
  assert.equal(sorted.length, 2)
  assert.equal(sorted[0].id, 'r2')
  assert.equal(sorted[1].id, 'r1')
})

test('3. executeRecommendationAction handles MOCK_SIMULATED, DEEP_LINK freeze, and LIVE failure rollback', async () => {
  const mockRes = await executeRecommendationAction(
    'u1',
    { payload: { dataSource: 'MOCK', actionPayload: { kind: 'RESCHEDULE_QUEST', recommendedTimeOfDay: '20:00' } } },
    {}
  )
  assert.equal(mockRes.mode, 'MOCK_SIMULATED')

  const freezeRes = await executeRecommendationAction(
    'u1',
    { payload: { dataSource: 'LIVE', actionPayload: { kind: 'BUY_STREAK_FREEZE', targetRoute: '/wardrobe/shop' } } },
    {}
  )
  assert.equal(freezeRes.mode, 'DEEP_LINK')
  assert.equal(freezeRes.targetRoute, '/wardrobe/shop')

  // LIVE failure must throw so prisma.$transaction rolls back and keeps PENDING
  const fakeTx = {
    questSchedule: { findUnique: async () => null }
  }
  await assert.rejects(
    () => executeRecommendationAction(
      'u1',
      {
        payload: {
          dataSource: 'LIVE',
          actionPayload: { kind: 'RESCHEDULE_QUEST', scheduleId: 'missing-id', recommendedTimeOfDay: '20:00' }
        }
      },
      fakeTx
    ),
    (err) => err.statusCode === 404 && err.errorCode === 'SCHEDULE_NOT_FOUND'
  )
})

test('4. aiSocialService.buildGroupAssist persists BehaviorEvent and falls back cleanly if ai-pipeline offline', async () => {
  let savedEvent = null
  const mockDb = {
    behaviorEvent: {
      create: async ({ data }) => {
        savedEvent = data
        return { id: 'evt-123', ...data }
      }
    }
  }
  const offlineClient = {
    requestGroupChatAssist: async () => ({ ok: false, error: 'AI_PIPELINE_UNAVAILABLE' })
  }

  const res = await buildGroupAssist(
    'u1',
    'Khánh',
    { conversationId: 'mock-group-study-squad', mode: 'STREAK_RISK_NUDGE' },
    { prismaClient: mockDb, aiPipelineClient: offlineClient }
  )

  assert.equal(res.persistedEventId, 'evt-123')
  assert.equal(res.messagePayload.messageKind, 'STREAK_NOTICE')
  assert.equal(savedEvent.eventType, 'AI_GROUP_ASSIST')
  assert.equal(savedEvent.entityId, 'mock-group-study-squad')
})
