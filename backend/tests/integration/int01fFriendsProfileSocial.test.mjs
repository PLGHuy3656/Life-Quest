import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { assertLiveIsolation, testApiBase } from '../support/liveIsolation.mjs'

async function makeTestPng(seed) {
  return await sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: (seed * 73) % 255, g: (seed * 137) % 255, b: (seed * 199) % 255 }
    }
  }).png().toBuffer()
}

const API = testApiBase()
test.before(assertLiveIsolation)

async function api(path, { method = 'GET', token, body, rawBody, contentType } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (contentType) headers['Content-Type'] = contentType
  else if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined
  })
  const ct = res.headers.get('content-type') || ''
  const data = ct.includes('application/json') ? await res.json() : Buffer.from(await res.arrayBuffer())
  return { status: res.status, data, headers: res.headers }
}

async function registerUser(prefix) {
  const uniq = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`
  const email = `${uniq}@qa.example.com`
  const reg = await api('/auth/register', {
    method: 'POST',
    body: { username: uniq, email, password: 'Password123!' }
  })
  assert.equal(reg.status, 201, JSON.stringify(reg.data))
  const login = await api('/auth/login', {
    method: 'POST',
    body: { email, password: 'Password123!' }
  })
  assert.equal(login.status, 200, JSON.stringify(login.data))
  return {
    id: login.data.data.user.id,
    username: uniq,
    email,
    token: login.data.data.accessToken
  }
}

test('INT-01F: 3-account Friends lifecycle, Friend Profile strict allowlist, Social Media, Proof Sharing, Save & Authorized Share', async () => {
  const alice = await registerUser('i01f_alice')
  const bob = await registerUser('i01f_bob')
  const charlie = await registerUser('i01f_charlie')

  // 1. Friends lifecycle: self-request rejected, send -> cancel -> re-send -> accept
  const selfReq = await api('/friend-requests', { method: 'POST', token: alice.token, body: { receiverId: alice.id } })
  assert.equal(selfReq.status, 400)

  const req1 = await api('/friend-requests', { method: 'POST', token: alice.token, body: { receiverId: bob.id } })
  assert.equal(req1.status, 201)
  const reqId1 = req1.data.data.id

  const cancel = await api(`/friend-requests/${reqId1}`, { method: 'DELETE', token: alice.token })
  assert.equal(cancel.status, 200)
  assert.equal(cancel.data.data.status, 'CANCELLED')

  const req2 = await api('/friend-requests', { method: 'POST', token: alice.token, body: { receiverId: bob.id } })
  assert.equal(req2.status, 201)
  const accept = await api(`/friend-requests/${req2.data.data.id}/accept`, { method: 'POST', token: bob.token })
  assert.equal(accept.status, 200)

  // 2. Upload Social photo & verify empty post rejected
  const emptyPost = await api('/posts', { method: 'POST', token: alice.token, body: { caption: '   ', visibility: 'FRIENDS' } })
  assert.equal(emptyPost.status, 400)

  const photoA = await makeTestPng(1)
  const upSocial = await api('/media/social', {
    method: 'POST',
    token: alice.token,
    rawBody: photoA,
    contentType: 'image/png'
  })
  assert.equal(upSocial.status, 201)
  const socialMediaId = upSocial.data.data.id

  // 3. Create FRIENDS mixed post (text + image)
  const postRes = await api('/posts', {
    method: 'POST',
    token: alice.token,
    body: { caption: 'INT-01F Friends photo post', visibility: 'FRIENDS', mediaIds: [socialMediaId] }
  })
  assert.equal(postRes.status, 201)
  const postId = postRes.data.data.id
  assert.equal(postRes.data.data.media.length, 1)

  // Media authorization: Bob (friend) gets 200 via post media content, 404 via direct /media/:id
  const bobMedia = await api(`/posts/${postId}/media/${socialMediaId}/content`, { token: bob.token })
  assert.equal(bobMedia.status, 200)
  assert.ok(Buffer.isBuffer(bobMedia.data) && bobMedia.data.length > 0)

  const bobDirect = await api(`/media/${socialMediaId}`, { token: bob.token })
  assert.equal(bobDirect.status, 404)

  // Charlie (non-friend) gets 403 on both post and media content
  const charliePost = await api(`/posts/${postId}`, { token: charlie.token })
  assert.equal(charliePost.status, 403)
  const charlieMedia = await api(`/posts/${postId}/media/${socialMediaId}/content`, { token: charlie.token })
  assert.equal(charlieMedia.status, 403)

  // 4. Friend Profile strict allowlist (Bob sees authorized fields & posts; Charlie sees no FRIENDS posts; never leaks email/tasks/proofs)
  const bobViewProfile = await api(`/friends/${alice.id}/profile`, { token: bob.token })
  assert.equal(bobViewProfile.status, 200)
  assert.equal(bobViewProfile.data.data.relationshipStatus, 'ACCEPTED')
  assert.equal(bobViewProfile.data.data.email, undefined)
  assert.equal(bobViewProfile.data.data.passwordHash, undefined)
  assert.equal(bobViewProfile.data.data.posts.length, 1)

  const charlieViewProfile = await api(`/friends/${alice.id}/profile`, { token: charlie.token })
  assert.equal(charlieViewProfile.status, 200)
  assert.equal(charlieViewProfile.data.data.relationshipStatus, 'NONE')
  assert.equal(charlieViewProfile.data.data.posts.length, 0)

  // 5. Save / Unsave + Saved feed privacy
  const charlieSave = await api(`/posts/${postId}/save`, { method: 'POST', token: charlie.token })
  assert.equal(charlieSave.status, 403)

  const bobSave = await api(`/posts/${postId}/save`, { method: 'POST', token: bob.token })
  assert.equal(bobSave.status, 200)
  assert.equal(bobSave.data.data.saved, true)

  const bobSavedFeed = await api('/feed/saved', { token: bob.token })
  assert.equal(bobSavedFeed.status, 200)
  assert.equal(bobSavedFeed.data.data.length, 1)
  assert.equal(bobSavedFeed.data.data[0].id, postId)

  // 6. Authorized Post Share NEVER bypasses original post privacy
  const bobShare = await api(`/posts/${postId}/share`, {
    method: 'POST',
    token: bob.token,
    body: { caption: 'Bob shared Alice post publicly', visibility: 'PUBLIC' }
  })
  assert.equal(bobShare.status, 201)
  const sharedPostWrapperId = bobShare.data.data.id

  // Charlie can view Bob's PUBLIC wrapper, but Alice's FRIENDS-only original post is redacted
  const charlieSeesShare = await api(`/posts/${sharedPostWrapperId}`, { token: charlie.token })
  assert.equal(charlieSeesShare.status, 200)
  assert.equal(charlieSeesShare.data.data.sharedPost, null)
  assert.equal(charlieSeesShare.data.data.sharedPostUnavailable, true)

  // 7. Explicit Proof Sharing (zero extra XP/Coin, Social upload exempt from duplicate proof guard)
  const taskRes = await api('/quests', {
    method: 'POST',
    token: alice.token,
    body: { title: 'INT-01F Proof Share Task', priority: 2 }
  })
  assert.equal(taskRes.status, 201)
  const taskId = taskRes.data.data.id

  const startRes = await api(`/quests/${taskId}/executions`, { method: 'POST', token: alice.token, body: {} })
  assert.equal(startRes.status, 201)
  const execId = startRes.data.data.id

  const beginRes = await api(`/executions/${execId}/start`, { method: 'POST', token: alice.token })
  assert.equal(beginRes.status, 200)

  const proofPng = await makeTestPng(2)
  const upProof = await api(`/media/executions/${execId}/proof`, {
    method: 'PUT',
    token: alice.token,
    rawBody: proofPng,
    contentType: 'image/png'
  })
  assert.equal(upProof.status, 200)

  const compRes = await api(`/executions/${execId}/complete`, { method: 'POST', token: alice.token, body: {} })
  assert.equal(compRes.status, 200, JSON.stringify(compRes.data))

  const gamBefore = await api('/gamification/me', { token: alice.token })
  const xpBefore = gamBefore.data.data.totalXp
  const coinBefore = gamBefore.data.data.coinBalance

  // Re-uploading the exact same proof photo as a normal Social image MUST succeed (Section 14)
  const socialSameAsProof = await api('/media/social', {
    method: 'POST',
    token: alice.token,
    rawBody: proofPng,
    contentType: 'image/png'
  })
  assert.equal(socialSameAsProof.status, 201)

  // Explicitly share completed execution proof to a FRIENDS post -> 0 extra XP/Coin
  const shareProofPost = await api('/posts', {
    method: 'POST',
    token: alice.token,
    body: {
      caption: 'Chia sẻ minh chứng hoàn thành nhiệm vụ!',
      visibility: 'FRIENDS',
      sourceType: 'EXECUTION_PROOF',
      sourceId: execId
    }
  })
  assert.equal(shareProofPost.status, 201)
  const proofPostId = shareProofPost.data.data.id
  const proofMediaId = shareProofPost.data.data.media[0].mediaId

  const gamAfter = await api('/gamification/me', { token: alice.token })
  assert.equal(gamAfter.data.data.totalXp, xpBefore)
  assert.equal(gamAfter.data.data.coinBalance, coinBefore)

  const bobSeesProof = await api(`/posts/${proofPostId}/media/${proofMediaId}/content`, { token: bob.token })
  assert.equal(bobSeesProof.status, 200)
  const charlieSeesProof = await api(`/posts/${proofPostId}/media/${proofMediaId}/content`, { token: charlie.token })
  assert.equal(charlieSeesProof.status, 403)

  // 8. Block -> Blocked list -> Unblock (revokes profile, saved posts, and media access; unblock does NOT auto-restore friendship)
  const blockRes = await api(`/friends/${bob.id}/block`, { method: 'POST', token: alice.token })
  assert.equal(blockRes.status, 200)

  const blockedList = await api('/friends/blocked', { token: alice.token })
  assert.equal(blockedList.status, 200)
  assert.equal(blockedList.data.data.length, 1)
  assert.equal(blockedList.data.data[0].blockedUserId, bob.id)

  const bobBlockedProfile = await api(`/friends/${alice.id}/profile`, { token: bob.token })
  assert.equal(bobBlockedProfile.status, 403)

  const bobBlockedSaved = await api('/feed/saved', { token: bob.token })
  assert.equal(bobBlockedSaved.status, 200)
  assert.equal(bobBlockedSaved.data.data.length, 0)

  const bobBlockedProof = await api(`/posts/${proofPostId}/media/${proofMediaId}/content`, { token: bob.token })
  assert.equal(bobBlockedProof.status, 403)

  const unblockRes = await api(`/friends/${bob.id}/block`, { method: 'DELETE', token: alice.token })
  assert.equal(unblockRes.status, 200)

  const friendsAfterUnblock = await api('/friends', { token: alice.token })
  assert.equal(friendsAfterUnblock.data.data.length, 0)

  // 9. FINAL-HOTFIX-01 verification: non-owner proof sharing rejected + deleting post preserves original proof
  const nonOwnerShare = await api('/posts', {
    method: 'POST',
    token: charlie.token,
    body: {
      caption: 'Unauthorized share attempt',
      visibility: 'FRIENDS',
      sourceType: 'EXECUTION_PROOF',
      sourceId: execId
    }
  })
  assert.equal(nonOwnerShare.status, 404)

  const delProofPost = await api(`/posts/${proofPostId}`, { method: 'DELETE', token: alice.token })
  assert.equal(delProofPost.status, 200)

  const originalProofStillExists = await api(`/media/executions/${execId}/proofs`, { token: alice.token })
  assert.equal(originalProofStillExists.status, 200)
  assert.ok(Array.isArray(originalProofStillExists.data.data) && originalProofStillExists.data.data.length >= 1)
})
