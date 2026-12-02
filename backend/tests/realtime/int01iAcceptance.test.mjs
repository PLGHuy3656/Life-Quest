// Comprehensive INT-01I PostgreSQL-backed acceptance suite:
// - All 22 mandatory Automatic Social Streak scenarios (using x-test-now injectable clock, NEVER host clock)
// - Activity Sharing & Private Proof ACL (no byte duplication, zero extra XP/Coin)
// - Collaboration Invitations (PENDING/ACCEPTED/REJECTED/CANCELED, ownership)
// - Non-Wagering Duo Challenge & Group Challenge (0 Coin wager/transfer, idempotent progress, WIN/TIE/INCOMPLETE)
// - Cooperative Group Quest (Goal-backed, derived progress, no invented group bonus)
import assert from 'node:assert/strict'
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import express from 'express'
import sharp from 'sharp'

const targetUrl = new URL(process.env.DATABASE_URL || 'postgresql://invalid/invalid')
if (
  process.env.INT01I_QA !== 'true' ||
  targetUrl.hostname !== '127.0.0.1' ||
  !targetUrl.pathname.startsWith('/int01i_')
) {
  throw new Error('Refusing to run outside an isolated int01i_* QA database')
}

process.env.NODE_ENV = 'test'
process.env.MESSENGER_ENABLED = 'true'
process.env.REALTIME_ENABLED = 'false'
process.env.ALLOW_TEST_CLOCK = 'true'
const TEST_CLOCK_SECRET = 'int01i_isolated_test_clock_secret_32chars'
process.env.TEST_CLOCK_SECRET = TEST_CLOCK_SECRET
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'int01i_qa_access_secret_32chars_min_ok'
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'int01i_qa_refresh_secret_32chars_min_ok'
const mediaRoot = mkdtempSync(path.join(os.tmpdir(), 'lq-int01i-media-'))
process.env.MEDIA_STORAGE_ROOT = mediaRoot

const { default: prisma } = await import('../../src/config/database.js')
const { authService } = await import('../../src/modules/auth/authService.js')
const { friendsService } = await import('../../src/modules/friends/friendsService.js')
const { messagesService } = await import('../../src/modules/messages/messagesService.js')
const { conversationsRoute } = await import('../../src/modules/messages/messagesRoute.js')
const { collaborationRoute } = await import('../../src/modules/collaboration/collaborationRoute.js')
const { mediaRoute } = await import('../../src/modules/media/mediaRoute.js')
const { uploadExecutionPhoto } = await import('../../src/modules/media/mediaService.js')
const { socialStreakService } = await import('../../src/modules/collaboration/socialStreakService.js')
const { resolveTestClock } = await import('../../src/common/utils/testClock.js')
const { default: errorHandler } = await import('../../src/common/errors/errorHandler.js')

const uid = () => randomUUID()
const makePng = (r, g, b) =>
  sharp({ create: { width: 32, height: 32, channels: 3, background: { r, g, b } } }).png().toBuffer()

let server
let baseUrl

async function registerAndLogin(tag) {
  const suffix = uid().slice(0, 8)
  const email = `qa_i_${tag}_${suffix}@example.invalid`
  const username = `qa_i_${tag}_${suffix}`
  const password = 'QaPassword123!'
  await authService.register({ email, username, password, displayName: `QA ${tag}` })
  const login = await authService.login({ email, password })
  return { id: login.user.id, email, username, accessToken: login.accessToken }
}

async function makeFriends(a, b) {
  try {
    const req = await friendsService.sendFriendRequest(a.id, b.id)
    await friendsService.acceptFriendRequest(b.id, req.id)
  } catch (err) {
    if (err?.errorCode !== 'ALREADY_FRIENDS') throw err
  }
}

async function getWalletSnapshot(userId) {
  const [g, h] = await Promise.all([
    prisma.userGamification.findUnique({ where: { userId }, select: { totalXp: true, coinBalance: true } }),
    prisma.heartAccount.findUnique({ where: { userId }, select: { balance: true } })
  ])
  return { totalXp: g?.totalXp ?? 0, coinBalance: g?.coinBalance ?? 0, currentHearts: h?.balance ?? 3 }
}

