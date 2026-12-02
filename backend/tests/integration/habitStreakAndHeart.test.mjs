import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { assertLiveIsolation, openVerifiedTestDatabase, testApiBase } from '../support/liveIsolation.mjs'
import { attachPhoto, makeSeededPng } from '../support/proofFixture.mjs'
import { computeHabitStreaks } from '../../build/src/modules/schedules/habitHistory.js'
import {
  evaluateBusinessDayForUser,
  reconcileUserHearts
} from '../../build/src/modules/gamification/heartService.js'

before(assertLiveIsolation)

async function request(method, path, token, body, type = 'application/json') {
  const response = await fetch(testApiBase() + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': type },
    body: body instanceof Buffer || body === undefined ? body : JSON.stringify(body)
  })
  const mime = response.headers.get('Content-Type') ?? ''
  const payload = mime.includes('json') ? await response.json() : await response.arrayBuffer()
  return { status: response.status, data: payload?.data, error: payload?.error }
}

async function createAccount(prefix = 'int01d') {
  const username = `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 10)}`
  const creds = { email: `${username}@example.com`, password: 'HabitHeartQa123!' }
  assert.equal((await request('POST', '/auth/register', null, { username, ...creds })).status, 201)
  const login = await request('POST', '/auth/login', null, creds)
  assert.equal(login.status, 200)
  return { token: login.data.accessToken, userId: login.data.user.id, username }
}

test('computeHabitStreaks handles daily, selected-weekday, weekly, missed, unscheduled, and open-today rules deterministically', () => {
  // 1. Brand new habit -> 0 / 0
  const dailySchedule = {
    scheduleType: 'RECURRING',
    timezone: 'Asia/Ho_Chi_Minh',
    startAt: new Date('2026-11-20T00:00:00+07:00'),
    endAt: null,
    recurrenceRule: { frequency: 'DAILY', interval: 1 }
  }
  assert.deepEqual(computeHabitStreaks(dailySchedule, new Set(), '2026-12-01'), { currentStreak: 0, longestStreak: 0 })

  // 2. Daily: 3 consecutive days (Nov 25,26,27), missed Nov 28, completed Nov 29,30, today Dec 01 open
  const dailyDone = new Set(['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-29', '2026-11-30'])
  assert.deepEqual(computeHabitStreaks(dailySchedule, dailyDone, '2026-12-01'), { currentStreak: 2, longestStreak: 3 })

  // 3. Selected weekdays (Mon=1, Wed=3, Fri=5): unscheduled Tue/Thu/Sat/Sun do NOT break continuity
  const mwfSchedule = {
    scheduleType: 'RECURRING',
    timezone: 'Asia/Ho_Chi_Minh',
    startAt: new Date('2026-11-23T00:00:00+07:00'), // Monday
    endAt: null,
    recurrenceRule: { frequency: 'WEEKLY', interval: 1, daysOfWeek: [1, 3, 5] }
  }
  const mwfDone = new Set(['2026-11-23', '2026-11-25', '2026-11-27', '2026-11-30']) // Mon, Wed, Fri, Mon
  assert.deepEqual(computeHabitStreaks(mwfSchedule, mwfDone, '2026-12-01'), { currentStreak: 4, longestStreak: 4 })

  // Missing Wed 25 breaks streak at 1 (Fri 27 + Mon 30 = 2)
  const mwfMissed = new Set(['2026-11-23', '2026-11-27', '2026-11-30'])
  assert.deepEqual(computeHabitStreaks(mwfSchedule, mwfMissed, '2026-12-01'), { currentStreak: 2, longestStreak: 2 })
})

