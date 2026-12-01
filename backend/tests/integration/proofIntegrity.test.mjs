import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { assertLiveIsolation, testApiBase } from '../support/liveIsolation.mjs'
import { makeSeededPng } from '../support/proofFixture.mjs'

before(assertLiveIsolation)

async function request(method, path, token, body, type = 'application/json') {
  const response = await fetch(testApiBase() + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': type },
    body: body instanceof Buffer || body === undefined ? body : JSON.stringify(body)
  })
  const mime = response.headers.get('Content-Type') ?? ''
  const payload = mime.includes('json') ? await response.json() : await response.arrayBuffer()
  return { status: response.status, data: payload?.data, error: payload?.error, headers: response.headers, payload }
}

async function createAccount(prefix = 'proofint') {
  const username = `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 10)}`
  const creds = { email: `${username}@example.com`, password: 'ProofIntegrity123!' }
  const reg = await request('POST', '/auth/register', null, { username, ...creds })
  assert.equal(reg.status, 201)
  const login = await request('POST', '/auth/login', null, creds)
  assert.equal(login.status, 200)
  return { token: login.data.accessToken, userId: login.data.user.id, username }
}

async function createTaskAndStart(token, title, extra = {}) {
  const q = await request('POST', '/quests', token, {
    title,
    proofRequirement: 'REQUIRED',
    ...extra
  })
  assert.equal(q.status, 201, JSON.stringify(q.error))
  const ex = await request('POST', '/executions', token, { questId: q.data.id, startImmediately: true })
  assert.equal(ex.status, 201, JSON.stringify(ex.error))
  return { quest: q.data, execution: ex.data }
}

async function createHabitAndStartToday(token, title) {
  const q = await request('POST', '/quests', token, {
    title,
    proofRequirement: 'REQUIRED'
  })
  assert.equal(q.status, 201, JSON.stringify(q.error))
  const sched = await request('POST', `/quests/${q.data.id}/schedules`, token, {
    scheduleType: 'RECURRING',
    timezone: 'Asia/Ho_Chi_Minh',
    startAt: new Date(Date.now() - 86_400_000).toISOString(),
    recurrenceRule: { frequency: 'DAILY', interval: 1 }
  })
  assert.equal(sched.status, 201)
  const ex = await request('POST', '/executions', token, {
    questId: q.data.id,
    scheduleId: sched.data.id,
    startImmediately: true
  })
  assert.equal(ex.status, 201)
  return { quest: q.data, schedule: sched.data, execution: ex.data }
}

async function getGamification(token) {
  const res = await request('GET', '/gamification/me', token)
  assert.equal(res.status, 200, JSON.stringify(res.error))
  return res.data
}