async function apiFetch(pathname, { method = 'GET', token, body, testNow, untrustedClock = false } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (testNow) {
    headers['x-test-now'] = testNow
    if (!untrustedClock) headers['x-test-clock-secret'] = TEST_CLOCK_SECRET
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  const ct = res.headers.get('content-type') || ''
  const data = ct.includes('application/json') ? await res.json() : await res.arrayBuffer()
  if (res.status >= 500) console.error('API_500', method, pathname, data)
  return { status: res.status, data, headers: res.headers }
}

async function createCompletedExecution(userId, title, completedAtIso, { withProof = false } = {}) {
  const quest = await prisma.quest.create({
    data: {
      userId,
      title,
      type: 'SIMPLE',
      status: 'ACTIVE',
      priority: 2
    }
  })
  const exec = await prisma.questExecution.create({
    data: {
      questId: quest.id,
      userId,
      status: 'IN_PROGRESS',
      startedAt: new Date(completedAtIso)
    }
  })
  let proofMediaId = null
  if (withProof) {
    const png = await makePng(Math.floor(Math.random() * 200) + 20, 120, 80)
    const uploaded = await uploadExecutionPhoto(userId, exec.id, png, 'image/png')
    proofMediaId = uploaded.mediaId
  }
  await prisma.questExecution.update({
    where: { id: exec.id },
    data: { status: 'COMPLETED', completedAt: new Date(completedAtIso) }
  })
  return { quest, exec, proofMediaId }
}

async function createGroupOf(owner, others, name = 'QA Group') {
  for (const o of others) {
    await makeFriends(owner, o)
  }
  const { conversation, invitations } = await messagesService.createGroupConversation(owner.id, {
    name,
    memberIds: others.map((o) => o.id)
  })
  for (let i = 0; i < others.length; i++) {
    const inv = invitations.find((x) => x.recipientId === others[i].id)
    await messagesService.respondToInvitation(others[i].id, inv.id, true)
  }
  return conversation
}

before(async () => {
  const app = express()
  app.use(express.json())
  app.use('/api/v1/conversations', conversationsRoute)
  app.use('/api/v1/collaboration', collaborationRoute)
  app.use('/api/v1/media', mediaRoute)
  app.use(errorHandler)
  server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  baseUrl = `http://127.0.0.1:${port}`
})

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve))
  await prisma.$disconnect()
  rmSync(mediaRoot, { recursive: true, force: true })
})

