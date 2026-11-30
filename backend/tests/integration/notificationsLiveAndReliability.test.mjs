import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { EVENT_TYPES } from '../../src/common/events/eventTypes.js'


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
  const email = `int02d_${suffix}_${RUN_ID}@example.com`
  const username = `d_${suffix}_${RUN_ID}`.slice(0, 26)
  const password = 'Password123!'
  const reg = await api('POST', '/auth/register', { body: { email, username, password } })
  assert.equal(reg.status, 201, `register failed: ${JSON.stringify(reg.json)}`)
  const login = await api('POST', '/auth/login', { body: { email, password } })
  assert.equal(login.status, 200, `login failed: ${JSON.stringify(login.json)}`)
  return {
    userId: reg.json.data.id,
    email,
    username,
    token: login.json.data.accessToken
  }
}

const waitForNotifications = async (token, predicate, timeoutMs = 4000) => {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const res = await api('GET', '/notifications?page=1&limit=50', { token })
    if (res.status === 200 && predicate(res.json)) {
      return res.json
    }
    await new Promise((r) => setTimeout(r, 120))
  }
  const last = await api('GET', '/notifications?page=1&limit=50', { token })
  throw new Error(`Timed out waiting for notifications. Last payload: ${JSON.stringify(last.json)}`)
}