test('exact duplicate photo is rejected across Task->Task, Task->Habit, Habit->Task and preserves XP/Coin', async () => {
  const user = await createAccount('dup')
  const imgA = await makeSeededPng('exact-dup-master-image-001', { width: 160, height: 120 })

  // 1. Complete first Task with imgA
  const t1 = await createTaskAndStart(user.token, 'Task Gốc 1')
  const up1 = await request('PUT', `/media/executions/${t1.execution.id}/proof`, user.token, imgA, 'image/png')
  assert.equal(up1.status, 200)
  assert.equal(up1.data.integrity.status, 'VALID_PROOF')

  const comp1 = await request('POST', `/executions/${t1.execution.id}/complete`, user.token)
  assert.equal(comp1.status, 200)
  const xp1 = comp1.data.rewardsEarned.xp
  const coin1 = comp1.data.rewardsEarned.coin
  assert.ok(xp1 > 0, 'First completion should grant XP')
  const afterFirst = await getGamification(user.token)
  assert.equal(Number(afterFirst.totalXp), xp1)
  assert.equal(Number(afterFirst.coinBalance), coin1)

  // 2. Reuse identical bytes on a different Task -> 409 PROOF_DUPLICATE_EXACT
  const t2 = await createTaskAndStart(user.token, 'Task Trùng 2')
  const up2 = await request('PUT', `/media/executions/${t2.execution.id}/proof`, user.token, imgA, 'image/png')
  assert.equal(up2.status, 409)
  assert.equal(up2.error.code, 'PROOF_DUPLICATE_EXACT')
  assert.equal(up2.error.details.matchedReference.taskTitle, 'Task Gốc 1')

  // Completing t2 without valid proof still fails and grants 0 XP/Coin
  const comp2 = await request('POST', `/executions/${t2.execution.id}/complete`, user.token)
  assert.equal(comp2.status, 400)
  assert.equal(comp2.error.code, 'PROOF_REQUIRED')

  // 3. Reuse identical bytes from Task onto a Habit -> 409 PROOF_DUPLICATE_EXACT
  const h1 = await createHabitAndStartToday(user.token, 'Habit Trùng Từ Task')
  const upH1 = await request('PUT', `/media/executions/${h1.execution.id}/proof`, user.token, imgA, 'image/png')
  assert.equal(upH1.status, 409)
  assert.equal(upH1.error.code, 'PROOF_DUPLICATE_EXACT')

  // 4. Complete Habit with a distinct image imgB, then try reusing imgB on a Task -> 409 PROOF_DUPLICATE_EXACT
  const imgB = await makeSeededPng('exact-dup-habit-image-002', { width: 160, height: 120 })
  const upH1Ok = await request('PUT', `/media/executions/${h1.execution.id}/proof`, user.token, imgB, 'image/png')
  assert.equal(upH1Ok.status, 200)
  const compH1 = await request('POST', `/executions/${h1.execution.id}/complete`, user.token)
  assert.equal(compH1.status, 200)
  const xpH1 = compH1.data.rewardsEarned.xp
  const coinH1 = compH1.data.rewardsEarned.coin

  const t3 = await createTaskAndStart(user.token, 'Task Trùng Từ Habit')
  const upT3 = await request('PUT', `/media/executions/${t3.execution.id}/proof`, user.token, imgB, 'image/png')
  assert.equal(upT3.status, 409)
  assert.equal(upT3.error.code, 'PROOF_DUPLICATE_EXACT')
  assert.equal(upT3.error.details.matchedReference.taskTitle, 'Habit Trùng Từ Task')

  // 5. XP/Coin only reflects t1 + h1 (rejected duplicates granted 0)
  const afterAll = await getGamification(user.token)
  assert.equal(Number(afterAll.totalXp), xp1 + xpH1)
  assert.equal(Number(afterAll.coinBalance), coin1 + coinH1)

  // 6. Soft-deleting completed Task t1 does NOT make imgA reusable!
  assert.equal((await request('DELETE', `/quests/${t1.quest.id}`, user.token)).status, 200)
  const upAfterDelete = await request('PUT', `/media/executions/${t3.execution.id}/proof`, user.token, imgA, 'image/png')
  assert.equal(upAfterDelete.status, 409)
  assert.equal(upAfterDelete.error.code, 'PROOF_DUPLICATE_EXACT')
})