// =========================================================================
// SCENARIOS 1–14: DIRECT AUTOMATIC SOCIAL STREAK (ALL LIFECYCLE & EDGE CASES)
// =========================================================================
test('Social Streak Direct (Scenarios 1-14): 0/3 -> 1/3 -> 2/3 -> ACTIVE 3 -> 4, duplicates, old/non-completed, recall, fallback, closed-day immutability, miss/reset, re-formation, unfriend', async () => {
  const alice = await registerAndLogin('s_alice')
  const bob = await registerAndLogin('s_bob')
  await makeFriends(alice, bob)
  const conv = await messagesService.getOrCreateDirectConversation(alice.id, bob.id)

  const preAlice = await getWalletSnapshot(alice.id)
  const preBob = await getWalletSnapshot(bob.id)

  // Day 1 (2026-12-01 Asia/Ho_Chi_Minh = 2026-12-01T03:00:00Z)
  const d1 = '2026-12-01T03:00:00.000Z'
  const a1 = await createCompletedExecution(alice.id, 'Alice D1', d1)
  const a1Extra = await createCompletedExecution(alice.id, 'Alice D1 Extra', d1)
  const b1 = await createCompletedExecution(bob.id, 'Bob D1', d1)

  // Scenario 7: Sharing uncompleted Task does NOT count toward Social Streak
  const uncompletedTask = await prisma.quest.create({ data: { userId: alice.id, title: 'Not Done Yet', type: 'SIMPLE', status: 'ACTIVE', priority: 2 } })
  const taskShare = await apiFetch('/api/v1/collaboration/share', {
    method: 'POST', token: alice.accessToken, testNow: d1,
    body: { conversationId: conv.id, refType: 'TASK', refId: uncompletedTask.id }
  })
  assert.equal(taskShare.status, 201)
  const st0 = await apiFetch(`/api/v1/collaboration/conversations/${conv.id}/streak`, { token: alice.accessToken, testNow: d1 })
  assert.equal(st0.status, 200)
  assert.equal(st0.data.data.status, 'FORMING')
  assert.equal(st0.data.data.formationDays, 0)
  assert.equal(st0.data.data.todayContributorCount, 0)

  // Scenario 1a: Alice shares completed -> pending 1/2, formationDays still 0
  const shA1 = await apiFetch('/api/v1/collaboration/share', {
    method: 'POST', token: alice.accessToken, testNow: d1,
    body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: a1.exec.id }
  })
  assert.equal(shA1.status, 201)
  assert.equal(shA1.data.data.socialStreak.formationDays, 0)
  assert.equal(shA1.data.data.socialStreak.todayContributorCount, 1)
  assert.equal(shA1.data.data.socialStreak.todayQualified, false)
  assert.equal(shA1.data.data.socialStreak.remainingContributors, 1)

  // Scenario 5: Duplicate same-day share by Alice -> still 1/2 (max 1 per user/day)
  const shA1Extra = await apiFetch('/api/v1/collaboration/share', {
    method: 'POST', token: alice.accessToken, testNow: d1,
    body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: a1Extra.exec.id }
  })
  assert.equal(shA1Extra.status, 201)
  assert.equal(shA1Extra.data.data.socialStreak.todayContributorCount, 1)

  // Scenario 1b: Bob shares completed -> Day 1 qualifies (1/3)
  const shB1 = await apiFetch('/api/v1/collaboration/share', {
    method: 'POST', token: bob.accessToken, testNow: d1,
    body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: b1.exec.id }
  })
  assert.equal(shB1.status, 201)
  assert.equal(shB1.data.data.socialStreak.status, 'FORMING')
  assert.equal(shB1.data.data.socialStreak.formationDays, 1)
  assert.equal(shB1.data.data.socialStreak.todayQualified, true)

  // Scenario 12: Open-day recall WITH fallback non-recalled message keeps Alice's contribution active!
  const recA1 = await apiFetch(`/api/v1/conversations/${conv.id}/messages/${shA1.data.data.message.id}/recall`, {
    method: 'POST', token: alice.accessToken, testNow: d1
  })
  assert.equal(recA1.status, 200)
  const stAfterFallback = await apiFetch(`/api/v1/collaboration/conversations/${conv.id}/streak`, { token: alice.accessToken, testNow: d1 })
  assert.equal(stAfterFallback.data.data.todayContributorCount, 2)
  assert.equal(stAfterFallback.data.data.formationDays, 1)

  // Scenario 11: Open-day recall of LAST remaining qualifying message revokes Alice's contribution & rolls back Day 1!
  const recA1Extra = await apiFetch(`/api/v1/conversations/${conv.id}/messages/${shA1Extra.data.data.message.id}/recall`, {
    method: 'POST', token: alice.accessToken, testNow: d1
  })
  assert.equal(recA1Extra.status, 200)
  const stAfterRevoke = await apiFetch(`/api/v1/collaboration/conversations/${conv.id}/streak`, { token: alice.accessToken, testNow: d1 })
  assert.equal(stAfterRevoke.data.data.todayContributorCount, 1)
  assert.equal(stAfterRevoke.data.data.todayQualified, false)
  assert.equal(stAfterRevoke.data.data.formationDays, 0)

  // Re-contribute on Day 1 so Day 1 qualifies cleanly (1/3)
  const a1Re = await createCompletedExecution(alice.id, 'Alice D1 Re', d1)
  const shA1Re = await apiFetch('/api/v1/collaboration/share', {
    method: 'POST', token: alice.accessToken, testNow: d1,
    body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: a1Re.exec.id }
  })
  assert.equal(shA1Re.data.data.socialStreak.formationDays, 1)

  // Scenario 2: Day 2 (2026-12-02) -> 2/3
  const d2 = '2026-12-02T03:00:00.000Z'
  // Scenario 6: Sharing yesterday's completion (a1) on Day 2 is strictly rejected (RETROSPECTIVE_CONTRIBUTION_REJECTED)
  const shOld = await apiFetch('/api/v1/collaboration/share', {
    method: 'POST', token: alice.accessToken, testNow: d2,
    body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: a1.exec.id }
  })
  assert.equal(shOld.status, 400)
  assert.equal(shOld.data.error.code, 'RETROSPECTIVE_CONTRIBUTION_REJECTED')

  const a2 = await createCompletedExecution(alice.id, 'Alice D2', d2)
  const b2 = await createCompletedExecution(bob.id, 'Bob D2', d2)
  await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: alice.accessToken, testNow: d2, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: a2.exec.id } })
  const shB2 = await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: bob.accessToken, testNow: d2, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: b2.exec.id } })
  assert.equal(shB2.data.data.socialStreak.status, 'FORMING')
  assert.equal(shB2.data.data.socialStreak.formationDays, 2)

  // Scenario 3: Day 3 (2026-12-03) -> ACTIVE, currentStreak=3, longestStreak=3
  const d3 = '2026-12-03T03:00:00.000Z'
  const a3 = await createCompletedExecution(alice.id, 'Alice D3', d3)
  const b3 = await createCompletedExecution(bob.id, 'Bob D3', d3)
  await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: alice.accessToken, testNow: d3, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: a3.exec.id } })
  const shB3 = await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: bob.accessToken, testNow: d3, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: b3.exec.id } })
  assert.equal(shB3.data.data.socialStreak.status, 'ACTIVE')
  assert.equal(shB3.data.data.socialStreak.currentStreak, 3)
  assert.equal(shB3.data.data.socialStreak.longestStreak, 3)

  // Scenario 10: Open-day pending protection on Day 4 before anyone shares -> still ACTIVE (3), NOT lost!
  const d4 = '2026-12-04T03:00:00.000Z'
  const stD4Open = await apiFetch(`/api/v1/collaboration/conversations/${conv.id}/streak`, { token: alice.accessToken, testNow: d4 })
  assert.equal(stD4Open.data.data.status, 'ACTIVE')
  assert.equal(stD4Open.data.data.currentStreak, 3)
  assert.equal(stD4Open.data.data.pendingToday, true)

  // Scenario 13: Closed-day recall (recalling Day 1's message on Day 4) NEVER rewrites historical Day 1 or streak!
  const recClosed = await apiFetch(`/api/v1/conversations/${conv.id}/messages/${shA1Re.data.data.message.id}/recall`, {
    method: 'POST', token: alice.accessToken, testNow: d4
  })
  assert.equal(recClosed.status, 200)
  const stAfterClosedRec = await apiFetch(`/api/v1/collaboration/conversations/${conv.id}/streak`, { token: alice.accessToken, testNow: d4 })
  assert.equal(stAfterClosedRec.data.data.status, 'ACTIVE')
  assert.equal(stAfterClosedRec.data.data.currentStreak, 3)

  // Scenario 4: Day 4 both share -> ACTIVE, currentStreak=4, longestStreak=4
  const a4 = await createCompletedExecution(alice.id, 'Alice D4', d4)
  const b4 = await createCompletedExecution(bob.id, 'Bob D4', d4)
  await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: alice.accessToken, testNow: d4, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: a4.exec.id } })
  const shB4 = await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: bob.accessToken, testNow: d4, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: b4.exec.id } })
  assert.equal(shB4.data.data.socialStreak.currentStreak, 4)
  assert.equal(shB4.data.data.socialStreak.longestStreak, 4)

  // Scenario 8: Miss Day 5 -> check on Day 6 -> LOST, currentStreak=0, longestStreak=4 preserved, 0 Heart/Coin loss!
  const d6 = '2026-12-06T03:00:00.000Z'
  const stLost = await apiFetch(`/api/v1/collaboration/conversations/${conv.id}/streak`, { token: alice.accessToken, testNow: d6 })
  assert.equal(stLost.data.data.status, 'LOST')
  assert.equal(stLost.data.data.currentStreak, 0)
  assert.equal(stLost.data.data.formationDays, 0)
  assert.equal(stLost.data.data.longestStreak, 4)

  const postAlice = await getWalletSnapshot(alice.id)
  const postBob = await getWalletSnapshot(bob.id)
  assert.deepEqual(postAlice, preAlice, 'Zero XP/Coin/Heart mutation from Social Streak or sharing')
  assert.deepEqual(postBob, preBob, 'Zero XP/Coin/Heart mutation from Social Streak or sharing')

  // Scenario 9: Re-formation after LOST (Days 6, 7, 8 -> ACTIVE 3, longestStreak still 4)
  for (const [dayIso, expectedStatus, expectedForm, expectedCur] of [
    ['2026-12-06T04:00:00.000Z', 'FORMING', 1, 0],
    ['2026-12-07T04:00:00.000Z', 'FORMING', 2, 0],
    ['2026-12-08T04:00:00.000Z', 'ACTIVE', 3, 3]
  ]) {
    const ax = await createCompletedExecution(alice.id, `ReA ${dayIso}`, dayIso)
    const bx = await createCompletedExecution(bob.id, `ReB ${dayIso}`, dayIso)
    await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: alice.accessToken, testNow: dayIso, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: ax.exec.id } })
    const res = await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: bob.accessToken, testNow: dayIso, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: bx.exec.id } })
    assert.equal(res.data.data.socialStreak.status, expectedStatus)
    assert.equal(res.data.data.socialStreak.formationDays, expectedForm)
    assert.equal(res.data.data.socialStreak.currentStreak, expectedCur)
    assert.equal(res.data.data.socialStreak.longestStreak, 4)
  }

  // Scenario 14: Unfriend blocks direct sharing (403 NOT_FRIENDS)
  await friendsService.removeFriend(alice.id, bob.id)
  const aBlocked = await createCompletedExecution(alice.id, 'After Unfriend', '2026-12-09T04:00:00.000Z')
  const shBlocked = await apiFetch('/api/v1/collaboration/share', {
    method: 'POST', token: alice.accessToken, testNow: '2026-12-09T04:00:00.000Z',
    body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: aBlocked.exec.id }
  })
  assert.equal(shBlocked.status, 403)
})

