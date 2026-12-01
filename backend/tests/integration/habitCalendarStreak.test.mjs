import { attachPhoto } from '../support/proofFixture.mjs'
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { getBusinessDayBoundaries } from '../../src/common/utils/businessDay.js'

import { assertLiveIsolation, testApiBase } from '../support/liveIsolation.mjs'

const BASE_URL = testApiBase()
before(assertLiveIsolation)
const RUN_ID = `${Date.now()}_${Math.floor(Math.random() * 10000)}`

const api = async (method, path, { token, body } = {}) => {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text }
  }
  return { status: res.status, json }
}

const registerAndLogin = async (suffix) => {
  const email = `int02c_${suffix}_${RUN_ID}@example.com`
  const username = `c_${suffix}_${RUN_ID}`.slice(0, 26)
  const password = 'Password123!'
  const reg = await api('POST', '/auth/register', { body: { email, username, password } })
  assert.equal(reg.status, 201, `register failed: ${JSON.stringify(reg.json)}`)
  const login = await api('POST', '/auth/login', { body: { email, password } })
  assert.equal(login.status, 200, `login failed: ${JSON.stringify(login.json)}`)
  return {
    userId: reg.json.data.id,
    email,
    token: login.json.data.accessToken
  }
}

test('1. Habit (Quest + Recurring Schedule), concurrent execution creation lock, invalid/deactivated guards, Streak qualification & no daily inflation', async () => {
  const userA = await registerAndLogin('a')
  const userB = await registerAndLogin('b')

  // Create Habit (Quest priority 3 -> LOW = 10 XP / 5 Coin under Reward Policy V1)
  const habitQuest = await api('POST', '/quests', {
    token: userA.token,
    body: { title: `INT02C Daily Habit ${RUN_ID}`, type: 'SIMPLE', priority: 3 }
  })
  assert.equal(habitQuest.status, 201)
  assert.equal(habitQuest.json.data.xpReward, 10)
  assert.equal(habitQuest.json.data.coinReward, 5)
  const habitId = habitQuest.json.data.id

  const yesterdayIso = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  const habitSched = await api('POST', `/quests/${habitId}/schedules`, {
    token: userA.token,
    body: {
      scheduleType: 'RECURRING',
      timezone: 'Asia/Ho_Chi_Minh',
      startAt: yesterdayIso,
      recurrenceRule: { frequency: 'DAILY', interval: 1, timeOfDay: '08:00' }
    }
  })
  assert.equal(habitSched.status, 201)
  const scheduleId = habitSched.json.data.id

  // Single-request user-scoped GET /api/v1/schedules
  const listAllA = await api('GET', '/schedules?scheduleType=RECURRING', { token: userA.token })
  assert.equal(listAllA.status, 200)
  assert.ok(listAllA.json.data.some((s) => s.id === scheduleId))

  // Account isolation on GET /api/v1/schedules
  const listAllB = await api('GET', '/schedules?scheduleType=RECURRING', { token: userB.token })
  assert.equal(listAllB.status, 200)
  assert.equal(listAllB.json.data.length, 0)

  // Concurrent execution creation race (3 parallel POST /executions -> ONLY 1 succeeds, 2 return 409!)
  const createRace = await Promise.all([
    api('POST', '/executions', {
      token: userA.token,
      body: { questId: habitId, scheduleId, startImmediately: true }
    }),
    api('POST', '/executions', {
      token: userA.token,
      body: { questId: habitId, scheduleId, startImmediately: true }
    }),
    api('POST', '/executions', {
      token: userA.token,
      body: { questId: habitId, scheduleId, startImmediately: true }
    })
  ])
  const createdOk = createRace.filter((r) => r.status === 201)
  const createdConflict = createRace.filter((r) => r.status === 409)
  assert.equal(createdOk.length, 1, `Expected 1 created execution in race, got ${JSON.stringify(createRace.map((r) => r.status))}`)
  assert.equal(createdConflict.length, 2, `Expected 2 conflicts in race, got ${JSON.stringify(createRace.map((r) => r.status))}`)

  const execId = createdOk[0].json.data.id

  // Complete execution -> awards 10 XP / 5 Coin AND qualifies daily Streak to 1
  await attachPhoto(execId, userA.token)
  const completed = await api('POST', `/executions/${execId}/complete`, { token: userA.token })
  assert.equal(completed.status, 200)
  assert.equal(completed.json.data.rewardsEarned.xp, 10)
  assert.equal(completed.json.data.rewardsEarned.coin, 5)

  const gamA = await api('GET', '/gamification/me', { token: userA.token })
  assert.equal(gamA.json.data.totalXp, 10)
  assert.equal(gamA.json.data.coinBalance, 5)

  const streaksA = await api('GET', '/streaks', { token: userA.token })
  assert.equal(streaksA.status, 200)
  assert.ok(streaksA.json.data.length >= 1)
  assert.equal(streaksA.json.data[0].currentCount, 1)
  assert.equal(streaksA.json.data[0].longestCount, 1)
  assert.equal(streaksA.json.data[0].isQualifiedToday, true)

  const todayA = await api('GET', '/today', { token: userA.token })
  assert.equal(todayA.status, 200)
  assert.equal(todayA.json.data.streak.currentCount, 1)
  assert.equal(todayA.json.data.streak.longestCount, 1)
  assert.equal(todayA.json.data.streak.isQualifiedToday, true)

  // Duplicate same-day Habit occurrence must be rejected with 409
  const dupToday = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: habitId, scheduleId, startImmediately: true }
  })
  assert.equal(dupToday.status, 409)
  assert.equal(dupToday.json.error.code, 'EXECUTION_OCCURRENCE_ALREADY_COMPLETED')

  // Complete a SECOND separate Task on the same day -> Streak MUST NOT inflate (remains 1!)
  const secondTask = await api('POST', '/quests', {
    token: userA.token,
    body: { title: `INT02C Same Day Task ${RUN_ID}`, type: 'SIMPLE', priority: 2 }
  })
  assert.equal(secondTask.status, 201)
  const secondEx = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: secondTask.json.data.id, startImmediately: true }
  })
  assert.equal(secondEx.status, 201)
  await attachPhoto(secondEx.json.data.id, userA.token)
  const secondComp = await api('POST', `/executions/${secondEx.json.data.id}/complete`, { token: userA.token })
  assert.equal(secondComp.status, 200)
  assert.equal(secondComp.json.data.rewardsEarned.xp, 20)
  assert.equal(secondComp.json.data.rewardsEarned.coin, 10)

  const streaksAfterSecond = await api('GET', '/streaks', { token: userA.token })
  assert.equal(streaksAfterSecond.json.data[0].currentCount, 1, 'Multiple same-day completions must not inflate streak')

  // Deactivated schedule must reject execution creation (400 SCHEDULE_INACTIVE)
  const deact = await api('DELETE', `/schedules/${scheduleId}`, { token: userA.token })
  assert.equal(deact.status, 200)

  // Verify isActive query coercion (true / false / omitted / invalid)
  const activeOnly = await api('GET', '/schedules?isActive=true', { token: userA.token })
  assert.equal(activeOnly.status, 200)
  assert.equal(activeOnly.json.data.some((s) => s.id === scheduleId), false)

  const inactiveOnly = await api('GET', '/schedules?isActive=false', { token: userA.token })
  assert.equal(inactiveOnly.status, 200)
  assert.equal(inactiveOnly.json.data.some((s) => s.id === scheduleId), true)

  const allScheds = await api('GET', '/schedules', { token: userA.token })
  assert.equal(allScheds.status, 200)
  assert.equal(allScheds.json.data.some((s) => s.id === scheduleId), true)

  const invalidBool = await api('GET', '/schedules?isActive=notabool', { token: userA.token })
  assert.equal(invalidBool.status, 400)

  const execOnInactive = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: habitId, scheduleId, startImmediately: true }
  })
  assert.equal(execOnInactive.status, 400)
  assert.equal(execOnInactive.json.error.code, 'SCHEDULE_INACTIVE')

  // Unscheduled weekday guard: create WEEKLY schedule excluding today's weekday
  const todayDow = new Date().getUTCDay()
  const otherDow = (todayDow + 3) % 7
  const weeklyQuest = await api('POST', '/quests', {
    token: userA.token,
    body: { title: `INT02C Weekly Guard ${RUN_ID}`, type: 'SIMPLE', priority: 3 }
  })
  const weeklySched = await api('POST', `/quests/${weeklyQuest.json.data.id}/schedules`, {
    token: userA.token,
    body: {
      scheduleType: 'RECURRING',
      timezone: 'UTC',
      startAt: yesterdayIso,
      recurrenceRule: { frequency: 'WEEKLY', interval: 1, daysOfWeek: [otherDow], timeOfDay: '09:00' }
    }
  })
  assert.equal(weeklySched.status, 201)
  const invalidDayExec = await api('POST', '/executions', {
    token: userA.token,
    body: {
      questId: weeklyQuest.json.data.id,
      scheduleId: weeklySched.json.data.id,
      scheduledAt: new Date().toISOString()
    }
  })
  assert.equal(invalidDayExec.status, 400)
  assert.equal(invalidDayExec.json.error.code, 'INVALID_OCCURRENCE_DATE')

  // User B streak & gamification remain completely isolated at 0
  const todayB = await api('GET', '/today', { token: userB.token })
  assert.equal(todayB.json.data.streak.currentCount, 0)
  assert.equal(todayB.json.data.gamification.totalXp, 0)
})