test('legitimate retries, abandoned unconsumed uploads, and proof replacement work cleanly', async () => {
  const user = await createAccount('retry')
  const img = await makeSeededPng('abandoned-reusable-image-001', { width: 160, height: 120 })

  // 1. Failed upload (corrupt bytes) does not consume proof
  const t1 = await createTaskAndStart(user.token, 'Task Retry')
  const bad = await request('PUT', `/media/executions/${t1.execution.id}/proof`, user.token, Buffer.from('not-an-image'), 'image/png')
  assert.equal(bad.status, 422)

  // 2. Upload img to t1, then abandon t1 -> img is NOT consumed and can be used on t2
  const up1 = await request('PUT', `/media/executions/${t1.execution.id}/proof`, user.token, img, 'image/png')
  assert.equal(up1.status, 200)
  // Idempotent retry on same execution returns same mediaId
  const up1Again = await request('PUT', `/media/executions/${t1.execution.id}/proof`, user.token, img, 'image/png')
  assert.equal(up1Again.status, 200)
  assert.equal(up1Again.data.mediaId, up1.data.mediaId)

  // Replace unconsumed proof on t1 with img2, then abandon t1
  const img2 = await makeSeededPng('replaced-unconsumed-image-002', { width: 160, height: 120 })
  const upReplace = await request('PUT', `/media/executions/${t1.execution.id}/proof`, user.token, img2, 'image/png')
  assert.equal(upReplace.status, 200)
  assert.notEqual(upReplace.data.mediaId, up1.data.mediaId)
  assert.equal((await request('POST', `/executions/${t1.execution.id}/abandon`, user.token)).status, 200)

  // Now both img and img2 are still unconsumed and usable on t2!
  const t2 = await createTaskAndStart(user.token, 'Task New Owner Use')
  const up2 = await request('PUT', `/media/executions/${t2.execution.id}/proof`, user.token, img, 'image/png')
  assert.equal(up2.status, 200)
  assert.equal((await request('POST', `/executions/${t2.execution.id}/complete`, user.token)).status, 200)
})

test('perceptual similarity warns on resized/recompressed image, allows acknowledgement, never bypasses exact duplicate', async () => {
  const user = await createAccount('sim')
  const originalPng = await makeSeededPng('perceptual-base-photo-001', { width: 240, height: 180 })
  // Create a resized + JPEG recompressed variant (different SHA-256, near-identical pHash)
  const resizedJpeg = await sharp(originalPng).resize(180, 135).jpeg({ quality: 65 }).toBuffer()
  const distinctPng = await makeSeededPng('perceptual-completely-different-999', { width: 240, height: 180 })

  const t1 = await createTaskAndStart(user.token, 'Task Gốc pHash')
  assert.equal((await request('PUT', `/media/executions/${t1.execution.id}/proof`, user.token, originalPng, 'image/png')).status, 200)
  assert.equal((await request('POST', `/executions/${t1.execution.id}/complete`, user.token)).status, 200)

  // Upload resized/recompressed variant -> 200 with SIMILAR_PROOF warning
  const t2 = await createTaskAndStart(user.token, 'Task Ảnh Tương Đồng')
  const upSim = await request('PUT', `/media/executions/${t2.execution.id}/proof`, user.token, resizedJpeg, 'image/jpeg')
  assert.equal(upSim.status, 200)
  assert.equal(upSim.data.integrity.status, 'SIMILAR_PROOF')
  assert.equal(upSim.data.integrity.code, 'PROOF_SIMILAR_IMAGE')
  assert.equal(upSim.data.integrity.requiresAcknowledgement, true)
  assert.equal(upSim.data.integrity.matchedReference.taskTitle, 'Task Gốc pHash')

  // Completing without acknowledgement returns 409 PROOF_SIMILAR_IMAGE
  const compNoAck = await request('POST', `/executions/${t2.execution.id}/complete`, user.token)
  assert.equal(compNoAck.status, 409)
  assert.equal(compNoAck.error.code, 'PROOF_SIMILAR_IMAGE')

  // Completing WITH acknowledgeSimilarProof: true succeeds
  const compWithAck = await request('POST', `/executions/${t2.execution.id}/complete`, user.token, {
    acknowledgeSimilarProof: true
  })
  assert.equal(compWithAck.status, 200)

  // Distinct image produces VALID_PROOF and completes without acknowledgement
  const t3 = await createTaskAndStart(user.token, 'Task Ảnh Khác Hẳn')
  const upDist = await request('PUT', `/media/executions/${t3.execution.id}/proof`, user.token, distinctPng, 'image/png')
  assert.equal(upDist.status, 200)
  assert.equal(upDist.data.integrity.status, 'VALID_PROOF')
  assert.equal((await request('POST', `/executions/${t3.execution.id}/complete`, user.token)).status, 200)

  // acknowledgeSimilarProof: true CANNOT bypass exact duplicate!
  const t4 = await createTaskAndStart(user.token, 'Task Exact Bypass Attempt')
  const upExact = await request('PUT', `/media/executions/${t4.execution.id}/proof`, user.token, originalPng, 'image/png')
  assert.equal(upExact.status, 409)
  assert.equal(upExact.error.code, 'PROOF_DUPLICATE_EXACT')
})