test('live Habit history API returns authoritative per-habit streaks, weekly scheduled denominator, proof URL and rejects duplicate proof', async () => {
  const user = await createAccount('habhist')
  const q = await request('POST', '/quests', user.token, { title: 'Chạy bộ T2-T4-T6', proofRequirement: 'REQUIRED' })
  assert.equal(q.status, 201)

  const sched = await request('POST', `/quests/${q.data.id}/schedules`, user.token, {
    scheduleType: 'RECURRING',
    timezone: 'Asia/Ho_Chi_Minh',
    startAt: new Date(Date.now() - 14 * 86_400_000).toISOString(),
    recurrenceRule: { frequency: 'WEEKLY', interval: 1, daysOfWeek: [1, 3, 5] }
  })
  assert.equal(sched.status, 201)

  const h0 = await request('GET', `/schedules/${sched.data.id}/history`, user.token)
  assert.equal(h0.status, 200)
  assert.equal(h0.data.currentStreak, 0)
  assert.equal(h0.data.longestStreak, 0)
  assert.equal(h0.data.weekScheduled, 3)
  assert.equal(h0.data.weekCompleted, 0)
  assert.equal(h0.data.days.length, 28)

  // Daily Habit checked in today -> streak becomes 1/1, proofUrl present, xpEarned > 0
  const qDaily = await request('POST', '/quests', user.token, { title: 'Đọc sách mỗi ngày', proofRequirement: 'REQUIRED' })
  const sDaily = await request('POST', `/quests/${qDaily.data.id}/schedules`, user.token, {
    scheduleType: 'RECURRING',
    timezone: 'Asia/Ho_Chi_Minh',
    startAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    recurrenceRule: { frequency: 'DAILY', interval: 1 }
  })
  const ex = await request('POST', '/executions', user.token, {
    questId: qDaily.data.id,
    scheduleId: sDaily.data.id,
    startImmediately: true
  })
  const imgA = await makeSeededPng('habit-hist-live-photo-001', { width: 120, height: 90 })
  await attachPhoto(ex.data.id, user.token, imgA, 'image/png')
  assert.equal((await request('POST', `/executions/${ex.data.id}/complete`, user.token)).status, 200)

  const h1 = await request('GET', `/schedules/${sDaily.data.id}/history`, user.token)
  assert.equal(h1.status, 200)
  assert.equal(h1.data.currentStreak, 1)
  assert.equal(h1.data.longestStreak, 1)
  assert.equal(h1.data.weekCompleted, 1)
  assert.equal(h1.data.weekScheduled, 7)
  const todayCell = h1.data.days.find((d) => d.date === h1.data.today)
  assert.equal(todayCell.status, 'COMPLETED')
  assert.ok(todayCell.proofUrl.startsWith('/api/v1/media/'))
  assert.ok(todayCell.xpEarned > 0)

  // Reusing imgA on a second Habit is rejected and does NOT advance its streak
  const qDaily2 = await request('POST', '/quests', user.token, { title: 'Habit 2 trùng ảnh', proofRequirement: 'REQUIRED' })
  const sDaily2 = await request('POST', `/quests/${qDaily2.data.id}/schedules`, user.token, {
    scheduleType: 'RECURRING',
    timezone: 'Asia/Ho_Chi_Minh',
    startAt: new Date(Date.now() - 86_400_000).toISOString(),
    recurrenceRule: { frequency: 'DAILY', interval: 1 }
  })
  const ex2 = await request('POST', '/executions', user.token, {
    questId: qDaily2.data.id,
    scheduleId: sDaily2.data.id,
    startImmediately: true
  })
  const dup = await request('PUT', `/media/executions/${ex2.data.id}/proof`, user.token, imgA, 'image/png')
  assert.equal(dup.status, 409)
  assert.equal(dup.error.code, 'PROOF_DUPLICATE_EXACT')
  const h2 = await request('GET', `/schedules/${sDaily2.data.id}/history`, user.token)
  assert.equal(h2.data.currentStreak, 0)
})

