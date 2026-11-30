/**
 * End-to-End Smoke Test Script for LifeQuest Main Flow:
 * 1. Healthcheck
 * 2. Register / Login User A (usera@test.com) & User B (userb@test.com)
 * 3. User A sends Friend Request -> User B accepts
 * 4. Category-separated Media Upload (task, habit, quest, social, chat) & GET /media?category=...
 * 5. Create Goal/Quest/Execution -> attach Proof -> Complete Execution -> verify Streaks & Today
 * 6. Share Proof to Social Feed -> User B views Feed, reacts, comments
 * 7. Create Direct Conversation & Forward Post (PROOF_SHARE) -> read & mark read
 *
 * Usage: node scripts/test-e2e-flow.mjs
 */

const BASE_URL = process.env.API_URL || 'http://localhost:3000/api/v1'

async function api(path, { method = 'GET', token, body, isForm = false } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (!isForm && body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body)
  })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) {
    throw new Error(`${method} ${path} failed (${res.status}): ${JSON.stringify(json)}`)
  }
  return json.data
}

async function ensureUser({ email, username, password }) {
  try {
    await api('/auth/register', { method: 'POST', body: { email, username, password } })
  } catch {
    // Ignore if already registered
  }
  return await api('/auth/login', { method: 'POST', body: { email, password } })
}

async function uploadDummyImage(token, category, fileName = 'proof-test.png') {
  const pngBytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  )
  const form = new FormData()
  form.append('category', category)
  form.append('file', new Blob([pngBytes], { type: 'image/png' }), fileName)
  return await api('/media/upload', { method: 'POST', token, body: form, isForm: true })
}

