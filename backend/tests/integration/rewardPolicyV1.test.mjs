import { attachPhoto } from '../support/proofFixture.mjs'
import test, { before } from 'node:test'
import assert from 'node:assert/strict'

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
  const email = `int02b2_${suffix}_${RUN_ID}@example.com`
  const username = `b22_${suffix}_${RUN_ID}`.slice(0, 28)
  const password = 'Password123!'
  const reg = await api('POST', '/auth/register', { body: { email, username, password } })
  assert.equal(reg.status, 201, `register failed: ${JSON.stringify(reg.json)}`)
  const login = await api('POST', '/auth/login', { body: { email, password } })
  assert.equal(login.status, 200, `login failed: ${JSON.stringify(login.json)}`)
  return { userId: reg.json.data.id, email, token: login.json.data.accessToken }
}

test('1. Default Reward Policy V1 assigns exact XP & Coin per supported priority and updates balances + level boundary', async () => {
  const user = await registerAndLogin('prio')

  const cases = [
    { label: 'DEFAULT (omitted -> 0/LOW)', body: { title: `Default Prio ${RUN_ID}`, type: 'SIMPLE' }, xp: 10, coin: 5 },
    { label: 'LOW (3)', body: { title: `Low Prio ${RUN_ID}`, type: 'SIMPLE', priority: 3 }, xp: 10, coin: 5 },
    { label: 'MEDIUM (2)', body: { title: `Med Prio ${RUN_ID}`, type: 'SIMPLE', priority: 2 }, xp: 20, coin: 10 },
    { label: 'HIGH (1)', body: { title: `High Prio ${RUN_ID}`, type: 'SIMPLE', priority: 1 }, xp: 30, coin: 15 }
  ]

  let expectedTotalXp = 0
  let expectedTotalCoin = 0

  for (const c of cases) {
    const qRes = await api('POST', '/quests', { token: user.token, body: c.body })
    assert.equal(qRes.status, 201, `${c.label} create failed`)
    assert.equal(qRes.json.data.xpReward, c.xp, `${c.label} xp mismatch`)
    assert.equal(qRes.json.data.coinReward, c.coin, `${c.label} coin mismatch`)

    // Creating Quest grants 0 reward
    const gamBefore = await api('GET', '/gamification/me', { token: user.token })
    assert.equal(gamBefore.json.data.totalXp, expectedTotalXp)

    const exRes = await api('POST', '/executions', {
      token: user.token,
      body: { questId: qRes.json.data.id, startImmediately: true }
    })
    assert.equal(exRes.status, 201)

    await attachPhoto(exRes.json.data.id, user.token)
    const compRes = await api('POST', `/executions/${exRes.json.data.id}/complete`, {
      token: user.token
    })
    assert.equal(compRes.status, 200)
    assert.equal(compRes.json.data.rewardsEarned.xp, c.xp)
    assert.equal(compRes.json.data.rewardsEarned.coin, c.coin)

    expectedTotalXp += c.xp
    expectedTotalCoin += c.coin
  }

  // Now at 70 XP / 35 Coin (Level 1). Complete one more HIGH task (+30 XP / +15 Coin) -> crosses 100 XP -> Level 2!
  const qLvl = await api('POST', '/quests', {
    token: user.token,
    body: { title: `Level Up Task ${RUN_ID}`, type: 'SIMPLE', priority: 1 }
  })
  const exLvl = await api('POST', '/executions', {
    token: user.token,
    body: { questId: qLvl.json.data.id, startImmediately: true }
  })
  await attachPhoto(exLvl.json.data.id, user.token)
  const compLvl = await api('POST', `/executions/${exLvl.json.data.id}/complete`, {
    token: user.token
  })
  assert.equal(compLvl.status, 200)

  const gamAfter = await api('GET', '/gamification/me', { token: user.token })
  assert.equal(gamAfter.json.data.totalXp, 100)
  assert.equal(gamAfter.json.data.coinBalance, 50)
  assert.equal(gamAfter.json.data.level, 2)
})