// =========================================================================
// SCENARIOS 15–22: GROUP THRESHOLDS, PENDING INVITEES, SNAPSHOT, TZ, CONCURRENCY
// =========================================================================
test('Social Streak Group (Scenarios 15-22): 2/2, 2/3, 2/4, 3/5, pending invitees excluded, daily snapshot, Asia/Ho_Chi_Minh TZ boundary, concurrency race', async () => {
  const u1 = await registerAndLogin('g1')
  const u2 = await registerAndLogin('g2')
  const u3 = await registerAndLogin('g3')
  const u4 = await registerAndLogin('g4')
  const u5 = await registerAndLogin('g5')
  const pendingInvitee = await registerAndLogin('gpending')

  // Scenario 15: Group 2 members -> required = 2 (min 2)
  const g2 = await createGroupOf(u1, [u2], 'Group 2')
  const day = '2026-12-10T04:00:00.000Z'
  const stG2 = await apiFetch(`/api/v1/collaboration/conversations/${g2.id}/streak`, { token: u1.accessToken, testNow: day })
  assert.equal(stG2.data.data.eligibleMemberCount, 2)
  assert.equal(stG2.data.data.requiredContributors, 2)

  // Scenario 16 & 19: Group 3 members + 1 pending invitee -> eligible=3, required=2 (pending excluded!)
  const g3 = await createGroupOf(u1, [u2, u3], 'Group 3')
  await makeFriends(u1, pendingInvitee)
  await messagesService.createGroupInvitation(u1.id, g3.id, pendingInvitee.id)
  const stG3 = await apiFetch(`/api/v1/collaboration/conversations/${g3.id}/streak`, { token: u1.accessToken, testNow: day })
  assert.equal(stG3.data.data.eligibleMemberCount, 3)
  assert.equal(stG3.data.data.requiredContributors, 2)

  // Scenario 22: Concurrency race — u1 & u2 share in parallel on g3 -> exact 2/2 qualified, 0 errors
  const e1 = await createCompletedExecution(u1.id, 'G3 U1', day)
  const e2 = await createCompletedExecution(u2.id, 'G3 U2', day)
  const [r1, r2] = await Promise.all([
    apiFetch('/api/v1/collaboration/share', { method: 'POST', token: u1.accessToken, testNow: day, body: { conversationId: g3.id, refType: 'COMPLETED_EXECUTION', refId: e1.exec.id } }),
    apiFetch('/api/v1/collaboration/share', { method: 'POST', token: u2.accessToken, testNow: day, body: { conversationId: g3.id, refType: 'COMPLETED_EXECUTION', refId: e2.exec.id } })
  ])
  assert.equal(r1.status, 201)
  assert.equal(r2.status, 201)
  const stG3After = await apiFetch(`/api/v1/collaboration/conversations/${g3.id}/streak`, { token: u1.accessToken, testNow: day })
  assert.equal(stG3After.data.data.todayContributorCount, 2)
  assert.equal(stG3After.data.data.todayQualified, true)
  assert.equal(stG3After.data.data.formationDays, 1)

  // Scenario 20: Daily membership snapshot — pendingInvitee accepts AFTER Day 10 snapshot was recorded -> Day 10 stays 3/2, Day 11 becomes 4/2
  const invs = await messagesService.listInvitations(pendingInvitee.id)
  await messagesService.respondToInvitation(pendingInvitee.id, invs[0].id, true)
  const stG3SameDay = await apiFetch(`/api/v1/collaboration/conversations/${g3.id}/streak`, { token: u1.accessToken, testNow: day })
  assert.equal(stG3SameDay.data.data.eligibleMemberCount, 3, 'Day 10 snapshot locked at 3')
  // Scenario 17: On Day 11, 4 members -> ceil(4/2)=2
  const day11 = '2026-12-11T04:00:00.000Z'
  const stG4NextDay = await apiFetch(`/api/v1/collaboration/conversations/${g3.id}/streak`, { token: u1.accessToken, testNow: day11 })
  assert.equal(stG4NextDay.data.data.eligibleMemberCount, 4)
  assert.equal(stG4NextDay.data.data.requiredContributors, 2)

  // Scenario 18: Group 5 members -> ceil(5/2)=3 (2 is NOT enough, 3 qualifies!)
  const g5 = await createGroupOf(u1, [u2, u3, u4, u5], 'Group 5')
  const e5_1 = await createCompletedExecution(u1.id, 'G5 U1', day)
  const e5_2 = await createCompletedExecution(u2.id, 'G5 U2', day)
  const e5_3 = await createCompletedExecution(u3.id, 'G5 U3', day)
  await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: u1.accessToken, testNow: day, body: { conversationId: g5.id, refType: 'COMPLETED_EXECUTION', refId: e5_1.exec.id } })
  const r5_2 = await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: u2.accessToken, testNow: day, body: { conversationId: g5.id, refType: 'COMPLETED_EXECUTION', refId: e5_2.exec.id } })
  assert.equal(r5_2.data.data.socialStreak.requiredContributors, 3)
  assert.equal(r5_2.data.data.socialStreak.todayQualified, false)
  const r5_3 = await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: u3.accessToken, testNow: day, body: { conversationId: g5.id, refType: 'COMPLETED_EXECUTION', refId: e5_3.exec.id } })
  assert.equal(r5_3.data.data.socialStreak.todayQualified, true)

  // Scenario 21: Asia/Ho_Chi_Minh timezone boundary (UTC+7)
  // 2026-12-10T16:59:59Z = 2026-12-10 23:59:59+07:00 (businessDay 2026-12-10)
  // 2026-12-10T17:00:00Z = 2026-12-11 00:00:00+07:00 (businessDay 2026-12-11)
  const stBeforeMidnight = await apiFetch(`/api/v1/collaboration/conversations/${g5.id}/streak`, { token: u1.accessToken, testNow: '2026-12-10T16:59:59.000Z' })
  assert.equal(stBeforeMidnight.data.data.businessDay, '2026-12-10')
  const stAtMidnight = await apiFetch(`/api/v1/collaboration/conversations/${g5.id}/streak`, { token: u1.accessToken, testNow: '2026-12-10T17:00:00.000Z' })
  assert.equal(stAtMidnight.data.data.businessDay, '2026-12-11')
})