test('2. Deterministic Timezone Boundaries (Vietnam midnight, UTC rollover, Asia/Tokyo, year boundary)', () => {
  // 2026-12-31T17:30:00Z -> UTC is 2026-12-31, Asia/Ho_Chi_Minh (+7) is 2027-01-01, Asia/Tokyo (+9) is 2027-01-01
  const rollover = new Date('2026-12-31T17:30:00.000Z')
  const utc = getBusinessDayBoundaries(rollover, 'UTC')
  const vn = getBusinessDayBoundaries(rollover, 'Asia/Ho_Chi_Minh')
  const jp = getBusinessDayBoundaries(rollover, 'Asia/Tokyo')

  assert.equal(utc.todayDateKey, '2026-12-31')
  assert.equal(vn.todayDateKey, '2027-01-01')
  assert.equal(jp.todayDateKey, '2027-01-01')

  // 2026-11-27T15:30:00Z -> VN (+7) is 22:30 (2026-11-27), Tokyo (+9) is 00:30 (2026-11-28)
  const tokyoBoundary = new Date('2026-11-27T15:30:00.000Z')
  assert.equal(getBusinessDayBoundaries(tokyoBoundary, 'Asia/Ho_Chi_Minh').todayDateKey, '2026-11-27')
  assert.equal(getBusinessDayBoundaries(tokyoBoundary, 'Asia/Tokyo').todayDateKey, '2026-11-28')
})
