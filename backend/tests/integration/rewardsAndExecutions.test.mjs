import { attachPhoto } from '../support/proofFixture.mjs'
import test, { before } from 'node:test'
import assert from 'node:assert/strict'

import { assertLiveIsolation, testApiBase, openVerifiedTestDatabase } from '../support/liveIsolation.mjs'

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

const configureTestQuestRewards = async (questId, xpReward, coinReward) => {
  const client = await openVerifiedTestDatabase()
  try {
    const result = await client.query(
      'UPDATE "Quest" SET "xpReward" = $1, "coinReward" = $2 WHERE id = $3',
      [xpReward, coinReward, questId]
    )
    assert.equal(result.rowCount, 1)
  } finally {
    await client.end()
  }
}

const registerAndLogin = async (suffix) => {
  const email = `int02b1_${suffix}_${RUN_ID}@example.com`
  const username = `int02b1_${suffix}_${RUN_ID}`.slice(0, 28)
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

test('1. Eligible Quest completion awards XP/Coin atomically, records ledger, and enforces idempotency + concurrency + proof guard', async () => {
  const userA = await registerAndLogin('a')
  const userB = await registerAndLogin('b')

  // Initial state for User A
  const initialGam = await api('GET', '/gamification/me', { token: userA.token })
  assert.equal(initialGam.status, 200)
  assert.equal(initialGam.json.data.totalXp, 0)
  assert.equal(initialGam.json.data.level, 1)
  assert.equal(initialGam.json.data.coinBalance, 0)

  // Create two SIMPLE quests via real API (verify INT-02B.2 default policy: omitted priority=0 -> 10 XP / 5 Coin)
  const q1Res = await api('POST', '/quests', {
    token: userA.token,
    body: { title: `INT02B1 Rewarded Quest 1 ${RUN_ID}`, type: 'SIMPLE' }
  })
  assert.equal(q1Res.status, 201)
  assert.equal(q1Res.json.data.xpReward, 10)
  assert.equal(q1Res.json.data.coinReward, 5)
  const q1Id = q1Res.json.data.id

  const q2Res = await api('POST', '/quests', {
    token: userA.token,
    body: { title: `INT02B1 Rewarded Quest 2 ${RUN_ID}`, type: 'SIMPLE' }
  })
  assert.equal(q2Res.status, 201)
  const q2Id = q2Res.json.data.id

  // Configure non-zero rewards on the two test quests (using aiPlansService reference values 50/20 and 60/25 -> tests level-up at 110 XP!)
  await configureTestQuestRewards(q1Id, 50, 20)
  await configureTestQuestRewards(q2Id, 60, 25)

  // 1a. Create + Start + Complete Quest 1
  const ex1Create = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: q1Id }
  })
  assert.equal(ex1Create.status, 201)
  const ex1Id = ex1Create.json.data.id

  // Invalid completion before start (PLANNED -> complete must fail 400 and award nothing)
  const prematureComplete = await api('POST', `/executions/${ex1Id}/complete`, { token: userA.token })
  assert.equal(prematureComplete.status, 400)
  assert.equal(prematureComplete.json.error.code, 'EXECUTION_NOT_STARTED')

  const ex1Start = await api('POST', `/executions/${ex1Id}/start`, { token: userA.token })
  assert.equal(ex1Start.status, 200)
  assert.equal(ex1Start.json.data.status, 'IN_PROGRESS')

  await attachPhoto(ex1Id, userA.token)
  const ex1Complete = await api('POST', `/executions/${ex1Id}/complete`, { token: userA.token })
  assert.equal(ex1Complete.status, 200)
  assert.equal(ex1Complete.json.data.execution.status, 'COMPLETED')
  assert.equal(ex1Complete.json.data.rewardsEarned.xp, 50)
  assert.equal(ex1Complete.json.data.rewardsEarned.coin, 20)

  // Verify Gamification API + Today API + Audit Ledger
  const afterQ1Gam = await api('GET', '/gamification/me', { token: userA.token })
  assert.equal(afterQ1Gam.status, 200)
  assert.equal(afterQ1Gam.json.data.totalXp, 50)
  assert.equal(afterQ1Gam.json.data.coinBalance, 20)
  assert.equal(afterQ1Gam.json.data.level, 1)
  assert.equal(afterQ1Gam.json.data.progressPercentage, 50)

  const afterQ1Today = await api('GET', '/today', { token: userA.token })
  assert.equal(afterQ1Today.status, 200)
  assert.equal(afterQ1Today.json.data.gamification.totalXp, 50)
  assert.equal(afterQ1Today.json.data.gamification.coinBalance, 20)

  const xpTxRes = await api('GET', '/gamification/me/xp-transactions', { token: userA.token })
  assert.equal(xpTxRes.status, 200)
  assert.ok(
    xpTxRes.json.data.some((t) => t.sourceType === 'QUEST_EXECUTION' && t.sourceId === ex1Id && t.amount === 50),
    'Expected XpTransaction ledger entry for ex1'
  )

  const coinTxRes = await api('GET', '/gamification/me/coin-transactions', { token: userA.token })
  assert.equal(coinTxRes.status, 200)
  assert.ok(
    coinTxRes.json.data.some((t) => t.sourceType === 'QUEST_EXECUTION' && t.sourceId === ex1Id && t.amount === 20),
    'Expected CoinTransaction ledger entry for ex1'
  )

  // 1b. Repeated completion must return 409 and NOT double-award
  const repeatComplete = await api('POST', `/executions/${ex1Id}/complete`, { token: userA.token })
  assert.equal(repeatComplete.status, 409)
  assert.equal(repeatComplete.json.error.code, 'EXECUTION_ALREADY_COMPLETED')

  const afterRepeatGam = await api('GET', '/gamification/me', { token: userA.token })
  assert.equal(afterRepeatGam.json.data.totalXp, 50)
  assert.equal(afterRepeatGam.json.data.coinBalance, 20)

  // 1c. Concurrent completion race on Quest 2 (3 parallel requests -> exactly 1 succeeds, triggers level-up to Level 2 at 110 XP!)
  const ex2Create = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: q2Id, startImmediately: true }
  })
  assert.equal(ex2Create.status, 201)
  const ex2Id = ex2Create.json.data.id

  await attachPhoto(ex2Id, userA.token)
  const raceResults = await Promise.all([
    api('POST', `/executions/${ex2Id}/complete`, { token: userA.token }),
    api('POST', `/executions/${ex2Id}/complete`, { token: userA.token }),
    api('POST', `/executions/${ex2Id}/complete`, { token: userA.token })
  ])
  const okCount = raceResults.filter((r) => r.status === 200).length
  const conflictCount = raceResults.filter((r) => r.status === 409).length
  assert.equal(okCount, 1, `Expected exactly 1 success in race, got ${JSON.stringify(raceResults.map((r) => r.status))}`)
  assert.equal(conflictCount, 2, `Expected 2 conflicts in race, got ${JSON.stringify(raceResults.map((r) => r.status))}`)

  const afterRaceGam = await api('GET', '/gamification/me', { token: userA.token })
  assert.equal(afterRaceGam.json.data.totalXp, 110)
  assert.equal(afterRaceGam.json.data.coinBalance, 45)
  assert.equal(afterRaceGam.json.data.level, 2)
  assert.equal(afterRaceGam.json.data.progressPercentage, 10)

  // 1d. Required-proof Quest without proof must fail with 400 PROOF_REQUIRED and award nothing
  const proofQuest = await api('POST', '/quests', {
    token: userA.token,
    body: { title: `Proof Guard Quest ${RUN_ID}`, type: 'SIMPLE', proofRequirement: 'REQUIRED' }
  })
  assert.equal(proofQuest.status, 201)
  await configureTestQuestRewards(proofQuest.json.data.id, 40, 15)

  const proofEx = await api('POST', '/executions', {
    token: userA.token,
    body: { questId: proofQuest.json.data.id, startImmediately: true }
  })
  assert.equal(proofEx.status, 201)

  const proofComplete = await api('POST', `/executions/${proofEx.json.data.id}/complete`, { token: userA.token })
  assert.equal(proofComplete.status, 400)
  assert.equal(proofComplete.json.error.code, 'PROOF_REQUIRED')

  const afterProofFailGam = await api('GET', '/gamification/me', { token: userA.token })
  assert.equal(afterProofFailGam.json.data.totalXp, 110)
  assert.equal(afterProofFailGam.json.data.coinBalance, 45)

  // 1e. Account Isolation: User B must still have 0 XP and 0 Coin
  const userBGam = await api('GET', '/gamification/me', { token: userB.token })
  assert.equal(userBGam.status, 200)
  assert.equal(userBGam.json.data.totalXp, 0)
  assert.equal(userBGam.json.data.coinBalance, 0)
  assert.equal(userBGam.json.data.level, 1)
})