test('1. End-to-end EventBus notifications, ownership, idempotent markRead, markAllRead, unreadOnly, self-exclusion & preferences', async () => {
  const userA = await registerAndLogin('a')
  const userB = await registerAndLogin('b')

  // A sends friend request to B -> B receives friend.request
  const reqRes = await api('POST', '/friend-requests', {
    token: userA.token,
    body: { receiverId: userB.userId }
  })
  assert.equal(reqRes.status, 201, `friend-requests failed: ${JSON.stringify(reqRes.json)}`)
  const requestId = reqRes.json.data.id

  const bAfterReq = await waitForNotifications(
    userB.token,
    (p) => p.unreadCount >= 1 && p.data.some((n) => n.type === EVENT_TYPES.FRIEND_REQUEST_SENT)
  )
  const friendReqNotif = bAfterReq.data.find((n) => n.type === EVENT_TYPES.FRIEND_REQUEST_SENT)
  assert.ok(friendReqNotif)
  assert.equal(friendReqNotif.readAt, null)

  // Unauthorized cross-user markRead must fail with 404
  const unauthRead = await api('POST', `/notifications/${friendReqNotif.id}/read`, { token: userA.token })
  assert.equal(unauthRead.status, 404)

  // B marks read twice -> idempotent (readAt preserved identically)
  const read1 = await api('POST', `/notifications/${friendReqNotif.id}/read`, { token: userB.token })
  assert.equal(read1.status, 200)
  assert.ok(read1.json.data.readAt)
  await new Promise((r) => setTimeout(r, 50))
  const read2 = await api('POST', `/notifications/${friendReqNotif.id}/read`, { token: userB.token })
  assert.equal(read2.status, 200)
  assert.equal(read2.json.data.readAt, read1.json.data.readAt, 'markRead must preserve original readAt idempotently')

  // B accepts friend request -> A receives friend.accepted
  const accRes = await api('POST', `/friend-requests/${requestId}/accept`, { token: userB.token })
  assert.equal(accRes.status, 200, `accept failed: ${JSON.stringify(accRes.json)}`)

  // B pokes A -> A receives social.poke
  const pokeRes = await api('POST', '/pokes', {
    token: userB.token,
    body: { receiverId: userA.userId }
  })
  assert.equal(pokeRes.status, 201, `poke failed: ${JSON.stringify(pokeRes.json)}`)

  // A creates a post; A reacts/comments on OWN post -> self-notification excluded; B reacts/comments -> A notified
  const postRes = await api('POST', '/posts', {
    token: userA.token,
    body: { caption: 'INT-02D live notification verification post', visibility: 'FRIENDS' }
  })
  assert.equal(postRes.status, 201, `createPost failed: ${JSON.stringify(postRes.json)}`)
  const postId = postRes.json.data.id

  await api('POST', `/posts/${postId}/reactions`, { token: userA.token, body: { reactionType: 'FIRE' } })
  await api('POST', `/posts/${postId}/comments`, { token: userA.token, body: { content: 'Self comment' } })
  await api('POST', `/posts/${postId}/reactions`, { token: userB.token, body: { reactionType: 'CELEBRATE' } })
  await api('POST', `/posts/${postId}/comments`, { token: userB.token, body: { content: 'Friend comment' } })

  const aNotifs = await waitForNotifications(
    userA.token,
    (p) =>
      p.data.some((n) => n.type === EVENT_TYPES.FRIEND_REQUEST_ACCEPTED) &&
      p.data.some((n) => n.type === EVENT_TYPES.POKE_SENT) &&
      p.data.some((n) => n.type === EVENT_TYPES.POST_REACTED) &&
      p.data.some((n) => n.type === EVENT_TYPES.POST_COMMENTED)
  )

  // Verify self-notifications were NOT generated
  const selfReactions = aNotifs.data.filter(
    (n) => n.type === EVENT_TYPES.POST_REACTED && n.data?.actorId === userA.userId
  )
  const selfComments = aNotifs.data.filter(
    (n) => n.type === EVENT_TYPES.POST_COMMENTED && n.data?.actorId === userA.userId
  )
  assert.equal(selfReactions.length, 0, 'Self reaction must not create notification')
  assert.equal(selfComments.length, 0, 'Self comment must not create notification')
  assert.equal(aNotifs.unreadCount, 4)

  // Verify unreadOnly=true filter
  const unreadOnlyRes = await api('GET', '/notifications?unreadOnly=true&limit=20', { token: userA.token })
  assert.equal(unreadOnlyRes.status, 200)
  assert.equal(unreadOnlyRes.json.data.length, 4)
  assert.equal(unreadOnlyRes.json.unreadCount, 4)

  // Mark all read -> unreadCount becomes 0 and unreadOnly returns empty
  const readAllRes = await api('POST', '/notifications/read-all', { token: userA.token })
  assert.equal(readAllRes.status, 200)
  const afterReadAll = await api('GET', '/notifications?unreadOnly=true&limit=20', { token: userA.token })
  assert.equal(afterReadAll.status, 200)
  assert.equal(afterReadAll.json.unreadCount, 0)
  assert.equal(afterReadAll.json.data.length, 0)

  // Preferences: disable notifications for A -> new comment from B must NOT persist notification
  const disableRes = await api('PATCH', '/notifications/settings', {
    token: userA.token,
    body: { notificationEnabled: false }
  })
  assert.equal(disableRes.status, 200)
  assert.equal(disableRes.json.data.notificationEnabled, false)

  await api('POST', `/posts/${postId}/comments`, {
    token: userB.token,
    body: { content: 'Comment while notifications disabled' }
  })
  await new Promise((r) => setTimeout(r, 350))
  const afterDisabled = await api('GET', '/notifications?page=1&limit=20', { token: userA.token })
  assert.equal(afterDisabled.json.unreadCount, 0, 'Disabled notifications must suppress new persisted notifications')
  assert.equal(afterDisabled.json.data.length, 4)
})

test('2. Concurrent deduplication via pg_advisory_xact_lock prevents duplicate notifications under parallel calls', async () => {
  const userC = await registerAndLogin('dedupe')
  const { notificationsService } = await import('../../build/src/modules/notifications/notificationsService.js')
  const { default: prisma } = await import('../../build/src/config/database.js')
  try {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, attempt) => notificationsService.notifyUser(userC.userId, {
        type: 'streak.at_risk',
        title: 'Isolated test reminder',
        body: 'Parallel notification fixture',
        data: { attempt },
        dedupeSince: new Date(Date.now() - 3600 * 1000)
      }))
    )
    assert.equal(results.filter(Boolean).length, 1)
  } finally {
    await prisma.$disconnect()
  }

  const listRes = await api('GET', '/notifications?page=1&limit=20', { token: userC.token })
  assert.equal(listRes.status, 200)
  assert.equal(listRes.json.data.length, 1)
  assert.equal(listRes.json.unreadCount, 1)
})