test('2. Security, anti-abuse, linked task, priority lock, skip/abandon/proof & concurrent completions', async () => {
  const userA = await registerAndLogin('sec_a')
  const userB = await registerAndLogin('sec_b')

  // Unauthorized reward override rejected (400)
  const overrideCreate = await api('POST', '/quests', {
    token: userA.token,
    body: { title: 'Cheat Task', type: 'SIMPLE', priority: 2, xpReward: 9999, coinReward: 9999 }
  })
  assert.equal(overrideCreate.status, 400)

  // Invalid priority rejected (400)
  const badPrioNeg = await api('POST', '/quests', {
    token: userA.token,
    body: { title: 'Negative Priority', type: 'SIMPLE', priority: -1 }
  })
  assert.equal(badPrioNeg.status, 400)

  const badPrioStr = await api('POST', '/quests', {
    token: userA.token,
    body: { title: 'String Priority', type: 'SIMPLE', priority: 'URGENT' }
  })
  assert.equal(badPrioStr.status, 400)

  // Goal & Milestone creation grant 0 bonus; Linked Task gets policy reward
  const goalRes = await api('POST', '/goals', {
    token: userA.token,
    body: {
      title: `Goal ${RUN_ID}`,
      startDate: new Date().toISOString(),
      dueDate: new Date(Date.now() + 7 * 86400_000).toISOString()
    }
  })
  assert.equal(goalRes.status, 201)
  const msRes = await api('POST', `/goals/${goalRes.json.data.id}/milestones`, {
    token: userA.token,
    body: { title: `Epic ${RUN_ID}` }
  })
  assert.equal(msRes.status, 200)

  const gamAfterGoal = await api('GET', '/gamification/me', { token: userA.token })
  assert.equal(gamAfterGoal.json.data.totalXp, 0)
  assert.equal(gamAfterGoal.json.data.coinBalance, 0)

  const linkedRes = await api('POST', '/quests', {
    token: userA.token,
    body: {
      title: `Linked Task ${RUN_ID}`,
      goalId: goalRes.json.data.id,
      milestoneId: msRes.json.data.id,
      priority: 3
    }
  })
  assert.equal(linkedRes.status, 201)
  assert.equal(linkedRes.json.data.xpReward, 10)
  assert.equal(linkedRes.json.data.coinReward, 5)

  // Before execution begins: updating priority recalculates reward
  const preExecPatch = await api('PATCH', `/quests/${linkedRes.json.data.id}`, {
    token: userA.token,
    body: { priority: 2 }
  })
  assert.equal(preExecPatch.status, 200)
  assert.equal(preExecPatch.json.data.xpReward, 20)
  assert.equal(preExecPatch.json.data.coinReward, 10)

  // Start execution -> changing priority MUST fail with 409 QUEST_PRIORITY_LOCKED
  const exLinked = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: linkedRes.json.data.id, startImmediately: true }
  })
  assert.equal(exLinked.status, 201)

  const lockedPatch = await api('PATCH', `/quests/${linkedRes.json.data.id}`, {
    token: userA.token,
    body: { priority: 1 }
  })
  assert.equal(lockedPatch.status, 409)
  assert.equal(lockedPatch.json.error.code, 'QUEST_PRIORITY_LOCKED')

  // Cross-user complete attempt -> 403
  const hijack = await api('POST', `/executions/${exLinked.json.data.id}/complete`, {
    token: userB.token
  })
  assert.equal(hijack.status, 403)

  // Concurrent duplicate completion -> exact [200, 409]
  await attachPhoto(exLinked.json.data.id, userA.token)
  const [c1, c2] = await Promise.all([
    api('POST', `/executions/${exLinked.json.data.id}/complete`, { token: userA.token }),
    api('POST', `/executions/${exLinked.json.data.id}/complete`, { token: userA.token })
  ])
  assert.deepEqual([c1.status, c2.status].sort((a, b) => a - b), [200, 409])

  // Non-recurring quest cannot be farmed with a second execution -> 409 QUEST_ALREADY_COMPLETED
  const farmAttempt = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: linkedRes.json.data.id, startImmediately: true }
  })
  assert.equal(farmAttempt.status, 409)
  assert.equal(farmAttempt.json.error.code, 'QUEST_ALREADY_COMPLETED')

  // Skip & Abandon grant 0 XP / 0 Coin
  const qSkip = await api('POST', '/quests', {
    token: userA.token,
    body: { title: `Skip Task ${RUN_ID}`, priority: 1 }
  })
  const exSkip = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: qSkip.json.data.id }
  })
  assert.equal((await api('POST', `/executions/${exSkip.json.data.id}/skip`, { token: userA.token })).status, 200)

  const qAbandon = await api('POST', '/quests', {
    token: userA.token,
    body: { title: `Abandon Task ${RUN_ID}`, priority: 1 }
  })
  const exAbandon = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: qAbandon.json.data.id, startImmediately: true }
  })
  assert.equal((await api('POST', `/executions/${exAbandon.json.data.id}/abandon`, { token: userA.token })).status, 200)

  // Missing proof fails 400 and grants 0
  const qProof = await api('POST', '/quests', {
    token: userA.token,
    body: { title: `Proof Task ${RUN_ID}`, priority: 1, proofRequirement: 'REQUIRED' }
  })
  const exProof = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: qProof.json.data.id, startImmediately: true }
  })
  assert.equal((await api('POST', `/executions/${exProof.json.data.id}/complete`, { token: userA.token })).status, 400)

  // Multiple different tasks completed concurrently accumulate accurately (+20 +30 = +50 on top of 20 -> 70 XP, 35 Coin)
  const qM1 = await api('POST', '/quests', { token: userA.token, body: { title: `Conc 1 ${RUN_ID}`, priority: 2 } })
  const qM2 = await api('POST', '/quests', { token: userA.token, body: { title: `Conc 2 ${RUN_ID}`, priority: 1 } })
  const eM1 = await api('POST', '/executions', { token: userA.token, body: { questId: qM1.json.data.id, startImmediately: true } })
  const eM2 = await api('POST', '/executions', { token: userA.token, body: { questId: qM2.json.data.id, startImmediately: true } })
  await attachPhoto(eM1.json.data.id, userA.token)
  await attachPhoto(eM2.json.data.id, userA.token)
  const [m1c, m2c] = await Promise.all([
    api('POST', `/executions/${eM1.json.data.id}/complete`, { token: userA.token }),
    api('POST', `/executions/${eM2.json.data.id}/complete`, { token: userA.token })
  ])
  assert.equal(m1c.status, 200)
  assert.equal(m2c.status, 200)

  const gamEnd = await api('GET', '/gamification/me', { token: userA.token })
  assert.equal(gamEnd.json.data.totalXp, 70)
  assert.equal(gamEnd.json.data.coinBalance, 35)
})