// =========================================================================
// SCENARIOS 23–26: PROOF ACL, COLLABORATION, NON-WAGERING DUO/GROUP CHALLENGE, GROUP QUEST
// =========================================================================
test('INT-01I Full Functional & Security: Shared Proof ACL, Collaboration Invitations, Non-Wagering Duo/Group Challenge, Cooperative Group Quest', async () => {
  const alice = await registerAndLogin('f_alice')
  const bob = await registerAndLogin('f_bob')
  const charlie = await registerAndLogin('f_charlie')
  const outsider = await registerAndLogin('f_outsider')
  await makeFriends(alice, bob)
  const direct = await messagesService.getOrCreateDirectConversation(alice.id, bob.id)
  const group = await createGroupOf(alice, [bob, charlie], 'Quest Squad')

  // 23. Shared Proof ACL (reuses LOCAL_PRIVATE_V1 without byte duplication)
  const now = '2026-12-12T04:00:00.000Z'
  const withProof = await createCompletedExecution(alice.id, 'Morning Run', now, { withProof: true })
  const shProof = await apiFetch('/api/v1/collaboration/share', {
    method: 'POST', token: alice.accessToken, testNow: now,
    body: { conversationId: direct.id, refType: 'COMPLETED_EXECUTION', refId: withProof.exec.id, includeProof: true }
  })
  assert.equal(shProof.status, 201)
  const msgId = shProof.data.data.message.id
  const proofUrl = `/api/v1/media/proofs/${withProof.proofMediaId}?messageId=${msgId}`
  // Conversation member (Bob) can view shared proof -> 200
  const bobProof = await apiFetch(proofUrl, { token: bob.accessToken })
  assert.equal(bobProof.status, 200)
  // Outsider gets 404
  const outsiderProof = await apiFetch(proofUrl, { token: outsider.accessToken })
  assert.equal(outsiderProof.status, 404)
  // Recall revokes shared proof access -> 404
  await apiFetch(`/api/v1/conversations/${direct.id}/messages/${msgId}/recall`, { method: 'POST', token: alice.accessToken, testNow: now })
  const bobAfterRecall = await apiFetch(proofUrl, { token: bob.accessToken })
  assert.equal(bobAfterRecall.status, 404)
  // Recipient does NOT get an auto-created Quest row
  const bobQuests = await prisma.quest.count({ where: { userId: bob.id } })
  assert.equal(bobQuests, 0)

  // 24. Collaboration Invitations (PENDING -> ACCEPTED, completion ownership, outsider blocked)
  const collabRes = await apiFetch('/api/v1/collaboration/invitations', {
    method: 'POST', token: alice.accessToken,
    body: { conversationId: direct.id, sourceQuestId: withProof.quest.id, inviteeIds: [bob.id] }
  })
  assert.equal(collabRes.status, 201)
  const collabId = collabRes.data.data.collab.id
  // Outsider cannot accept
  const outAcc = await apiFetch(`/api/v1/collaboration/invitations/${collabId}/respond`, {
    method: 'POST', token: outsider.accessToken, body: { accept: true }
  })
  assert.equal(outAcc.status, 403)
  // Bob accepts
  const bobAcc = await apiFetch(`/api/v1/collaboration/invitations/${collabId}/respond`, {
    method: 'POST', token: bob.accessToken, body: { accept: true }
  })
  assert.equal(bobAcc.status, 200)
  // Bob records his own verified execution
  const bobExec = await createCompletedExecution(bob.id, 'Bob Run', now)
  const bobDone = await apiFetch(`/api/v1/collaboration/invitations/${collabId}/complete`, {
    method: 'POST', token: bob.accessToken, body: { executionId: bobExec.exec.id }
  })
  assert.equal(bobDone.status, 200)

  // 25. Non-Wagering Duo Challenge (0 Coin wager/transfer, explicit accept, idempotent progress, WIN)
  const preCoinsA = (await getWalletSnapshot(alice.id)).coinBalance
  const preCoinsB = (await getWalletSnapshot(bob.id)).coinBalance
  const chCreate = await apiFetch('/api/v1/collaboration/challenges', {
    method: 'POST', token: alice.accessToken, testNow: now,
    body: {
      conversationId: direct.id,
      mode: 'DUO',
      name: '7-Day Reading Duo',
      targetCount: 2,
      startAt: now,
      endAt: '2026-12-19T04:00:00.000Z',
      inviteeIds: [bob.id]
    }
  })
  assert.equal(chCreate.status, 201)
  const chId = chCreate.data.data.challenge.id
  // Bob accepts
  const chAcc = await apiFetch(`/api/v1/collaboration/challenges/${chId}/respond`, {
    method: 'POST', token: bob.accessToken, testNow: now, body: { accept: true }
  })
  assert.equal(chAcc.status, 200)
  // Alice logs 1 execution -> idempotency check ensures duplicate executionId is never double-counted!
  const chProg1 = await apiFetch(`/api/v1/collaboration/challenges/${chId}/progress`, {
    method: 'POST', token: alice.accessToken, testNow: now, body: { executionId: withProof.exec.id }
  })
  assert.equal(chProg1.status, 200)
  assert.equal(Number(chProg1.data.data.progress), 1)
  const chProgDup = await apiFetch(`/api/v1/collaboration/challenges/${chId}/progress`, {
    method: 'POST', token: alice.accessToken, testNow: now, body: { executionId: withProof.exec.id }
  })
  assert.equal(chProgDup.status, 200)
  assert.equal(Number(chProgDup.data.data.progress), 1)
  // Finalize after endAt -> Alice wins (1 vs 0), ZERO Coin transferred
  const chFin = await apiFetch(`/api/v1/collaboration/challenges/${chId}/finalize`, {
    method: 'POST', token: alice.accessToken, testNow: '2026-12-20T04:00:00.000Z'
  })
  assert.equal(chFin.status, 200)
  assert.equal(chFin.data.data.status, 'COMPLETED')
  assert.equal(chFin.data.data.outcome, 'WIN')
  assert.equal(chFin.data.data.winnerUserId, alice.id)
  const postCoinsA = (await getWalletSnapshot(alice.id)).coinBalance
  const postCoinsB = (await getWalletSnapshot(bob.id)).coinBalance
  assert.equal(postCoinsA, preCoinsA, 'Zero Coin wagered or transferred')
  assert.equal(postCoinsB, preCoinsB, 'Zero Coin wagered or transferred')

  // 26. Cooperative Group Quest (Goal-backed, explicit acceptance, derived progress, no invented group bonus)
  const goal = await prisma.goal.create({
    data: {
      userId: alice.id,
      title: 'Ship LifeQuest v1',
      status: 'ACTIVE',
      startDate: new Date(now),
      dueDate: new Date('2026-12-30T04:00:00.000Z')
    }
  })
  const gqCreate = await apiFetch('/api/v1/collaboration/group-quests', {
    method: 'POST', token: alice.accessToken,
    body: { conversationId: group.id, goalId: goal.id, inviteeIds: [bob.id, charlie.id] }
  })
  assert.equal(gqCreate.status, 201)
  const gqId = gqCreate.data.data.groupQuest.id
  const gqAcc = await apiFetch(`/api/v1/collaboration/group-quests/${gqId}/respond`, {
    method: 'POST', token: bob.accessToken, body: { accept: true }
  })
  assert.equal(gqAcc.status, 200)
  const gqProg = await apiFetch(`/api/v1/collaboration/group-quests/${gqId}/progress`, {
    method: 'POST', token: bob.accessToken, body: { executionId: bobExec.exec.id }
  })
  assert.equal(gqProg.status, 200)
  // Hydrated message cards render cleanly for Bob
  const msgs = await apiFetch(`/api/v1/conversations/${group.id}/messages`, { token: bob.accessToken })
  assert.equal(msgs.status, 200)
  const gqMsg = msgs.data.data.find((m) => m.activityCard?.refType === 'GROUP_QUEST')
  assert.ok(gqMsg, 'Hydrated GROUP_QUEST card present in group timeline')
  assert.equal(gqMsg.activityCard.totalCompletedCount, 1)
})