async function main() {
  console.log('1. Checking health endpoint...')
  const health = await api('/health')
  console.log('   Health:', health)

  console.log('2. Registering / Logging in User A, User B & User C (unfriended)...')
  const userA = await ensureUser({ email: 'usera@test.com', username: 'usera_test', password: 'Password123!' })
  const userB = await ensureUser({ email: 'userb@test.com', username: 'userb_test', password: 'Password123!' })
  const userC = await ensureUser({ email: 'userc@test.com', username: 'userc_test', password: 'Password123!' })
  console.log(`   User A: ${userA.user.id}, User B: ${userB.user.id}, User C: ${userC.user.id}`)

  console.log('3. Ensuring friendship between User A and User B...')
  try {
    const req = await api('/friend-requests', {
      method: 'POST',
      token: userA.accessToken,
      body: { receiverId: userB.user.id }
    })
    await api(`/friend-requests/${req.id}/accept`, { method: 'POST', token: userB.accessToken })
    console.log('   Friendship accepted!')
  } catch {
    console.log('   Friendship already exists or pending, continuing...')
  }

  console.log('4. Testing category-separated Media Upload (task, habit, quest, social, chat)...')
  const categories = ['task', 'habit', 'quest', 'social', 'chat']
  const uploadedByCat = {}
  for (const cat of categories) {
    const up = await uploadDummyImage(userA.accessToken, cat, `${cat}-test.png`)
    uploadedByCat[cat] = up
    console.log(`   [${cat}] -> url=${up.url} (category=${up.category})`)
  }
  const taskMediaList = await api('/media?category=task', { token: userA.accessToken })
  console.log(`   GET /media?category=task count: ${taskMediaList.length}`)

  console.log('5. Creating Quest, Execution, Proof, Completing Execution & Checking Streaks...')
  const quest = await api('/quests', {
    method: 'POST',
    token: userA.accessToken,
    body: {
      title: 'Chạy bộ sáng E2E Test',
      type: 'SIMPLE',
      proofRequirement: 'OPTIONAL'
    }
  })
  // Also create a sample quest for User B and clean it up at the end
  const questB = await api('/quests', {
    method: 'POST',
    token: userB.accessToken,
    body: {
      title: 'Đọc sách 20 phút E2E Test',
      type: 'SIMPLE',
      proofRequirement: 'OPTIONAL'
    }
  }).catch(() => null)

  const execution = await api('/executions', {
    method: 'POST',
    token: userA.accessToken,
    body: { questId: quest.id, startImmediately: true }
  })

  // Verify completing without proof returns 400 PROOF_REQUIRED
  const noProofRes = await fetch(`${BASE_URL}/executions/${execution.id}/complete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userA.accessToken}` }
  })
  const noProofJson = await noProofRes.json().catch(() => null)
  if (noProofRes.status !== 400 || noProofJson?.error?.code !== 'PROOF_REQUIRED') {
    throw new Error(`Expected 400 PROOF_REQUIRED, got ${noProofRes.status}: ${JSON.stringify(noProofJson)}`)
  }
  console.log('   Verified 400 PROOF_REQUIRED guard before proof upload!')

  const proof = await api(`/executions/${execution.id}/proofs`, {
    method: 'POST',
    token: userA.accessToken,
    body: { mediaId: uploadedByCat.task.mediaId, visibility: 'PRIVATE' }
  })
  const completed = await api(`/executions/${execution.id}/complete`, {
    method: 'POST',
    token: userA.accessToken
  })
  console.log('   Completed Execution:', completed.execution?.status, 'Rewards:', completed.rewardsEarned)

  // Verify 409 ALREADY_COMPLETED_TODAY guard when trying to create another execution today
  const repeatExecRes = await fetch(`${BASE_URL}/executions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userA.accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ questId: quest.id })
  })
  const repeatExecJson = await repeatExecRes.json().catch(() => null)
  if (repeatExecRes.status !== 409 || repeatExecJson?.error?.code !== 'ALREADY_COMPLETED_TODAY') {
    throw new Error(
      `Expected 409 ALREADY_COMPLETED_TODAY, got ${repeatExecRes.status}: ${JSON.stringify(repeatExecJson)}`
    )
  }
  console.log('   Verified 409 ALREADY_COMPLETED_TODAY guard on repeat execution!')

  const streaks = await api('/streaks', { token: userA.accessToken })
  const today = await api('/today', { token: userA.accessToken })
  console.log(`   Streaks count: ${Array.isArray(streaks) ? streaks.length : 1}, Today summary:`, today?.summary)

  console.log('6. Sharing Proof to Social Feed & User B Reacting/Commenting...')
  const shared = await api(`/proofs/${proof.id}/share`, {
    method: 'POST',
    token: userA.accessToken,
    body: { visibility: 'PUBLIC', caption: 'Hoàn thành nhiệm vụ E2E!' }
  })
  console.log('   Shared Post ID:', shared.post.id)

  const socialPostMedia = await uploadDummyImage(userA.accessToken, 'social', 'feed-photo.png')
  const manualPhotoPost = await api('/posts', {
    method: 'POST',
    token: userA.accessToken,
    body: {
      postType: 'MANUAL',
      sourceType: 'MEDIA',
      sourceId: socialPostMedia.mediaId,
      visibility: 'FRIENDS',
      caption: 'E2E Social Image Post'
    }
  })

  const feed = await api('/feed', { token: userB.accessToken })
  console.log(`   Feed posts count: ${feed.length}`)
  const foundPhotoPost = feed.find((p) => p.id === manualPhotoPost.id)
  if (!foundPhotoPost || !foundPhotoPost.mediaUrl) {
    throw new Error('Expected User B feed to include User A MEDIA post with valid mediaUrl')
  }
  console.log(`   Verified User B sees User A photo post: mediaUrl=${foundPhotoPost.mediaUrl}`)
  await api(`/posts/${shared.post.id}/reactions`, {
    method: 'POST',
    token: userB.accessToken,
    body: { reactionType: 'LIKE' }
  })
  await api(`/posts/${shared.post.id}/comments`, {
    method: 'POST',
    token: userB.accessToken,
    body: { content: 'Tuyệt vời quá!' }
  })

  console.log('7. Creating Direct Conversation & Temp Group Chat for Forwarding Post...')
  const conv = await api('/conversations/direct', {
    method: 'POST',
    token: userA.accessToken,
    body: { targetUserId: userB.user.id }
  })
  const friendsOfA = await api('/friends', { token: userA.accessToken })
  const friendUserIds = friendsOfA.map((f) => f.friendId).filter(Boolean)
  if (friendUserIds.length === 0) {
    throw new Error('Expected at least 1 friend with valid friendId')
  }
  const groupConv = await api('/conversations/group', {
    method: 'POST',
    token: userA.accessToken,
    body: { name: 'Nhóm E2E Test', memberIds: friendUserIds }
  })
  console.log(`   Created Group Chat ID: ${groupConv.id} (members=${groupConv.members.length})`)
  const forwarded = await api(`/posts/${shared.post.id}/forward`, {
    method: 'POST',
    token: userA.accessToken,
    body: { conversationId: groupConv.id, message: 'Xem ảnh thành tích nè!' }
  })
  console.log('   Forwarded message ID:', forwarded.id, 'Type:', forwarded.type)

  console.log('8. Reading Messages & Marking as Read...')
  const msgs = await api(`/conversations/${groupConv.id}/messages`, { token: userB.accessToken })
  console.log(`   Group messages count: ${msgs.length}`)
  await api(`/conversations/${conv.id}/messages`, { token: userB.accessToken })
  await api(`/conversations/${groupConv.id}/read`, { method: 'POST', token: userB.accessToken })

  console.log('9. Cleaning up Temp Group Chat & E2E Social Posts...')
  await api(`/conversations/${groupConv.id}`, { method: 'DELETE', token: userA.accessToken })
  console.log(`   Deleted Group Chat ID: ${groupConv.id}`)
  await api(`/posts/${shared.post.id}`, { method: 'DELETE', token: userA.accessToken })
  await api(`/posts/${manualPhotoPost.id}`, { method: 'DELETE', token: userA.accessToken })
  console.log('   Deleted E2E test Social Posts so feed stays clean!')

  console.log('10. Testing Duo creation (with title & durationDays), duplicate 409 guard, User B accept, Duo Proof, and cleanup...')
  // Clean up any pre-existing PENDING/ACTIVE duos for User A before testing
  const existingDuos = await api('/duos', { token: userA.accessToken })
  for (const d of existingDuos) {
    if (d.status === 'PENDING' || d.status === 'ACTIVE') {
      await api(`/duos/${d.id}/leave`, { method: 'POST', token: userA.accessToken }).catch(() => undefined)
    }
  }

  const duo = await api('/duos', {
    method: 'POST',
    token: userA.accessToken,
    body: { partnerId: userB.user.id, title: 'Thử thách E2E Keep Streak', durationDays: 7 }
  })
  if (duo.title !== 'Thử thách E2E Keep Streak' || duo.durationDays !== 7) {
    throw new Error(`Expected Duo title/durationDays, got title=${duo.title}, durationDays=${duo.durationDays}`)
  }

  // Verify duplicate Duo creation returns 409 DUO_ALREADY_EXISTS
  const dupRes = await fetch(`${BASE_URL}/duos`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userA.accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ partnerId: userB.user.id })
  })
  const dupJson = await dupRes.json().catch(() => null)
  if (dupRes.status !== 409 || dupJson?.error?.code !== 'DUO_ALREADY_EXISTS') {
    throw new Error(`Expected 409 DUO_ALREADY_EXISTS, got ${dupRes.status}: ${JSON.stringify(dupJson)}`)
  }
  console.log('   Duplicate Duo 409 guard verified!')

  const invitedMember = duo.members.find((m) => m.userId === userB.user.id)
  const acceptedDuo = await api(`/duos/${duo.id}/invitations/${invitedMember.id}/accept`, {
    method: 'POST',
    token: userB.accessToken
  })
  console.log(`   Accepted Duo ID: ${acceptedDuo.id} (status=${acceptedDuo.status})`)

  const duoMedia = await uploadDummyImage(userA.accessToken, 'duo', 'duo-proof.png')
  const duoProofRes = await api(`/duos/${duo.id}/proofs`, {
    method: 'POST',
    token: userA.accessToken,
    body: { mediaId: duoMedia.mediaId, caption: 'Minh chứng Duo hôm nay' }
  })
  const duoProofHistory = await api(`/duos/${duo.id}/proofs`, { token: userB.accessToken })
  console.log(
    `   Duo Proof stored: url=${duoMedia.url}, todayKey=${duoProofRes.todayKey}, days=${duoProofHistory.proofsByDay.length}`
  )

  // Clean up test Duo so User A & User B start clean when testing UI manually
  await api(`/duos/${duo.id}/leave`, { method: 'POST', token: userA.accessToken })
  console.log('   Cleaned up test Duo (leaveDuo) so UI starts fresh!')

  console.log('11. Testing Daily Defaults Seed (5 Tasks + 2 Habits) & Bonus Cap (2/day)...')
  for (const u of [userA, userB, userC]) {
    await api('/gamification/daily-defaults/ensure', { method: 'POST', token: u.accessToken })
  }
  const userAQuests = await api('/quests', { token: userA.accessToken })
  const dailyTaskCount = userAQuests.filter((q) => !q.goalId && q.targetUnit === 'daily').length
  const dailyHabitCount = userAQuests.filter((q) => !q.goalId && q.targetUnit === 'habit').length
  if (dailyTaskCount < 5 || dailyHabitCount < 2) {
    throw new Error(`Expected >= 5 daily tasks & >= 2 habits, got ${dailyTaskCount} & ${dailyHabitCount}`)
  }
  console.log(`   Verified Daily Defaults for User A: ${dailyTaskCount} tasks, ${dailyHabitCount} habits.`)

  const b1 = await api('/gamification/bonus', {
    method: 'POST',
    token: userC.accessToken,
    body: { reason: 'E2E_BONUS_1' }
  })
  const b2 = await api('/gamification/bonus', {
    method: 'POST',
    token: userC.accessToken,
    body: { reason: 'E2E_BONUS_2' }
  })
  const b3 = await api('/gamification/bonus', {
    method: 'POST',
    token: userC.accessToken,
    body: { reason: 'E2E_BONUS_3' }
  })
  if (b3.granted !== false || b3.countToday !== 2) {
    throw new Error(`Expected 3rd bonus to be capped (granted=false, countToday=2), got ${JSON.stringify({ b1, b2, b3 })}`)
  }
  console.log('   Verified Daily Bonus 2/day cap on User C!')

  console.log('12. Cleaning up E2E test quests so UI & DB stay clean...')
  await api(`/quests/${quest.id}`, { method: 'DELETE', token: userA.accessToken })
  if (questB?.id) {
    await api(`/quests/${questB.id}`, { method: 'DELETE', token: userB.accessToken })
  }
  const userAQuestsAfter = await api('/quests', { token: userA.accessToken })
  if (userAQuestsAfter.some((q) => q.id === quest.id || q.title.toLowerCase().includes('e2e test'))) {
    throw new Error('E2E test quest still present after cleanup!')
  }
  console.log('   Cleaned up E2E test quests!')

  console.log('\n✅ ALL E2E MAIN FLOW CHECKS PASSED!')
}

main().catch((err) => {
  console.error('\n❌ E2E TEST FAILED:', err.message)
  process.exit(1)
})
