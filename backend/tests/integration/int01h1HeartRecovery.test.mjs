import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { assertLiveIsolation, openVerifiedTestDatabase, testApiBase } from '../support/liveIsolation.mjs'
import { heartService } from '../../build/src/modules/gamification/heartService.js'

const API = testApiBase()

async function apiJson(method, route, { token = null, body = null, headers = {} } = {}) {
  const reqHeaders = { ...headers }
  if (token) reqHeaders.Authorization = `Bearer ${token}`
  if (body !== null) reqHeaders['Content-Type'] = 'application/json'
  const res = await fetch(`${API}${route}`, {
    method,
    headers: reqHeaders,
    body: body !== null ? JSON.stringify(body) : undefined
  })
  const text = await res.text()
  let data = null
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }
  return { status: res.status, data }
}

async function registerAndLogin(prefix) {
  const s = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`
  const user = { username: s, email: `${s}@qa.example.com`, password: 'Password123!' }
  assert.equal((await apiJson('POST', '/auth/register', { body: user })).status, 201)
  const login = await apiJson('POST', '/auth/login', { body: { email: user.email, password: user.password } })
  assert.equal(login.status, 200)
  return { id: login.data.data.user.id, token: login.data.data.accessToken }
}

async function seedRequiredTaskForDay(db, userId, businessDate, completed) {
  const questId = randomUUID()
  const createdAt = `${businessDate}T02:00:00.000Z`
  const dueAt = `${businessDate}T06:00:00.000Z`
  await db.query(
    `INSERT INTO "Quest" (id, "userId", title, type, status, priority, "dueAt", "createdAt", "updatedAt", "completedAt")
     VALUES ($1, $2, $3, 'SIMPLE', 'ACTIVE', 2, $4::timestamp, $5::timestamp, $5::timestamp, $6::timestamp)`,
    [questId, userId, `Task ${businessDate}`, dueAt, createdAt, completed ? dueAt : null]
  )
  if (completed) {
    await db.query(
      `INSERT INTO "QuestExecution" (id, "questId", "userId", status, "scheduledAt", "startedAt", "completedAt", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, 'COMPLETED', $4::timestamp, $4::timestamp, $4::timestamp, $4::timestamp, $4::timestamp)`,
      [randomUUID(), questId, userId, dueAt]
    )
  }
}

test('INT-01H.1: Discipline (3d), Natural (72h), Coin (100c/day), Concurrency & Test-Clock Security (20 scenarios)', async () => {
  await assertLiveIsolation()

  const alice = await registerAndLogin('h1_disc')
  const bob = await registerAndLogin('h1_nat')
  const carol = await registerAndLogin('h1_coin')

  const db = await openVerifiedTestDatabase()
  try {
    // =========================================================================
    // A. DISCIPLINE RECOVERY (Scenarios 1, 2, 3, 4, 5, 17, 18)
    // =========================================================================
    // Activate Alice on 2026-10-01 at 1/3 Hearts with anchor far in future so Natural doesn't interfere
    await heartService.ensureHeartAccount(alice.id, undefined, new Date('2026-10-01T08:00:00+07:00'))
    await db.query(
      `UPDATE "HeartAccount"
       SET balance = 1, "consecutiveFailedDays" = 0, "consecutiveSuccessDays" = 0,
           "activatedAt" = '2026-10-01T08:00:00+07:00',
           "naturalRecoveryAnchorAt" = '2026-12-01T00:00:00+07:00'
       WHERE "userId" = $1`,
      [alice.id]
    )

    // Day 1 (Oct 02): SUCCESS -> 1/3 progress, still 1 Heart (Scenario 2)
    await seedRequiredTaskForDay(db, alice.id, '2026-10-02', true)
    await heartService.evaluateBusinessDayForUser(alice.id, '2026-10-02', { now: new Date('2026-10-15T10:00:00+07:00') })
    let row = (await db.query('SELECT balance, "consecutiveSuccessDays" FROM "HeartAccount" WHERE "userId" = $1', [alice.id])).rows[0]
    assert.equal(row.balance, 1)
    assert.equal(row.consecutiveSuccessDays, 1)

    // Day 2 (Oct 03): EMPTY DAY -> PAUSE policy preserves consecutiveSuccessDays = 1 (Scenario 4)
    await heartService.evaluateBusinessDayForUser(alice.id, '2026-10-03', { now: new Date('2026-10-15T10:00:00+07:00') })
    row = (await db.query('SELECT balance, "consecutiveSuccessDays" FROM "HeartAccount" WHERE "userId" = $1', [alice.id])).rows[0]
    assert.equal(row.balance, 1)
    assert.equal(row.consecutiveSuccessDays, 1, 'Empty day must pause (preserve) discipline progress')

    // Day 3 (Oct 04): FAILED -> resets discipline sequence to 0 (Scenario 3)
    await seedRequiredTaskForDay(db, alice.id, '2026-10-04', false)
    await heartService.evaluateBusinessDayForUser(alice.id, '2026-10-04', { now: new Date('2026-10-15T10:00:00+07:00') })
    row = (await db.query('SELECT balance, "consecutiveSuccessDays" FROM "HeartAccount" WHERE "userId" = $1', [alice.id])).rows[0]
    assert.equal(row.balance, 1)
    assert.equal(row.consecutiveSuccessDays, 0, 'Failed eligible day must reset discipline sequence')

    // Days 4, 5, 6 (Oct 05, 06, 07): 3 consecutive SUCCESS days -> recover exactly +1 Heart! (Scenario 1 & 2)
    await seedRequiredTaskForDay(db, alice.id, '2026-10-05', true)
    await seedRequiredTaskForDay(db, alice.id, '2026-10-06', true)
    await seedRequiredTaskForDay(db, alice.id, '2026-10-07', true)

    await heartService.evaluateBusinessDayForUser(alice.id, '2026-10-05', { now: new Date('2026-10-15T10:00:00+07:00') })
    await heartService.evaluateBusinessDayForUser(alice.id, '2026-10-06', { now: new Date('2026-10-15T10:00:00+07:00') })
    row = (await db.query('SELECT balance, "consecutiveSuccessDays" FROM "HeartAccount" WHERE "userId" = $1', [alice.id])).rows[0]
    assert.equal(row.balance, 1, '2 days must NOT recover Heart yet')
    assert.equal(row.consecutiveSuccessDays, 2)

    await heartService.evaluateBusinessDayForUser(alice.id, '2026-10-07', { now: new Date('2026-10-15T10:00:00+07:00') })
    row = (await db.query('SELECT balance, "consecutiveSuccessDays" FROM "HeartAccount" WHERE "userId" = $1', [alice.id])).rows[0]
    assert.equal(row.balance, 2, '3rd consecutive successful day must recover +1 Heart')
    assert.equal(row.consecutiveSuccessDays, 0, '3-day sequence must be consumed once')

    // Scenario 5: Repeated evaluation of Oct 07 must NOT grant duplicate recovery
    const dupEval = await heartService.evaluateBusinessDayForUser(alice.id, '2026-10-07', { now: new Date('2026-10-15T10:00:00+07:00') })
    assert.equal(dupEval.alreadyEvaluated, true)
    row = (await db.query('SELECT balance FROM "HeartAccount" WHERE "userId" = $1', [alice.id])).rows[0]
    assert.equal(row.balance, 2)

    // =========================================================================
    // B. NATURAL RECOVERY — 72 HOURS (Scenarios 6, 7, 8, 9)
    // =========================================================================
    const anchorT0 = new Date('2026-11-01T00:00:00Z')
    await heartService.ensureHeartAccount(bob.id, undefined, anchorT0)
    await db.query(
      `UPDATE "HeartAccount"
       SET balance = 0, "naturalRecoveryAnchorAt" = $2::timestamp, "activatedAt" = $2::timestamp
       WHERE "userId" = $1`,
      [bob.id, anchorT0.toISOString()]
    )

    // Scenario 6: Before 72h (71h59m) -> remains pending (0 Hearts)
    const before72h = new Date(anchorT0.getTime() + (72 * 3600 - 60) * 1000)
    const natEarly = await heartService.applyNaturalRecoveryForUser(bob.id, { now: before72h })
    assert.equal(natEarly.recoveredCount, 0)
    assert.equal(natEarly.account.balance, 0)

    // Scenario 7: Exactly at 72h -> recovers +1 Heart
    const at72h = new Date(anchorT0.getTime() + 72 * 3600 * 1000)
    const natExact = await heartService.applyNaturalRecoveryForUser(bob.id, { now: at72h })
    assert.equal(natExact.recoveredCount, 1)
    assert.equal(natExact.account.balance, 1)

    // Scenario 8 & 9: Prolonged downtime (300h later -> 4+ intervals elapsed) -> chronological reconciliation recovers up to maxBalance (3), NEVER > 3!
    const afterDowntime = new Date(at72h.getTime() + 300 * 3600 * 1000)
    await heartService.reconcileUserHearts(bob.id, { now: afterDowntime })
    const bobRow = (await db.query('SELECT balance, "naturalRecoveryAnchorAt" FROM "HeartAccount" WHERE "userId" = $1', [bob.id])).rows[0]
    assert.equal(bobRow.balance, 3, 'Natural recovery must cap at maxBalance=3')
    assert.equal(bobRow.naturalRecoveryAnchorAt, null, 'Anchor must clear when Heart is full')

    // =========================================================================
    // C. COIN RECOVERY — 100 COIN / MAX 1 PER DAY + CONCURRENCY (Scenarios 10..16, 18, 19, 20)
    // =========================================================================
    // Scenario 11: Full Heart (3/3) rejects Coin recovery without charging!
    await heartService.ensureHeartAccount(carol.id)
    await db.query(
      `INSERT INTO "UserGamification" ("userId", "currentXp", "totalXp", level, "coinBalance")
       VALUES ($1, 0, 0, 1, 250)
       ON CONFLICT ("userId") DO UPDATE SET "coinBalance" = 250`,
      [carol.id]
    )
    const fullReject = await apiJson('POST', '/gamification/me/heart-recovery/coin', { token: carol.token })
    assert.equal(fullReject.status, 400)
    assert.equal(fullReject.data.error.code, 'HEART_ALREADY_FULL')
    assert.equal((await apiJson('GET', '/gamification/me', { token: carol.token })).data.data.coinBalance, 250)

    // Scenario 12: Insufficient Coin (< 100) prevents recovery
    await db.query('UPDATE "HeartAccount" SET balance = 1, "naturalRecoveryAnchorAt" = NOW() WHERE "userId" = $1', [carol.id])
    await db.query('UPDATE "UserGamification" SET "coinBalance" = 50 WHERE "userId" = $1', [carol.id])
    const lowCoin = await apiJson('POST', '/gamification/me/heart-recovery/coin', { token: carol.token })
    assert.equal(lowCoin.status, 400)
    assert.equal(lowCoin.data.error.code, 'INSUFFICIENT_COINS')

    // Scenario 10, 13, 14: Concurrent Coin recovery requests -> exactly 1 succeeds (-100 Coin), others fail with daily limit, NO double charge!
    await db.query('UPDATE "UserGamification" SET "coinBalance" = 250 WHERE "userId" = $1', [carol.id])
    const [r1, r2, r3] = await Promise.all([
      apiJson('POST', '/gamification/me/heart-recovery/coin', { token: carol.token }),
      apiJson('POST', '/gamification/me/heart-recovery/coin', { token: carol.token }),
      apiJson('POST', '/gamification/me/heart-recovery/coin', { token: carol.token })
    ])
    const okCoins = [r1, r2, r3].filter((r) => r.status === 201)
    const dupCoins = [r1, r2, r3].filter((r) => r.status === 409)
    assert.equal(okCoins.length, 1, 'Exactly 1 concurrent Coin recovery must succeed')
    assert.equal(dupCoins.length, 2, 'Remaining concurrent same-day Coin recoveries must be rejected with 409')
    assert.equal(okCoins[0].data.data.balanceAfter, 2)
    assert.equal(okCoins[0].data.data.newCoinBalance, 150)

    // Scenario 19: Reload/status query preserves eligibility (purchasedToday=true, eligible=false)
    const stRes = await apiJson('GET', '/gamification/me/heart-recovery', { token: carol.token })
    assert.equal(stRes.status, 200)
    assert.equal(stRes.data.data.balance, 2)
    assert.equal(stRes.data.data.coinRecovery.purchasedToday, true)
    assert.equal(stRes.data.data.coinRecovery.eligible, false)
    assert.equal(stRes.data.data.coinRecovery.reasonIfIneligible, 'HEART_COIN_DAILY_LIMIT')

    // Scenario 15: Concurrent Shop purchase (80 Coin) + Heart Coin recovery (100 Coin) with 120 Coin balance -> NEVER negative!
    await db.query('UPDATE "HeartAccount" SET balance = 1, "lastCoinRecoveryDate" = NULL, "naturalRecoveryAnchorAt" = NOW() WHERE "userId" = $1', [carol.id])
    await db.query('UPDATE "UserGamification" SET "coinBalance" = 120 WHERE "userId" = $1', [carol.id])
    const cat = (await apiJson('GET', '/rewards', { token: carol.token })).data.data
    const cap = cat.find((i) => i.code === 'student_cap') // 80 Coin
    const [shopRace, heartRace] = await Promise.all([
      apiJson('POST', `/rewards/${cap.id}/purchase`, { token: carol.token }),
      apiJson('POST', '/gamification/me/heart-recovery/coin', { token: carol.token })
    ])
    const raceSuccesses = [shopRace, heartRace].filter((r) => r.status === 201)
    assert.equal(raceSuccesses.length, 1, 'Only one of 80c Shop + 100c Heart can succeed with 120 Coin')
    const carolFinalCoin = (await apiJson('GET', '/gamification/me', { token: carol.token })).data.data.coinBalance
    assert.ok(carolFinalCoin >= 0, 'Coin balance must NEVER go negative under concurrent Shop + Heart recovery')

    // Scenario 16: Simultaneous Natural Recovery (72h elapsed at 2/3) + Coin Recovery -> Natural fills to 3/3 first, Coin is NOT charged!
    const oldAnchor = new Date(Date.now() - 80 * 3600 * 1000)
    await db.query(
      'UPDATE "HeartAccount" SET balance = 2, "lastCoinRecoveryDate" = NULL, "naturalRecoveryAnchorAt" = $2::timestamp WHERE "userId" = $1',
      [carol.id, oldAnchor.toISOString()]
    )
    await db.query('UPDATE "UserGamification" SET "coinBalance" = 200 WHERE "userId" = $1', [carol.id])
    const simRes = await apiJson('POST', '/gamification/me/heart-recovery/coin', { token: carol.token })
    assert.equal(simRes.status, 400)
    assert.equal(simRes.data.error.code, 'HEART_ALREADY_FULL', 'Natural recovery must run first and prevent charging Coin!')
    assert.equal((await apiJson('GET', '/gamification/me', { token: carol.token })).data.data.coinBalance, 200)

    // Scenario 18: Historical HeartLedger preserved with explicit reasons
    const ledgers = (await db.query('SELECT reason, delta FROM "HeartLedger" WHERE "userId" = $1', [alice.id])).rows
    assert.ok(ledgers.some((l) => l.reason === 'DISCIPLINE_RECOVERY' && l.delta === 1))
    const bobLedgers = (await db.query('SELECT reason, delta FROM "HeartLedger" WHERE "userId" = $1', [bob.id])).rows
    assert.equal(bobLedgers.filter((l) => l.reason === 'NATURAL_RECOVERY').length, 3)

    // Scenario 20: Untrusted request headers (without valid test-clock env/secret) CANNOT override server time!
    const spoofed = await apiJson('GET', '/gamification/me/heart-recovery', {
      token: carol.token,
      headers: { 'x-test-now': '2035-01-01T00:00:00Z', 'x-test-clock-secret': 'wrong_secret' }
    })
    assert.equal(spoofed.status, 200)
    assert.ok(!spoofed.data.data.serverTime.startsWith('2035-'), 'Untrusted x-test-now must be ignored')
  } finally {
    await db.end()
  }
})