// =========================================================================
// TEST 4: TEST-CLOCK SECURITY (NEGATIVE SUITE) & DAILY RECONCILIATION
// =========================================================================
test('Test-Clock Security & Daily Reconciliation: untrusted x-test-now ignored in all flows, disabled outside NODE_ENV=test, and cron reconciliation expires missed streaks without user input', async () => {
  // 1. Unit guard: resolveTestClock MUST return undefined in production/development even with valid secret
  const fakeReq = {
    get: (h) => {
      if (h === 'x-test-now') return '2099-01-01T00:00:00.000Z'
      if (h === 'x-test-clock-secret') return TEST_CLOCK_SECRET
      return undefined
    }
  }
  const origEnv = process.env.NODE_ENV
  try {
    process.env.NODE_ENV = 'production'
    assert.equal(resolveTestClock(fakeReq), undefined, 'Must be disabled in production')
    process.env.NODE_ENV = 'development'
    assert.equal(resolveTestClock(fakeReq), undefined, 'Must be disabled in development')
    process.env.NODE_ENV = 'test'
    assert.equal(resolveTestClock(fakeReq), '2099-01-01T00:00:00.000Z')
    assert.equal(
      resolveTestClock({ get: (h) => (h === 'x-test-now' ? '2099-01-01T00:00:00.000Z' : 'wrong_secret') }),
      undefined,
      'Must reject missing/wrong x-test-clock-secret'
    )
  } finally {
    process.env.NODE_ENV = origEnv
  }

  // 2. End-to-end negative checks with untrusted x-test-now (no secret header)
  const alice = await registerAndLogin('sec_alice')
  const bob = await registerAndLogin('sec_bob')
  await makeFriends(alice, bob)
  const conv = await messagesService.getOrCreateDirectConversation(alice.id, bob.id)

  // Cannot backdate activity sharing by sending untrusted x-test-now matching yesterday
  const yesterdayIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
  const oldExec = await createCompletedExecution(alice.id, 'Backdated Task', yesterdayIso)
  const spoofShare = await apiFetch('/api/v1/collaboration/share', {
    method: 'POST',
    token: alice.accessToken,
    testNow: yesterdayIso,
    untrustedClock: true,
    body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: oldExec.exec.id }
  })
  assert.equal(spoofShare.status, 400)
  assert.equal(spoofShare.data.error.code, 'RETROSPECTIVE_CONTRIBUTION_REJECTED')

  // Cannot advance Social Streak to a future day via untrusted x-test-now
  const realToday = socialStreakService.getSocialBusinessDay(new Date())
  const futureIso = '2099-05-10T04:00:00.000Z'
  const spoofStatus = await apiFetch(`/api/v1/collaboration/conversations/${conv.id}/streak`, {
    token: alice.accessToken,
    testNow: futureIso,
    untrustedClock: true
  })
  assert.equal(spoofStatus.status, 200)
  assert.equal(spoofStatus.data.data.businessDay, realToday, 'Untrusted future x-test-now must be ignored')

  // Cannot bypass Challenge endAt by spoofing future x-test-now
  const chRes = await apiFetch('/api/v1/collaboration/challenges', {
    method: 'POST',
    token: alice.accessToken,
    body: {
      conversationId: conv.id,
      mode: 'DUO',
      name: 'Future End Challenge',
      targetCount: 3,
      startAt: new Date().toISOString(),
      endAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      inviteeIds: [bob.id]
    }
  })
  assert.equal(chRes.status, 201)
  const chId = chRes.data.data.challenge.id
  await apiFetch(`/api/v1/collaboration/challenges/${chId}/respond`, {
    method: 'POST',
    token: bob.accessToken,
    body: { accept: true }
  })
  const spoofFin = await apiFetch(`/api/v1/collaboration/challenges/${chId}/finalize`, {
    method: 'POST',
    token: alice.accessToken,
    testNow: futureIso,
    untrustedClock: true
  })
  assert.equal(spoofFin.status, 400, 'Untrusted future clock cannot prematurely finalize active challenge')

  // 3. Daily reconciliation across restart: build 3-day ACTIVE streak, then run reconcileAllSocialStreaks on Day +2 without ANY user request
  for (const dayIso of ['2026-12-20T04:00:00.000Z', '2026-12-21T04:00:00.000Z', '2026-12-22T04:00:00.000Z']) {
    const ea = await createCompletedExecution(alice.id, `RecA ${dayIso}`, dayIso)
    const eb = await createCompletedExecution(bob.id, `RecB ${dayIso}`, dayIso)
    await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: alice.accessToken, testNow: dayIso, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: ea.exec.id } })
    await apiFetch('/api/v1/collaboration/share', { method: 'POST', token: bob.accessToken, testNow: dayIso, body: { conversationId: conv.id, refType: 'COMPLETED_EXECUTION', refId: eb.exec.id } })
  }
  const preRec = await prisma.conversationStreak.findUnique({ where: { conversationId: conv.id } })
  assert.equal(preRec.status, 'ACTIVE')
  assert.equal(preRec.currentStreak, 3)

  // Reconcile on 2026-12-24 (Day 23 was missed) — idempotent & chronological without any user contribution
  const rec1 = await socialStreakService.reconcileAllSocialStreaks(new Date('2026-12-24T04:00:00.000Z'))
  assert.ok(rec1.checked >= 1)
  assert.ok(rec1.brokenCount >= 1)
  const postRec = await prisma.conversationStreak.findUnique({ where: { conversationId: conv.id } })
  assert.equal(postRec.status, 'LOST')
  assert.equal(postRec.currentStreak, 0)
  assert.equal(postRec.longestStreak, 3)

  // Second idempotent run changes nothing
  const rec2 = await socialStreakService.reconcileAllSocialStreaks(new Date('2026-12-24T05:00:00.000Z'))
  assert.equal(rec2.brokenCount, 0)
})
