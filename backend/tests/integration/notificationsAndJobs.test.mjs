import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { getBusinessDayBoundaries } from '../../src/common/utils/businessDay.js'
import { runWithGuard } from '../../src/jobs/index.js'

import { assertLiveIsolation, testApiBase } from '../support/liveIsolation.mjs'

const BASE_URL = testApiBase()
before(assertLiveIsolation)
const SUFFIX = `${Date.now()}`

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

const waitForNotifications = async (token, predicate, timeoutMs = 3000) => {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const res = await api('GET', '/notifications?limit=50', { token })
    if (res.status === 200 && predicate(res.json)) {
      return res.json
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  const finalRes = await api('GET', '/notifications?limit=50', { token })
  return finalRes.json
}

test('1. Business-day timezone boundaries (Asia/Ho_Chi_Minh vs UTC)', () => {
  // 2026-11-27 00:05:00 +07:00 == 2026-11-26 17:05:00 UTC
  const afterVnMidnight = new Date('2026-11-26T17:05:00.000Z')
  const b1 = getBusinessDayBoundaries(afterVnMidnight, 'Asia/Ho_Chi_Minh')
  assert.equal(b1.todayDateKey, '2026-11-27')
  assert.equal(b1.yesterdayDateKey, '2026-11-26')
  assert.equal(b1.todayDateOnly.toISOString(), '2026-11-27T00:00:00.000Z')
  assert.equal(b1.yesterdayDateOnly.toISOString(), '2026-11-26T00:00:00.000Z')
  assert.equal(b1.todayStartUtc.toISOString(), '2026-11-26T17:00:00.000Z')
  assert.equal(b1.yesterdayStartUtc.toISOString(), '2026-11-25T17:00:00.000Z')

  // 2026-11-26 23:55:00 +07:00 == 2026-11-26 16:55:00 UTC
  const beforeVnMidnight = new Date('2026-11-26T16:55:00.000Z')
  const b2 = getBusinessDayBoundaries(beforeVnMidnight, 'Asia/Ho_Chi_Minh')
  assert.equal(b2.todayDateKey, '2026-11-26')
  assert.equal(b2.yesterdayDateKey, '2026-11-25')
  assert.equal(b2.todayStartUtc.toISOString(), '2026-11-25T17:00:00.000Z')
})

test('2. Cron job in-flight overlap guard & error recovery', async () => {
  let releaseFirst
  const firstRun = runWithGuard('testOverlap', () => new Promise((resolve) => {
    releaseFirst = () => resolve({ ok: true })
  }))
  const secondRun = await runWithGuard('testOverlap', async () => ({ ok: true }))
  assert.equal(secondRun.skipped, true)
  assert.equal(secondRun.reason, 'IN_FLIGHT')
  releaseFirst()
  const firstResult = await firstRun
  assert.equal(firstResult.ok, true)

  const failedRun = await runWithGuard('testError', async () => {
    throw new Error('simulated transient db error')
  })
  assert.equal(failedRun.failed, true)
  const recoveredRun = await runWithGuard('testError', async () => ({ recovered: true }))
  assert.equal(recoveredRun.recovered, true)
})

test('3. EventBus -> Notifications E2E, Ownership, Preferences & Devices API', async () => {
  const regA = await api('POST', '/auth/register', {
    body: { email: `int01b1.a.${SUFFIX}@example.com`, username: `b1a_${SUFFIX.slice(-6)}`, password: 'Password123!' }
  })
  assert.equal(regA.status, 201)
  const regB = await api('POST', '/auth/register', {
    body: { email: `int01b1.b.${SUFFIX}@example.com`, username: `b1b_${SUFFIX.slice(-6)}`, password: 'Password123!' }
  })
  assert.equal(regB.status, 201)

  const loginA = await api('POST', '/auth/login', {
    body: { email: `int01b1.a.${SUFFIX}@example.com`, password: 'Password123!' }
  })
  const loginB = await api('POST', '/auth/login', {
    body: { email: `int01b1.b.${SUFFIX}@example.com`, password: 'Password123!' }
  })
  const tA = loginA.json.data.accessToken
  const tB = loginB.json.data.accessToken
  const idB = regB.json.data.id

  // Device registration & deletion preserved
  const devRes = await api('POST', '/devices', {
    token: tA,
    body: { platform: 'WEB', deviceName: 'INT-01B.1 Device', pushToken: `tok_${SUFFIX}` }
  })
  assert.equal(devRes.status, 201)
  const delDev = await api('DELETE', `/devices/${devRes.json.data.id}`, { token: tA })
  assert.equal(delDev.status, 200)

  // Friend request -> User B gets friend.request
  const frRes = await api('POST', '/friend-requests', { token: tA, body: { receiverId: idB } })
  assert.equal(frRes.status, 201)
  const bNotifs1 = await waitForNotifications(tB, (j) => j.data.some((n) => n.type === 'friend.request'))
  const frNotif = bNotifs1.data.find((n) => n.type === 'friend.request')
  assert.ok(frNotif)
  assert.equal(frNotif.readAt, null)

  // Ownership: User A cannot mark User B's notification read
  const crossRead = await api('POST', `/notifications/${frNotif.id}/read`, { token: tA })
  assert.equal(crossRead.status, 404)

  // Accept friend request -> User A gets friend.accepted
  const accRes = await api('POST', `/friend-requests/${frRes.json.data.id}/accept`, { token: tB })
  assert.equal(accRes.status, 200)
  const aNotifs1 = await waitForNotifications(tA, (j) => j.data.some((n) => n.type === 'friend.accepted'))
  assert.ok(aNotifs1.data.some((n) => n.type === 'friend.accepted'))

  // Poke -> User B gets social.poke
  const pokeRes = await api('POST', '/pokes', { token: tA, body: { receiverId: idB } })
  assert.equal(pokeRes.status, 201)
  const bNotifs2 = await waitForNotifications(tB, (j) => j.data.some((n) => n.type === 'social.poke'))
  assert.ok(bNotifs2.data.some((n) => n.type === 'social.poke'))

  // Social Post + Reaction + Comment -> User A gets social.reaction & social.comment (self reaction ignored)
  const postRes = await api('POST', '/posts', {
    token: tA,
    body: { caption: 'INT-01B.1 notification test post', visibility: 'FRIENDS' }
  })
  assert.equal(postRes.status, 201)
  const postId = postRes.json.data.id

  await api('POST', `/posts/${postId}/reactions`, { token: tA, body: { reactionType: 'LIKE' } })
  await api('POST', `/posts/${postId}/reactions`, { token: tB, body: { reactionType: 'FIRE' } })
  await api('POST', `/posts/${postId}/comments`, { token: tB, body: { content: 'Nice streak!' } })

  const aNotifs2 = await waitForNotifications(
    tA,
    (j) => j.data.some((n) => n.type === 'social.reaction') && j.data.some((n) => n.type === 'social.comment')
  )
  assert.equal(aNotifs2.data.filter((n) => n.type === 'social.reaction').length, 1)
  assert.equal(aNotifs2.data.filter((n) => n.type === 'social.comment').length, 1)

  // Challenge invite -> User B gets challenge.invite
  const chalRes = await api('POST', '/challenges', {
    token: tA,
    body: {
      name: 'INT-01B.1 Challenge',
      conditionType: 'QUEST_COUNT',
      conditionConfig: { target: 5 },
      startAt: new Date(Date.now() - 3600_000).toISOString(),
      endAt: new Date(Date.now() + 86400_000).toISOString(),
      rewardConfig: { xp: 50, coin: 20 }
    }
  })
  assert.equal(chalRes.status, 201)
  const invRes = await api('POST', `/challenges/${chalRes.json.data.id}/members/${idB}/invite`, {
    token: tA
  })
  assert.equal(invRes.status, 200)
  const bNotifs3 = await waitForNotifications(tB, (j) => j.data.some((n) => n.type === 'challenge.invite'))
  assert.ok(bNotifs3.data.some((n) => n.type === 'challenge.invite'))

  // Read single & read-all
  const markOne = await api('POST', `/notifications/${frNotif.id}/read`, { token: tB })
  assert.equal(markOne.status, 200)
  assert.ok(markOne.json.data.readAt)

  const readAll = await api('POST', '/notifications/read-all', { token: tB })
  assert.equal(readAll.status, 200)
  const afterReadAll = await api('GET', '/notifications', { token: tB })
  assert.equal(afterReadAll.json.unreadCount, 0)

  // Preference disabled suppresses new notifications
  const disablePref = await api('PATCH', '/notifications/settings', {
    token: tB,
    body: { notificationEnabled: false }
  })
  assert.equal(disablePref.status, 200)
  assert.equal(disablePref.json.data.notificationEnabled, false)

  const beforeCount = afterReadAll.json.pagination.total
  await api('POST', '/duos', { token: tA, body: { partnerId: idB } })
  await new Promise((r) => setTimeout(r, 300))
  const afterDisabled = await api('GET', '/notifications', { token: tB })
  assert.equal(afterDisabled.json.pagination.total, beforeCount)

  // Re-enable preference
  await api('PATCH', '/notifications/settings', { token: tB, body: { notificationEnabled: true } })
})