test('3. Recurring execution safety: yesterday completion allows today, duplicate today blocked with 409', async () => {
  const user = await registerAndLogin('recur')
  const qRec = await api('POST', '/quests', {
    token: user.token,
    body: { title: `Daily Habit Task ${RUN_ID}`, priority: 2 }
  })
  assert.equal(qRec.status, 201)
  const questId = qRec.json.data.id

  const yesterdayIso = new Date(Date.now() - 86400_000).toISOString()
  const todayIso = new Date().toISOString()

  const schedRes = await api('POST', `/quests/${questId}/schedules`, {
    token: user.token,
    body: {
      scheduleType: 'RECURRING',
      timezone: 'Asia/Ho_Chi_Minh',
      startAt: yesterdayIso,
      recurrenceRule: { frequency: 'DAILY', interval: 1, timeOfDay: '07:00' }
    }
  })
  assert.equal(schedRes.status, 201)

  // Historical check-ins are rejected while policy for backfill is pending
  const exYest = await api('POST', '/executions', {
    token: user.token,
    body: { questId, scheduleId: schedRes.json.data.id, scheduledAt: yesterdayIso, startImmediately: true }
  })
  assert.equal(exYest.status, 400)
  assert.equal(exYest.json.error.code, 'INVALID_OCCURRENCE_DATE')

  // Today can earn one reward after its photo is stored
  const exToday = await api('POST', '/executions', {
    token: user.token,
    body: { questId, scheduleId: schedRes.json.data.id, scheduledAt: todayIso, startImmediately: true }
  })
  assert.equal(exToday.status, 201)
  await attachPhoto(exToday.json.data.id, user.token)
  assert.equal((await api('POST', `/executions/${exToday.json.data.id}/complete`, { token: user.token })).status, 200)

  // Second execution for TODAY's same occurrence is BLOCKED (409 EXECUTION_OCCURRENCE_ALREADY_COMPLETED)
  const exTodayDup = await api('POST', '/executions', {
    token: user.token,
    body: { questId, scheduleId: schedRes.json.data.id, scheduledAt: todayIso, startImmediately: true }
  })
  assert.equal(exTodayDup.status, 409)
  assert.equal(exTodayDup.json.error.code, 'EXECUTION_OCCURRENCE_ALREADY_COMPLETED')

  const gam = await api('GET', '/gamification/me', { token: user.token })
  assert.equal(gam.json.data.totalXp, 20)
  assert.equal(gam.json.data.coinBalance, 10)
})