test('Heart daily evaluation enforces 2-consecutive-failed-days rule, empty-day reset, non-negative floor, concurrency, reconciliation & notifications', async () => {
  const user = await createAccount('heart')
  const stranger = await createAccount('heartother')

  // Initial gamification summary includes heart balance 3/3
  const g0 = await request('GET', '/gamification/me', user.token)
  assert.equal(g0.status, 200)
  assert.equal(g0.data.heart.balance, 3)
  assert.equal(g0.data.heart.maxBalance, 3)
  assert.equal(g0.data.heart.consecutiveFailedDays, 0)

  // Unauthenticated heart-ledger rejected 401
  assert.equal((await request('GET', '/gamification/me/heart-ledger')).status, 401)

  // Set activation timestamp on 2026-11-19 (partial activation day) so first complete eligible day is 2026-11-20
  const db = await openVerifiedTestDatabase()
  try {
    await db.query('UPDATE "HeartAccount" SET "activatedAt" = $1 WHERE "userId" = $2', [
      new Date('2026-11-19T14:00:00+07:00'),
      user.userId
    ])
  } finally {
    await db.end()
  }

  // Create an unscheduled task (no dueAt, no schedule) -> must NOT cause failure on empty days
  await request('POST', '/quests', user.token, { title: 'Task không có hạn' })

  // Partially elapsed activation day (2026-11-19) -> skipped, never penalized
  const preAct = await evaluateBusinessDayForUser(user.userId, '2026-11-19', { now: new Date('2026-11-28T10:00:00+07:00') })
  assert.equal(preAct.skipped, true)
  assert.equal(preAct.reason, 'BEFORE_ACTIVATION')

  // Day 2026-11-20 has only unscheduled task -> EMPTY_DAY, no deduction
  const emptyDay = await evaluateBusinessDayForUser(user.userId, '2026-11-20', { now: new Date('2026-11-28T10:00:00+07:00') })
  assert.equal(emptyDay.evaluation.outcome, 'EMPTY_DAY')
  assert.equal(emptyDay.evaluation.heartDelta, 0)
  assert.equal(emptyDay.evaluation.heartBalanceAfter, 3)

  // Create a daily required Habit starting 2026-11-21
  const qH = await request('POST', '/quests', user.token, { title: 'Habit bắt buộc Heart' })
  assert.equal(qH.status, 201)
  const db2 = await openVerifiedTestDatabase()
  try {
    await db2.query('UPDATE "Quest" SET "createdAt" = $1 WHERE id = $2', [
      new Date('2026-11-21T00:00:00+07:00'),
      qH.data.id
    ])
  } finally {
    await db2.end()
  }
  const sH = await request('POST', `/quests/${qH.data.id}/schedules`, user.token, {
    scheduleType: 'RECURRING',
    timezone: 'Asia/Ho_Chi_Minh',
    startAt: '2026-11-21T00:00:00+07:00',
    recurrenceRule: { frequency: 'DAILY', interval: 1 }
  })
  assert.equal(sH.status, 201)

  const evalClock = new Date('2026-11-28T10:00:00+07:00')

  // Failed Day 1 (Nov 21) -> no deduction, consecutiveFailedAfter = 1
  const d1 = await evaluateBusinessDayForUser(user.userId, '2026-11-21', { now: evalClock })
  assert.equal(d1.evaluation.outcome, 'FAILED')
  assert.equal(d1.evaluation.heartDelta, 0)
  assert.equal(d1.evaluation.heartBalanceAfter, 3)
  assert.equal(d1.evaluation.consecutiveFailedAfter, 1)

  // Failed Day 2 (Nov 22) under concurrent race -> strictly 1 deduction, balance = 2, consecutive = 0
  const [d2a, d2b] = await Promise.all([
    evaluateBusinessDayForUser(user.userId, '2026-11-22', { now: evalClock }),
    evaluateBusinessDayForUser(user.userId, '2026-11-22', { now: evalClock })
  ])
  const freshD2 = d2a.alreadyEvaluated ? d2b : d2a
  assert.equal(freshD2.evaluation.outcome, 'FAILED')
  assert.equal(freshD2.evaluation.heartDelta, -1)
  assert.equal(freshD2.evaluation.heartBalanceAfter, 2)
  assert.equal(freshD2.evaluation.consecutiveFailedAfter, 0)

  // Verify exactly 1 Heart notification was delivered (Vietnamese message)
  const notifs = await request('GET', '/notifications', user.token)
  assert.equal(notifs.status, 200)
  const notifList = Array.isArray(notifs.data) ? notifs.data : (notifs.data?.items ?? notifs.data?.notifications ?? [])
  const heartNotifs = notifList.filter((n) => n.type === 'gamification.heart_lost')
  assert.equal(heartNotifs.length, 1)
  assert.ok(heartNotifs[0].body.includes('hai ngày liên tiếp'))

  // Reconcile missed days Nov 23..Nov 27 (5 more failed days: pair Nov23+24 -> 1, pair Nov25+26 -> 0, Nov27 -> 0 consecutive 1)
  const rec = await reconcileUserHearts(user.userId, { now: evalClock })
  assert.equal(rec.evaluatedCount, 5)

  // Verify heart balance floored at 0 (never negative) and ledger has strictly 3 deductions (3->2->1->0)
  const ledgerRes = await request('GET', '/gamification/me/heart-ledger', user.token)
  assert.equal(ledgerRes.status, 200)
  assert.equal(ledgerRes.data.summary.balance, 0)
  assert.equal(ledgerRes.data.ledgers.length, 3)

  // Stranger's ledger is completely isolated (0 ledgers, balance 3)
  const strangerLedger = await request('GET', '/gamification/me/heart-ledger', stranger.token)
  assert.equal(strangerLedger.data.summary.balance, 3)
  assert.equal(strangerLedger.data.ledgers.length, 0)

  // Zero Hearts must NOT block creating new Tasks!
  const newTaskAtZero = await request('POST', '/quests', user.token, { title: 'Task vẫn tạo được khi 0 tim' })
  assert.equal(newTaskAtZero.status, 201)

  // Today (Nov 28) cannot be evaluated before day closes
  const openToday = await evaluateBusinessDayForUser(user.userId, '2026-11-28', { now: evalClock })
  assert.equal(openToday.skipped, true)
  assert.equal(openToday.reason, 'DAY_NOT_CLOSED')
})
