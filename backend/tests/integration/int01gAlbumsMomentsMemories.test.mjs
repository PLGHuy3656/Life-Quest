// Comprehensive INT-01G Mandatory Backend Acceptance Suite (20/20 Scenarios)
// Runs against isolated disposable PostgreSQL + real LOCAL_PRIVATE_V1 image bytes.
import assert from 'node:assert/strict'
import test from 'node:test'
import { assertLiveIsolation, openVerifiedTestDatabase, testApiBase } from '../support/liveIsolation.mjs'
import { makeSeededPng } from '../support/proofFixture.mjs'

const API = testApiBase()

async function apiJson(method, endpoint, { token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${API}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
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

async function registerUser(prefix) {
  const uniq = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 6)}`
  const email = `${prefix}_${uniq}@example.com`
  const username = `g_${prefix}_${uniq}`
  const password = 'Password123!'
  const reg = await apiJson('POST', '/auth/register', { body: { email, username, password } })
  assert.equal(reg.status, 201, `register failed: ${JSON.stringify(reg.data)}`)
  const login = await apiJson('POST', '/auth/login', { body: { email, password } })
  assert.equal(login.status, 200)
  return {
    id: login.data.data.user.id,
    email,
    username,
    token: login.data.data.accessToken
  }
}

async function befriend(a, b) {
  const req = await apiJson('POST', '/friend-requests', { token: a.token, body: { receiverId: b.id } })
  assert.equal(req.status, 201)
  const acc = await apiJson('POST', `/friend-requests/${req.data.data.id}/accept`, { token: b.token })
  assert.equal(acc.status, 200)
}

test('INT-01G: Personal Media Library, Proof Library, Albums CRUD/ACL, Moments, Memories & Saved Posts isolation (20 scenarios)', async () => {
  await assertLiveIsolation()

  const alice = await registerUser('alice')
  const bob = await registerUser('bob')
  const charlie = await registerUser('charlie')

  await befriend(alice, bob)

  // Seed Alice's Task completion with real PNG proof (generates XP/Coin + ProofConsumption)
  const qRes = await apiJson('POST', '/quests', {
    token: alice.token,
    body: { title: 'Chạy 5km công viên sáng', type: 'SIMPLE', priority: 2 }
  })
  assert.equal(qRes.status, 201)
  const questId = qRes.data.data.id

  const exRes = await apiJson('POST', '/executions', { token: alice.token, body: { questId } })
  assert.equal(exRes.status, 201)
  const executionId = exRes.data.data.id
  assert.equal((await apiJson('POST', `/executions/${executionId}/start`, { token: alice.token })).status, 200)

  const proofPng = await makeSeededPng(`int01g-proof-${Date.now()}`)
  const proofPut = await fetch(`${API}/media/executions/${executionId}/proof`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${alice.token}`, 'Content-Type': 'image/png' },
    body: proofPng
  })
  assert.equal(proofPut.status, 200)
  const proofPutJson = await proofPut.json()
  const proofMediaId = proofPutJson.data.mediaId
  assert.ok(proofMediaId)

  const compRes = await apiJson('POST', `/executions/${executionId}/complete`, { token: alice.token, body: {} })
  assert.equal(compRes.status, 200)
  const gamBefore = await apiJson('GET', '/gamification/me', { token: alice.token })
  const xpBefore = gamBefore.data.data.totalXp
  const coinBefore = gamBefore.data.data.coinBalance

  // Seed Alice's avatar (must be excluded from ordinary media library & album attachment!)
  const avatarPng = await makeSeededPng(`int01g-avatar-${Date.now()}`)
  const avRes = await fetch(`${API}/media/avatar`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${alice.token}`, 'Content-Type': 'image/png' },
    body: avatarPng
  })
  assert.equal(avRes.status, 200)
  const avatarMediaId = (await avRes.json()).data.avatarUrl.split('/').pop()

  // Seed Alice's social upload + Bob's social post (which Alice saves — NOT owned by Alice!)
  const aliceSocialPng = await makeSeededPng(`int01g-social-a-${Date.now()}`)
  const aliceSocialUp = await fetch(`${API}/media/social`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${alice.token}`, 'Content-Type': 'image/png' },
    body: aliceSocialPng
  })
  assert.equal(aliceSocialUp.status, 201)
  const aliceSocialMediaId = (await aliceSocialUp.json()).data.id

  const bobSocialPng = await makeSeededPng(`int01g-social-b-${Date.now()}`)
  const bobSocialUp = await fetch(`${API}/media/social`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${bob.token}`, 'Content-Type': 'image/png' },
    body: bobSocialPng
  })
  assert.equal(bobSocialUp.status, 201)
  const bobSocialMediaId = (await bobSocialUp.json()).data.id

  const bobPost = await apiJson('POST', '/posts', {
    token: bob.token,
    body: { caption: 'Bob private friend post', visibility: 'FRIENDS', mediaIds: [bobSocialMediaId] }
  })
  assert.equal(bobPost.status, 201)
  const bobPostId = bobPost.data.data.id
  assert.equal((await apiJson('POST', `/posts/${bobPostId}/save`, { token: alice.token })).status, 200)

  // Verify Personal Media Library & Proof Photo Library (Scenarios 19)
  const libRes = await apiJson('GET', '/media/library', { token: alice.token })
  assert.equal(libRes.status, 200)
  const libIds = libRes.data.data.items.map((i) => i.id)
  assert.ok(libIds.includes(proofMediaId), 'Owned proof must appear in personal media library')
  assert.ok(libIds.includes(aliceSocialMediaId), 'Owned social photo must appear in personal media library')
  assert.ok(!libIds.includes(avatarMediaId), 'Avatar must NOT appear in ordinary library')
  assert.ok(!libIds.includes(bobSocialMediaId), 'Saved foreign post media must NOT appear as owned library item')

  const proofHist = await apiJson('GET', '/media/proofs/history', { token: alice.token })
  assert.equal(proofHist.status, 200)
  assert.ok(proofHist.data.data.items.some((p) => p.mediaId === proofMediaId && p.activityTitle === 'Chạy 5km công viên sáng'))

  // Scenario 1: Owner creates & edits album (default PRIVATE)
  const createAlb = await apiJson('POST', '/albums', {
    token: alice.token,
    body: { title: 'Nhật ký tháng 12', description: 'Ảnh hành trình cá nhân' }
  })
  assert.equal(createAlb.status, 201)
  const albumId = createAlb.data.data.id
  assert.equal(createAlb.data.data.visibility, 'PRIVATE')

  const editAlb = await apiJson('PATCH', `/albums/${albumId}`, {
    token: alice.token,
    body: { title: 'Nhật ký tháng 12 (Đã sửa)' }
  })
  assert.equal(editAlb.status, 200)
  assert.equal(editAlb.data.data.title, 'Nhật ký tháng 12 (Đã sửa)')

  // Scenario 2 & 3: Owner adds existing eligible Media (proof + social); duplicate prevented with 409
  const addProof = await apiJson('POST', `/albums/${albumId}/items`, {
    token: alice.token,
    body: { mediaId: proofMediaId, caption: 'Buổi chạy đầu tiên' }
  })
  assert.equal(addProof.status, 201)
  const proofItemId = addProof.data.data.id

  const dupProof = await apiJson('POST', `/albums/${albumId}/items`, {
    token: alice.token,
    body: { mediaId: proofMediaId }
  })
  assert.equal(dupProof.status, 409)

  const addSocial = await apiJson('POST', `/albums/${albumId}/items`, {
    token: alice.token,
    body: { mediaId: aliceSocialMediaId }
  })
  assert.equal(addSocial.status, 201)

  // Scenario 4: Owner selects album cover
  const setCover = await apiJson('PATCH', `/albums/${albumId}`, {
    token: alice.token,
    body: { coverMediaId: aliceSocialMediaId }
  })
  assert.equal(setCover.status, 200)
  assert.equal(setCover.data.data.coverMediaId, aliceSocialMediaId)

  // Scenario 7: Adding proof to album does NOT alter XP/Coin or ProofConsumption
  const gamAfter = await apiJson('GET', '/gamification/me', { token: alice.token })
  assert.equal(gamAfter.data.data.totalXp, xpBefore)
  assert.equal(gamAfter.data.data.coinBalance, coinBefore)

  // Scenario 8 & 9: Unauthorized album mutation rejected; foreign & avatar media rejected
  assert.equal((await apiJson('PATCH', `/albums/${albumId}`, { token: bob.token, body: { title: 'Hacked' } })).status, 403)
  assert.equal((await apiJson('DELETE', `/albums/${albumId}`, { token: bob.token })).status, 403)
  assert.equal((await apiJson('POST', `/albums/${albumId}/items`, { token: alice.token, body: { mediaId: bobSocialMediaId } })).status, 403)
  assert.equal((await apiJson('POST', `/albums/${albumId}/items`, { token: alice.token, body: { mediaId: avatarMediaId } })).status, 400)

  // Scenario 10: PRIVATE album remains inaccessible to accepted friend Bob
  assert.equal((await apiJson('GET', `/albums/${albumId}`, { token: bob.token })).status, 403)
  const bobViewPrivateList = await apiJson('GET', `/albums/user/${alice.id}`, { token: bob.token })
  assert.equal(bobViewPrivateList.status, 200)
  assert.equal(bobViewPrivateList.data.data.length, 0)
  const bobPrivateMedia = await fetch(`${API}/media/albums/${albumId}/media/${proofMediaId}`, {
    headers: { Authorization: `Bearer ${bob.token}` }
  })
  assert.equal(bobPrivateMedia.status, 404)

  // Scenario 11 & 12: Share album with FRIENDS -> Bob can view & fetch album media; outsider Charlie CANNOT!
  assert.equal((await apiJson('PATCH', `/albums/${albumId}`, { token: alice.token, body: { visibility: 'FRIENDS' } })).status, 200)
  const bobFriendList = await apiJson('GET', `/albums/user/${alice.id}`, { token: bob.token })
  assert.equal(bobFriendList.status, 200)
  assert.equal(bobFriendList.data.data.length, 1)
  const bobFriendDetail = await apiJson('GET', `/albums/${albumId}`, { token: bob.token })
  assert.equal(bobFriendDetail.status, 200)
  assert.equal(bobFriendDetail.data.data.items.length, 2)

  const bobAlbumMedia = await fetch(`${API}/media/albums/${albumId}/media/${proofMediaId}`, {
    headers: { Authorization: `Bearer ${bob.token}` }
  })
  assert.equal(bobAlbumMedia.status, 200)

  // Scenario 14: Owner-only /media/:proofMediaId MUST still reject Bob, and arbitrary mediaId in album route rejected!
  const bobDirectProof = await fetch(`${API}/media/${proofMediaId}`, { headers: { Authorization: `Bearer ${bob.token}` } })
  assert.equal(bobDirectProof.status, 404)
  const bobArbitraryMedia = await fetch(`${API}/media/albums/${albumId}/media/${avatarMediaId}`, {
    headers: { Authorization: `Bearer ${bob.token}` }
  })
  assert.equal(bobArbitraryMedia.status, 404)

  // Outsider Charlie rejected on FRIENDS album
  assert.equal((await apiJson('GET', `/albums/${albumId}`, { token: charlie.token })).status, 403)
  assert.equal((await apiJson('GET', `/albums/user/${alice.id}`, { token: charlie.token })).status, 403)
  const charlieAlbumMedia = await fetch(`${API}/media/albums/${albumId}/media/${proofMediaId}`, {
    headers: { Authorization: `Bearer ${charlie.token}` }
  })
  assert.equal(charlieAlbumMedia.status, 404)

  // Scenario 13: Privacy change (FRIENDS -> PRIVATE) immediately revokes Bob's access
  assert.equal((await apiJson('PATCH', `/albums/${albumId}`, { token: alice.token, body: { visibility: 'PRIVATE' } })).status, 200)
  assert.equal((await apiJson('GET', `/albums/${albumId}`, { token: bob.token })).status, 403)
  assert.equal(
    (await fetch(`${API}/media/albums/${albumId}/media/${proofMediaId}`, { headers: { Authorization: `Bearer ${bob.token}` } })).status,
    404
  )

  // Scenario 5 & 6: Remove album item & delete album MUST NOT delete underlying proof bytes or QuestProof!
  assert.equal((await apiJson('DELETE', `/albums/${albumId}/items/${proofItemId}`, { token: alice.token })).status, 200)
  assert.equal((await apiJson('DELETE', `/albums/${albumId}`, { token: alice.token })).status, 200)

  const aliceProofStillAlive = await fetch(`${API}/media/${proofMediaId}`, {
    headers: { Authorization: `Bearer ${alice.token}` }
  })
  assert.equal(aliceProofStillAlive.status, 200, 'Source proof bytes must survive album item removal and album deletion')

  // Scenario 15, 16, 17: Moments creation (reusing owned media), friend feed, outsider rejection, deletion
  const momRes = await apiJson('POST', '/moments', {
    token: alice.token,
    body: { mediaId: aliceSocialMediaId, caption: 'Hoàng hôn sau buổi chạy', visibility: 'FRIENDS' }
  })
  assert.equal(momRes.status, 201)
  const momentId = momRes.data.data.id

  const bobMomFeed = await apiJson('GET', '/moments/feed', { token: bob.token })
  assert.equal(bobMomFeed.status, 200)
  assert.ok(bobMomFeed.data.data.some((m) => m.id === momentId))
  assert.equal(
    (await fetch(`${API}/media/moments/${momentId}`, { headers: { Authorization: `Bearer ${bob.token}` } })).status,
    200
  )

  // Outsider Charlie cannot see Alice's Moment
  const charlieMomFeed = await apiJson('GET', '/moments/feed', { token: charlie.token })
  assert.equal(charlieMomFeed.status, 200)
  assert.ok(!charlieMomFeed.data.data.some((m) => m.id === momentId))
  assert.equal(
    (await fetch(`${API}/media/moments/${momentId}`, { headers: { Authorization: `Bearer ${charlie.token}` } })).status,
    404
  )

  // Non-author Bob cannot delete Alice's Moment
  assert.equal((await apiJson('DELETE', `/moments/${momentId}`, { token: bob.token })).status, 403)

  // Scenario 18: Memories retrospective timeline derived from real persisted records
  const memRes = await apiJson('GET', '/memories', { token: alice.token })
  assert.equal(memRes.status, 200)
  assert.ok(memRes.data.data.summary.totalCompletedActivities >= 1)
  assert.ok(memRes.data.data.summary.totalProofs >= 1)
  assert.ok(memRes.data.data.summary.totalMoments >= 1)
  assert.ok(memRes.data.data.items.some((i) => i.kind === 'TASK_COMPLETION' && i.title === 'Chạy 5km công viên sáng'))
  assert.ok(memRes.data.data.items.some((i) => i.kind === 'MOMENT' && i.title === 'Hoàng hôn sau buổi chạy'))

  // Owner deletes Moment -> underlying media bytes still intact for owner
  assert.equal((await apiJson('DELETE', `/moments/${momentId}`, { token: alice.token })).status, 200)
  assert.equal(
    (await fetch(`${API}/media/moments/${momentId}`, { headers: { Authorization: `Bearer ${bob.token}` } })).status,
    404
  )
  assert.equal(
    (await fetch(`${API}/media/${aliceSocialMediaId}`, { headers: { Authorization: `Bearer ${alice.token}` } })).status,
    200
  )

  // Verify Saved Post remains private & accessible to Alice (Scenario 19 & 20)
  const savedRes = await apiJson('GET', '/feed/saved', { token: alice.token })
  assert.equal(savedRes.status, 200)
  const savedItems = Array.isArray(savedRes.data.data) ? savedRes.data.data : (savedRes.data.data?.items ?? [])
  assert.ok(savedItems.some((p) => p.id === bobPostId))

  // Verify DB ProofConsumption integrity preserved
  const db = await openVerifiedTestDatabase()
  try {
    const pc = await db.query('SELECT COUNT(*)::int AS cnt FROM "ProofConsumption" WHERE "mediaId" = $1', [proofMediaId])
    assert.equal(pc.rows[0].cnt, 1, 'ProofConsumption must remain intact after album operations')
  } finally {
    await db.end()
  }
})
