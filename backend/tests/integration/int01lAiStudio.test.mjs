import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'

import app from '../../src/app.js'
import prisma from '../../src/config/database.js'
import ApiError from '../../src/common/errors/ApiError.js'
import {
  setAiProviderExecutorForTests,
  resetAiProviderExecutorForTests
} from '../../src/modules/ai-plans/aiProviderClient.js'
import { resetAiRateLimiterForTests } from '../../src/modules/ai-plans/aiRateLimiter.js'

const createdUserIds = []
let server = null
let baseUrl = ''

test.before(async () => {
  server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  baseUrl = `http://127.0.0.1:${port}`
})

async function apiCall(method, path, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  const json = await res.json().catch(() => ({}))
  return { status: res.status, body: json }
}

async function createTestUser(prefix) {
  const unique = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100000)}`
  const email = `${unique}@qa.example.com`
  const username = unique.slice(0, 48)
  const password = 'TestPass123!'

  const reg = await apiCall('POST', '/api/v1/auth/register', {
    body: { email, username, password }
  })
  assert.equal(reg.status, 201, `register failed: ${JSON.stringify(reg.body)}`)

  const login = await apiCall('POST', '/api/v1/auth/login', {
    body: { email, password }
  })
  assert.equal(login.status, 200, `login failed: ${JSON.stringify(login.body)}`)

  const user = login.body.data.user
  const token = login.body.data.accessToken
  createdUserIds.push(user.id)
  return { user, token }
}

function buildValidMockPlan() {
  return {
    title: 'Lộ trình IELTS 7.0 trong 30 ngày',
    category: 'Học tập',
    timeframeDays: 30,
    dailyAvailableMinutes: 60,
    goal: {
      title: 'Chinh phục IELTS 7.0',
      description: 'Tập trung 4 kỹ năng Listening, Reading, Writing, Speaking.'
    },
    milestones: [
      {
        title: 'Tuần 1-2: Nền tảng & Thói quen hằng ngày',
        position: 1,
        quests: [
          {
            title: 'Nghe chép chính tả 30 phút mỗi ngày',
            description: 'Luyện Cambridge Listening mỗi sáng.',
            priority: 1,
            type: 'FOCUS',
            estimatedDurationSeconds: 1800,
            scheduleType: 'RECURRING',
            dayOffset: 0,
            recurrenceFrequency: 'DAILY',
            // Forged AI rewards — MUST be ignored by authoritative backend rewardPolicy!
            xpReward: 99999,
            coinReward: 88888
          },
          {
            title: 'Làm bài kiểm tra đầu vào Full Test',
            description: 'Xác định band hiện tại ở cả 4 kỹ năng.',
            priority: 2,
            type: 'SIMPLE',
            estimatedDurationSeconds: 3600,
            scheduleType: 'ONE_TIME',
            dayOffset: 1,
            xpReward: 5000,
            coinReward: 5000
          }
        ]
      },
      {
        title: 'Tuần 3-4: Luyện đề & Tổng ôn',
        position: 2,
        quests: [
          {
            title: 'Viết 2 bài Writing Task 2 chấm chữa chi tiết',
            description: 'Áp dụng khung bài chuẩn và kiểm tra ngữ pháp.',
            priority: 3,
            type: 'PROGRESS',
            estimatedDurationSeconds: 2700,
            scheduleType: 'ONE_TIME',
            dayOffset: 14,
            xpReward: 7777,
            coinReward: 7777
          }
        ]
      }
    ]
  }
}

test.after(async () => {
  resetAiProviderExecutorForTests()
  resetAiRateLimiterForTests()
  if (server) {
    server.closeAllConnections?.()
    await new Promise((resolve) => server.close(resolve))
    server = null
  }
  for (const userId of createdUserIds) {
    await prisma.questSchedule.deleteMany({ where: { quest: { userId } } })
    await prisma.questExecution.deleteMany({ where: { userId } })
    await prisma.quest.deleteMany({ where: { userId } })
    await prisma.milestone.deleteMany({ where: { goal: { userId } } })
    await prisma.goal.deleteMany({ where: { userId } })
    await prisma.aiPlan.deleteMany({ where: { userId } })
  }
  await prisma.$disconnect()
})

test('INT-01L: honest CONFIG_REQUIRED when no real API key is configured, and zero fake output', async () => {
  resetAiProviderExecutorForTests()
  resetAiRateLimiterForTests()
  const { token } = await createTestUser('ai_noconf')

  const origGemini = process.env.GEMINI_API_KEY
  const origGoogle = process.env.GOOGLE_API_KEY
  const origOpenAi = process.env.OPENAI_API_KEY
  delete process.env.GEMINI_API_KEY
  delete process.env.GOOGLE_API_KEY
  delete process.env.OPENAI_API_KEY

  try {
    const statusRes = await apiCall('GET', '/api/v1/ai-plans/status', { token })
    assert.equal(statusRes.status, 200)
    assert.equal(statusRes.body.data.configured, false)
    assert.equal(statusRes.body.data.status, 'CONFIG_REQUIRED')
    assert.equal(statusRes.body.data.proofReviewMode, 'ADVISORY_DEFERRED')

    const genRes = await apiCall('POST', '/api/v1/ai-plans', {
      token,
      body: { prompt: 'Học IELTS 7.0 trong 30 ngày', timeframeDays: 30, dailyAvailableMinutes: 60 }
    })
    assert.equal(genRes.status, 503)
    assert.equal(genRes.body.error?.code, 'AI_PROVIDER_NOT_CONFIGURED')
  } finally {
    if (origGemini !== undefined) process.env.GEMINI_API_KEY = origGemini
    if (origGoogle !== undefined) process.env.GOOGLE_API_KEY = origGoogle
    if (origOpenAi !== undefined) process.env.OPENAI_API_KEY = origOpenAi
  }
})

test('INT-01L: provider error handling (malformed JSON, schema invalid, 429, 504 timeout)', async () => {
  resetAiRateLimiterForTests()
  const { token } = await createTestUser('ai_errs')

  setAiProviderExecutorForTests(async () => '{not valid json')
  const badJson = await apiCall('POST', '/api/v1/ai-plans', { token, body: { prompt: 'Test malformed output' } })
  assert.equal(badJson.status, 502)
  assert.equal(badJson.body.error?.code, 'AI_OUTPUT_INVALID')

  setAiProviderExecutorForTests(async () => ({
    goal: { title: 'Valid Goal Title' },
    milestones: []
  }))
  const badSchema = await apiCall('POST', '/api/v1/ai-plans', { token, body: { prompt: 'Test schema rejection' } })
  assert.equal(badSchema.status, 422)
  assert.equal(badSchema.body.error?.code, 'AI_PLAN_VALIDATION_FAILED')

  setAiProviderExecutorForTests(async () => {
    throw new ApiError(429, 'Upstream rate limited', 'AI_PROVIDER_RATE_LIMITED')
  })
  const rateLimited = await apiCall('POST', '/api/v1/ai-plans', { token, body: { prompt: 'Test upstream 429' } })
  assert.equal(rateLimited.status, 429)
  assert.equal(rateLimited.body.error?.code, 'AI_PROVIDER_RATE_LIMITED')

  setAiProviderExecutorForTests(async () => {
    throw new ApiError(504, 'AI timeout', 'AI_PROVIDER_TIMEOUT')
  })
  const timedOut = await apiCall('POST', '/api/v1/ai-plans', { token, body: { prompt: 'Test upstream timeout' } })
  assert.equal(timedOut.status, 504)
  assert.equal(timedOut.body.error?.code, 'AI_PROVIDER_TIMEOUT')

  resetAiProviderExecutorForTests()
})

test('INT-01L: generate, preview, edit, cross-user isolation, atomic idempotent Apply Plan & authoritative XP/Coin', async () => {
  resetAiRateLimiterForTests()
  const owner = await createTestUser('ai_owner')
  const intruder = await createTestUser('ai_other')

  setAiProviderExecutorForTests(async () => buildValidMockPlan())

  const createRes = await apiCall('POST', '/api/v1/ai-plans', {
    token: owner.token,
    body: {
      prompt: 'Chinh phục IELTS 7.0 trong 30 ngày',
      timeframeDays: 30,
      dailyAvailableMinutes: 60,
      targetCategory: 'Học tập'
    }
  })
  assert.equal(createRes.status, 201)
  const plan = createRes.body.data
  assert.equal(plan.status, 'DRAFT')

  const q1 = plan.generatedPlan.milestones[0].quests[0]
  const q2 = plan.generatedPlan.milestones[0].quests[1]
  const q3 = plan.generatedPlan.milestones[1].quests[0]
  assert.equal(q1.xpReward, 30)
  assert.equal(q1.coinReward, 15)
  assert.equal(q2.xpReward, 20)
  assert.equal(q2.coinReward, 10)
  assert.equal(q3.xpReward, 10)
  assert.equal(q3.coinReward, 5)

  const intruderGet = await apiCall('GET', `/api/v1/ai-plans/${plan.id}`, { token: intruder.token })
  assert.equal(intruderGet.status, 404)

  const intruderApply = await apiCall('POST', `/api/v1/ai-plans/${plan.id}/apply`, { token: intruder.token })
  assert.equal(intruderApply.status, 404)

  const editedPlan = structuredClone(plan.generatedPlan)
  editedPlan.goal.title = 'Chinh phục IELTS 7.5 (Đã chỉnh sửa)'
  editedPlan.milestones[0].quests[0].xpReward = 999999
  const patchRes = await apiCall('PATCH', `/api/v1/ai-plans/${plan.id}`, {
    token: owner.token,
    body: { generatedPlan: editedPlan }
  })
  assert.equal(patchRes.status, 200)
  assert.equal(patchRes.body.data.generatedPlan.goal.title, 'Chinh phục IELTS 7.5 (Đã chỉnh sửa)')
  assert.equal(patchRes.body.data.generatedPlan.milestones[0].quests[0].xpReward, 30)

  const applyRes = await apiCall('POST', `/api/v1/ai-plans/${plan.id}/apply`, { token: owner.token })
  assert.equal(applyRes.status, 200)
  assert.equal(applyRes.body.success, true)
  assert.equal(applyRes.body.idempotentReplay, false)
  assert.ok(applyRes.body.goalId)
  assert.equal(applyRes.body.milestoneCount, 2)
  assert.equal(applyRes.body.questCount, 3)
  assert.equal(applyRes.body.scheduleCount, 3)

  const dbGoal = await prisma.goal.findUnique({
    where: { id: applyRes.body.goalId },
    include: { milestones: true, quests: { include: { schedules: true } } }
  })
  assert.ok(dbGoal)
  assert.equal(dbGoal.status, 'ACTIVE')
  assert.ok(dbGoal.startDate < dbGoal.dueDate, 'Goal startDate must be strictly before dueDate')
  assert.equal(dbGoal.milestones.length, 2)
  assert.equal(dbGoal.quests.length, 3)
  assert.ok(dbGoal.quests.some((q) => q.schedules.some((s) => s.scheduleType === 'RECURRING')))
  assert.ok(dbGoal.quests.some((q) => q.schedules.some((s) => s.scheduleType === 'ONE_TIME')))

  const highQuest = dbGoal.quests.find((q) => q.priority === 1)
  assert.equal(highQuest.xpReward, 30)
  assert.equal(highQuest.coinReward, 15)

  const goalsRes = await apiCall('GET', '/api/v1/goals', { token: owner.token })
  assert.equal(goalsRes.status, 200)
  assert.ok(goalsRes.body.data.some((g) => g.id === applyRes.body.goalId))

  const todayRes = await apiCall('GET', '/api/v1/today', { token: owner.token })
  assert.equal(todayRes.status, 200)

  const replayRes = await apiCall('POST', `/api/v1/ai-plans/${plan.id}/apply`, { token: owner.token })
  assert.equal(replayRes.status, 200)
  assert.equal(replayRes.body.idempotentReplay, true)
  assert.equal(replayRes.body.goalId, applyRes.body.goalId)

  const goalCount = await prisma.goal.count({ where: { userId: owner.user.id } })
  assert.equal(goalCount, 1, 'Idempotent replay must not create duplicate Goals')

  const regenApplied = await apiCall('POST', `/api/v1/ai-plans/${plan.id}/regenerate`, {
    token: owner.token,
    body: { feedback: 'Try again' }
  })
  assert.equal(regenApplied.status, 409)
  assert.equal(regenApplied.body.error?.code, 'PLAN_ALREADY_APPLIED')

  resetAiProviderExecutorForTests()
})

test('INT-01L: per-user sliding-window rate limiter blocks excessive generation bursts', async () => {
  resetAiRateLimiterForTests()
  const prevMax = process.env.AI_RATE_LIMIT_MAX
  process.env.AI_RATE_LIMIT_MAX = '2'
  const { token } = await createTestUser('ai_rl')
  setAiProviderExecutorForTests(async () => buildValidMockPlan())

  try {
    const r1 = await apiCall('POST', '/api/v1/ai-plans', { token, body: { prompt: 'Burst request 1' } })
    assert.equal(r1.status, 201)

    const r2 = await apiCall('POST', '/api/v1/ai-plans', { token, body: { prompt: 'Burst request 2' } })
    assert.equal(r2.status, 201)

    const r3 = await apiCall('POST', '/api/v1/ai-plans', { token, body: { prompt: 'Burst request 3' } })
    assert.equal(r3.status, 429)
    assert.equal(r3.body.error?.code, 'AI_RATE_LIMIT_EXCEEDED')
  } finally {
    if (prevMax === undefined) delete process.env.AI_RATE_LIMIT_MAX
    else process.env.AI_RATE_LIMIT_MAX = prevMax
    resetAiProviderExecutorForTests()
    resetAiRateLimiterForTests()
  }
})