test('concurrent completion race across two executions using the same unused photo grants reward at most once', async () => {
  const user = await createAccount('race')
  const sharedImg = await makeSeededPng('concurrent-race-image-001', { width: 160, height: 120 })

  const t1 = await createTaskAndStart(user.token, 'Race Task 1')
  const t2 = await createTaskAndStart(user.token, 'Race Task 2')

  // Both upload BEFORE either completes -> both uploads succeed because photo is not yet consumed
  const [u1, u2] = await Promise.all([
    request('PUT', `/media/executions/${t1.execution.id}/proof`, user.token, sharedImg, 'image/png'),
    request('PUT', `/media/executions/${t2.execution.id}/proof`, user.token, sharedImg, 'image/png')
  ])
  assert.equal(u1.status, 200)
  assert.equal(u2.status, 200)

  // Race completion on both executions simultaneously!
  const [c1, c2] = await Promise.all([
    request('POST', `/executions/${t1.execution.id}/complete`, user.token, { acknowledgeSimilarProof: true }),
    request('POST', `/executions/${t2.execution.id}/complete`, user.token, { acknowledgeSimilarProof: true })
  ])
  const statuses = [c1.status, c2.status].sort((a, b) => a - b)
  assert.deepEqual(statuses, [200, 409])
  const winner = c1.status === 200 ? c1 : c2
  const loser = c1.status === 409 ? c1 : c2
  assert.equal(loser.error.code, 'PROOF_DUPLICATE_EXACT')

  // Verify ONLY ONE reward was granted
  const g = await getGamification(user.token)
  assert.equal(Number(g.totalXp), winner.data.rewardsEarned.xp)
  assert.equal(Number(g.coinBalance), winner.data.rewardsEarned.coin)
})

test('per-user privacy scope: Account B is unaffected by Account A proof history and cannot leak details', async () => {
  const userA = await createAccount('privA')
  const userB = await createAccount('privB')
  const img = await makeSeededPng('cross-account-privacy-001', { width: 160, height: 120 })

  const tA = await createTaskAndStart(userA.token, 'Secret Task Of User A')
  assert.equal((await request('PUT', `/media/executions/${tA.execution.id}/proof`, userA.token, img, 'image/png')).status, 200)
  assert.equal((await request('POST', `/executions/${tA.execution.id}/complete`, userA.token)).status, 200)

  // Account B uploading the exact same image succeeds with VALID_PROOF (no cross-account blocking or leakage)
  const tB = await createTaskAndStart(userB.token, 'Task Of User B')
  const upB = await request('PUT', `/media/executions/${tB.execution.id}/proof`, userB.token, img, 'image/png')
  assert.equal(upB.status, 200)
  assert.equal(upB.data.integrity.status, 'VALID_PROOF')
  assert.equal((await request('POST', `/executions/${tB.execution.id}/complete`, userB.token)).status, 200)

  // Unauthenticated upload rejected 401
  assert.equal((await request('PUT', `/media/executions/${tB.execution.id}/proof`, null, img, 'image/png')).status, 401)
  // Cross-account upload rejected 404
  assert.equal((await request('PUT', `/media/executions/${tB.execution.id}/proof`, userA.token, img, 'image/png')).status, 404)
})
