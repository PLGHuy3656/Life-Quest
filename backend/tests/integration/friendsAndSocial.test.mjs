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
  const email = `int02e_${suffix}_${RUN_ID}@example.com`
  const username = `e_${suffix}_${RUN_ID}`.slice(0, 26)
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

test('1. User discovery privacy, friendship concurrency lock, lifecycle, poke cooldown & block enforcement', async () => {
  const userA = await registerAndLogin('a')
  const userB = await registerAndLogin('b')
  const userC = await registerAndLogin('c')
  const userD = await registerAndLogin('d')

  // Discovery by username finds B, excludes self, exposes no email
  const searchB = await api('GET', `/friends/search?q=${encodeURIComponent(userB.username)}`, {
    token: userA.token
  })
  assert.equal(searchB.status, 200)
  assert.equal(searchB.json.data.length, 1)
  assert.equal(searchB.json.data[0].id, userB.userId)
  assert.equal(searchB.json.data[0].relationshipStatus, 'NONE')
  assert.equal('email' in searchB.json.data[0], false, 'Search must not expose email')

  // Discovery by email does NOT match (no email enumeration)
  const searchByEmail = await api('GET', `/friends/search?q=${encodeURIComponent(userB.email)}`, {
    token: userA.token
  })
  assert.equal(searchByEmail.status, 200)
  assert.equal(searchByEmail.json.data.length, 0, 'Search must not enumerate users by email')

  // Self-request rejected
  const selfReq = await api('POST', '/friend-requests', {
    token: userA.token,
    body: { receiverId: userA.userId }
  })
  assert.equal(selfReq.status, 400)

  // Simultaneous bidirectional A->B and B->A requests -> exactly 1 succeeds (201), 1 rejected (400)
  const [reqAB, reqBA] = await Promise.all([
    api('POST', '/friend-requests', { token: userA.token, body: { receiverId: userB.userId } }),
    api('POST', '/friend-requests', { token: userB.token, body: { receiverId: userA.userId } })
  ])
  const statuses = [reqAB.status, reqBA.status].sort()
  assert.deepEqual(statuses, [201, 400], `Expected [201, 400] for simultaneous requests, got ${JSON.stringify(statuses)}`)

  const winner = reqAB.status === 201 ? { sender: userA, receiver: userB, reqId: reqAB.json.data.id } : { sender: userB, receiver: userA, reqId: reqBA.json.data.id }

  // Unauthorized User C cannot accept
  const unauthAccept = await api('POST', `/friend-requests/${winner.reqId}/accept`, { token: userC.token })
  assert.equal(unauthAccept.status, 404)

  // Receiver accepts -> repeated acceptance rejected
  const acc1 = await api('POST', `/friend-requests/${winner.reqId}/accept`, { token: winner.receiver.token })
  assert.equal(acc1.status, 200)
  const acc2 = await api('POST', `/friend-requests/${winner.reqId}/accept`, { token: winner.receiver.token })
  assert.equal(acc2.status, 404)

  // Poke: accepted friend succeeds, immediate repeat hits 429 cooldown, non-friend hits 403, self hits 400
  const poke1 = await api('POST', '/pokes', { token: userA.token, body: { receiverId: userB.userId } })
  assert.equal(poke1.status, 201)
  const poke2 = await api('POST', '/pokes', { token: userA.token, body: { receiverId: userB.userId } })
  assert.equal(poke2.status, 429)
  const pokeNonFriend = await api('POST', '/pokes', { token: userA.token, body: { receiverId: userC.userId } })
  assert.equal(pokeNonFriend.status, 403)
  const pokeSelf = await api('POST', '/pokes', { token: userA.token, body: { receiverId: userA.userId } })
  assert.equal(pokeSelf.status, 400)

  // Blocking a non-friend (D) creates BLOCKED (not PENDING) and hides D from search
  const blockD = await api('POST', `/friends/${userD.userId}/block`, { token: userA.token })
  assert.equal(blockD.status, 200)
  assert.equal(blockD.json.data.status, 'BLOCKED')
  const searchBlocked = await api('GET', `/friends/search?q=${encodeURIComponent(userD.username)}`, {
    token: userA.token
  })
  assert.equal(searchBlocked.json.data.length, 0, 'Blocked user must be hidden from search')
})

test('2. Private Social Feed, Authorization Matrix, Soft-Deleted Comment Count, Unfriend/Block Revocation & Zero Social Rewards', async () => {
  const userA = await registerAndLogin('soc_a')
  const userB = await registerAndLogin('soc_b')
  const userC = await registerAndLogin('soc_c')
  const userD = await registerAndLogin('soc_d')

  // Establish A <-> B friendship and A blocks D
  const fr = await api('POST', '/friend-requests', { token: userA.token, body: { receiverId: userB.userId } })
  assert.equal(fr.status, 201)
  assert.equal((await api('POST', `/friend-requests/${fr.json.data.id}/accept`, { token: userB.token })).status, 200)
  assert.equal((await api('POST', `/friends/${userD.userId}/block`, { token: userA.token })).status, 200)

  // A creates FRIENDS, PRIVATE, PUBLIC posts
  const pFriends = await api('POST', '/posts', {
    token: userA.token,
    body: { caption: 'Friends only journey update', visibility: 'FRIENDS' }
  })
  const pPrivate = await api('POST', '/posts', {
    token: userA.token,
    body: { caption: 'Strictly private journal', visibility: 'PRIVATE' }
  })
  const pPublic = await api('POST', '/posts', {
    token: userA.token,
    body: { caption: 'Public milestone announcement', visibility: 'PUBLIC' }
  })
  assert.equal(pFriends.status, 201)
  assert.equal(pPrivate.status, 201)
  assert.equal(pPublic.status, 201)

  const friendsPostId = pFriends.json.data.id
  const privatePostId = pPrivate.json.data.id
  const publicPostId = pPublic.json.data.id

  // Authorization matrix:
  // B (accepted friend) sees FRIENDS & PUBLIC, rejected on PRIVATE
  assert.equal((await api('GET', `/posts/${friendsPostId}`, { token: userB.token })).status, 200)
  assert.equal((await api('GET', `/posts/${publicPostId}`, { token: userB.token })).status, 200)
  assert.equal((await api('GET', `/posts/${privatePostId}`, { token: userB.token })).status, 403)

  // C (unrelated) sees PUBLIC, rejected on FRIENDS & PRIVATE (view, react, comment)
  assert.equal((await api('GET', `/posts/${publicPostId}`, { token: userC.token })).status, 200)
  assert.equal((await api('GET', `/posts/${friendsPostId}`, { token: userC.token })).status, 403)
  assert.equal((await api('GET', `/posts/${privatePostId}`, { token: userC.token })).status, 403)
  assert.equal(
    (await api('POST', `/posts/${friendsPostId}/reactions`, { token: userC.token, body: { reactionType: 'LIKE' } })).status,
    403
  )
  assert.equal(
    (await api('POST', `/posts/${friendsPostId}/comments`, { token: userC.token, body: { content: 'Sneak comment' } })).status,
    403
  )

  // D (blocked) rejected EVEN on PUBLIC post & does not see A's posts in feed
  assert.equal((await api('GET', `/posts/${publicPostId}`, { token: userD.token })).status, 403)
  const feedD = await api('GET', '/feed?page=1&limit=20', { token: userD.token })
  assert.equal(feedD.status, 200)
  assert.equal(feedD.json.data.some((p) => p.userId === userA.userId), false, 'Blocked author must not appear in feed')

  // B reacts (toggle on/off/on) and adds 2 separate comments -> 1 comment deleted -> _count.comments === 1
  const react1 = await api('POST', `/posts/${friendsPostId}/reactions`, {
    token: userB.token,
    body: { reactionType: 'FIRE' }
  })
  assert.equal(react1.status, 200)
  assert.equal(react1.json.data.reacted, true)

  const c1 = await api('POST', `/posts/${friendsPostId}/comments`, {
    token: userB.token,
    body: { content: 'First comment' }
  })
  const c2 = await api('POST', `/posts/${friendsPostId}/comments`, {
    token: userB.token,
    body: { content: 'Second comment' }
  })
  assert.equal(c1.status, 201)
  assert.equal(c2.status, 201)

  // Unauthorized C cannot delete B's comment
  assert.equal((await api('DELETE', `/comments/${c1.json.data.id}`, { token: userC.token })).status, 403)
  // B deletes c1 -> _count.comments must drop to 1 (soft-deleted excluded)
  assert.equal((await api('DELETE', `/comments/${c1.json.data.id}`, { token: userB.token })).status, 200)
  const postAfterDel = await api('GET', `/posts/${friendsPostId}`, { token: userA.token })
  assert.equal(postAfterDel.json.data._count.comments, 1, 'Soft-deleted comment must not be counted')

  // Verify independent legitimate comments from B generated 2 distinct notifications for A
  await new Promise((r) => setTimeout(r, 300))
  const aNotifs = await api('GET', '/notifications?page=1&limit=20', { token: userA.token })
  const commentNotifs = aNotifs.json.data.filter((n) => n.type === 'social.comment')
  assert.equal(commentNotifs.length, 2, 'Two distinct comments must produce two distinct notifications')

  // Unfriend B -> B immediately loses access to A's FRIENDS post
  assert.equal((await api('DELETE', `/friends/${userB.userId}`, { token: userA.token })).status, 200)
  assert.equal((await api('GET', `/posts/${friendsPostId}`, { token: userB.token })).status, 403)

  // A edits & deletes own post -> deleted post returns 404
  const upd = await api('PATCH', `/posts/${friendsPostId}`, {
    token: userA.token,
    body: { caption: 'Updated caption' }
  })
  assert.equal(upd.status, 200)
  assert.equal(upd.json.data.caption, 'Updated caption')
  assert.equal((await api('DELETE', `/posts/${friendsPostId}`, { token: userA.token })).status, 200)
  assert.equal((await api('GET', `/posts/${friendsPostId}`, { token: userA.token })).status, 404)

  // Zero XP / Coin awarded for social posts, reactions, comments, friendships
  const gamA = await api('GET', '/gamification/me', { token: userA.token })
  const gamB = await api('GET', '/gamification/me', { token: userB.token })
  assert.equal(Number(gamA.json.data.totalXp), 0)
  assert.equal(Number(gamA.json.data.coinBalance), 0)
  assert.equal(Number(gamB.json.data.totalXp), 0)
  assert.equal(Number(gamB.json.data.coinBalance), 0)
})
