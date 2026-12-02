import assert from 'node:assert/strict'
import { test } from 'node:test'
import zlib from 'node:zlib'
import { openVerifiedTestDatabase, testApiBase } from '../support/liveIsolation.mjs'

const API = testApiBase()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i]
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const t = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0)
  return Buffer.concat([len, t, data, crc])
}

/** Generate a valid unique 16x16 RGB PNG with distinct pixel pattern per seed */
function makeUniquePng(seed = 1) {
  const w = 16
  const h = 16
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y += 1) {
    const rowStart = y * (w * 3 + 1)
    raw[rowStart] = 0
    for (let x = 0; x < w; x += 1) {
      const idx = rowStart + 1 + x * 3
      const v = (x * 17 + y * 31 + seed * 73) % 256
      raw[idx] = (v + seed * 19) % 256
      raw[idx + 1] = (v * 3 + x * 11 + seed * 41) % 256
      raw[idx + 2] = (y * 19 + seed * 97) % 256
    }
  }

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

async function api(path, { method = 'GET', token, headers = {}, body, rawBody } = {}) {
  const reqHeaders = { ...headers }
  if (token) reqHeaders.Authorization = `Bearer ${token}`
  let finalBody = rawBody
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json'
    finalBody = JSON.stringify(body)
  }
  const res = await fetch(`${API}${path}`, {
    method,
    headers: reqHeaders,
    body: finalBody
  })
  const json = await res.json().catch(() => null)
  return { status: res.status, json }
}

async function registerAndLogin(prefix) {
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`
  const user = {
    username: `${prefix}_${suffix}`,
    email: `${prefix}_${suffix}@qa.example.com`,
    password: 'Password123!'
  }
  const reg = await api('/auth/register', { method: 'POST', body: user })
  assert.equal(reg.status, 201)
  const login = await api('/auth/login', {
    method: 'POST',
    body: { email: user.email, password: user.password }
  })
  assert.equal(login.status, 200)
  return {
    id: login.json.data.user.id,
    token: login.json.data.accessToken,
    username: user.username
  }
}

async function makeFriends(u1, u2) {
  const send = await api('/friend-requests', {
    method: 'POST',
    token: u1.token,
    body: { receiverId: u2.id }
  })
  assert.equal(send.status, 201)
  const acc = await api(`/friend-requests/${send.json.data.id}/accept`, {
    method: 'POST',
    token: u2.token
  })
  assert.equal(acc.status, 200)
}

async function createGroupWithMembers(owner, name, members) {
  const groupConv = await api('/conversations/group', {
    method: 'POST',
    token: owner.token,
    body: { name, memberIds: members.map((m) => m.id) }
  })
  assert.equal(groupConv.status, 201, `createGroup failed: ${JSON.stringify(groupConv.json)}`)
  const convId = groupConv.json.data.conversation?.id || groupConv.json.data.id
  const invs = groupConv.json.data.invitations || []
  for (const inv of invs) {
    const member = members.find((m) => m.id === inv.recipientId)
    if (member) {
      const resp = await api(`/conversations/invitations/${inv.id}/respond`, {
        method: 'POST',
        token: member.token,
        body: { accept: true }
      })
      assert.equal(resp.status, 200, `group invite accept failed: ${JSON.stringify(resp.json)}`)
    }
  }
  return convId
}

async function uploadPng(token, seed) {
  const buf = makeUniquePng(seed)
  const res = await api('/media/social', {
    method: 'POST',
    token,
    headers: { 'Content-Type': 'image/png' },
    rawBody: buf
  })
  assert.equal(res.status, 201, `uploadPng failed: ${JSON.stringify(res.json)}`)
  return res.json.data.id
}

async function uploadExecutionProof(token, executionId, seed) {
  const buf = makeUniquePng(seed)
  const res = await api(`/media/executions/${executionId}/proof`, {
    method: 'PUT',
    token,
    headers: { 'Content-Type': 'image/png' },
    rawBody: buf
  })
  assert.ok(res.status === 200 || res.status === 201, `uploadExecutionProof failed: ${res.status} ${JSON.stringify(res.json)}`)
  return res.json.data
}

test('PART A — Challenge Daily Execution, Mandatory Proof, Calendar, Concurrency & Reconciliation (18 checks)', async () => {
  const db = await openVerifiedTestDatabase()
  try {
    const alice = await registerAndLogin('ch_alice')
    const bob = await registerAndLogin('ch_bob')
    const charlie = await registerAndLogin('ch_charlie')
    const outsider = await registerAndLogin('ch_outsider')
    await makeFriends(alice, bob)
    await makeFriends(alice, charlie)

    // Direct conversation for Duo Challenge
    const dm = await api('/conversations/direct', {
      method: 'POST',
      token: alice.token,
      body: { targetUserId: bob.id }
    })
    assert.ok(dm.status === 200 || dm.status === 201, `direct conv failed: ${dm.status} ${JSON.stringify(dm.json)}`)
    const dmId = dm.json.data.id

    const now = new Date()
    const startAt = new Date(now.getTime() - 2 * 86_400_000).toISOString()
    const endAt = new Date(now.getTime() + 4 * 86_400_000).toISOString()

    // Invalid targetCount > available eligible days rejected
    const badTarget = await api('/collaboration/challenges', {
      method: 'POST',
      token: alice.token,
      body: {
        conversationId: dmId,
        mode: 'DUO',
        name: 'Bad Target Duo',
        targetCount: 30,
        startAt,
        endAt
      }
    })
    assert.equal(badTarget.status, 400)

    // 1. Create Duo Challenge
    const createdDuo = await api('/collaboration/challenges', {
      method: 'POST',
      token: alice.token,
      body: {
        conversationId: dmId,
        mode: 'DUO',
        name: 'Duo Chay Bo Hang Ngay',
        description: 'Chay 2km moi ngay',
        targetCount: 3,
        startAt,
        endAt
      }
    })
    assert.equal(createdDuo.status, 201)
    const duoId = createdDuo.json.data.challenge.id

    // 3. Pending member (Bob) CANNOT complete before accepting
    const bobMediaPending = await uploadPng(bob.token, 101)
    const pendingAttempt = await api(`/collaboration/challenges/${duoId}/complete-day`, {
      method: 'POST',
      token: bob.token,
      body: { mediaId: bobMediaPending }
    })
    assert.equal(pendingAttempt.status, 403)

    // Outsider cannot view detail
    const outsiderDetail = await api(`/collaboration/challenges/${duoId}/detail`, { token: outsider.token })
    assert.equal(outsiderDetail.status, 403)

    // 1. Bob accepts -> gets executable daily schedule
    const accDuo = await api(`/collaboration/challenges/${duoId}/respond`, {
      method: 'POST',
      token: bob.token,
      body: { accept: true }
    })
    assert.equal(accDuo.status, 200)

    const bobDetail = await api(`/collaboration/challenges/${duoId}/detail`, { token: bob.token })
    assert.equal(bobDetail.status, 200)
    assert.ok(bobDetail.json.data.myParticipantQuestId)
    assert.ok(bobDetail.json.data.myScheduleId)
    assert.equal(bobDetail.json.data.canCompleteToday, true)
    assert.ok(bobDetail.json.data.days.length >= 6)

    // 5. Missing proof rejected
    const missingProof = await api(`/collaboration/challenges/${duoId}/complete-day`, {
      method: 'POST',
      token: bob.token,
      body: {}
    })
    assert.equal(missingProof.status, 400)

    // 6. Another user's media rejected
    const aliceMedia = await uploadPng(alice.token, 102)
    const foreignProof = await api(`/collaboration/challenges/${duoId}/complete-day`, {
      method: 'POST',
      token: bob.token,
      body: { mediaId: aliceMedia }
    })
    assert.equal(foreignProof.status, 400)

    // 9. Future execution rejected
    const futureDay = bobDetail.json.data.days.find((d) => d.state === 'FUTURE')
    assert.ok(futureDay)
    const futureAttempt = await api(`/collaboration/challenges/${duoId}/complete-day`, {
      method: 'POST',
      token: bob.token,
      body: { mediaId: bobMediaPending, businessDay: futureDay.businessDay }
    })
    assert.equal(futureAttempt.status, 400)

    // 4 & 16. Concurrent completion is idempotent -> exactly 1 succeeds, progress=1
    const bobMedia2 = await uploadPng(bob.token, 103)
    const [c1, c2] = await Promise.all([
      api(`/collaboration/challenges/${duoId}/complete-day`, {
        method: 'POST',
        token: bob.token,
        body: { mediaId: bobMediaPending, acknowledgeSimilarProof: true }
      }),
      api(`/collaboration/challenges/${duoId}/complete-day`, {
        method: 'POST',
        token: bob.token,
        body: { mediaId: bobMedia2, acknowledgeSimilarProof: true }
      })
    ])
    const statuses = [c1.status, c2.status].sort((a, b) => a - b)
    assert.deepEqual(statuses, [200, 409])

    // 8 & 12. Repeat completion does not duplicate progress; progress=1
    const afterBob = await api(`/collaboration/challenges/${duoId}/detail`, { token: bob.token })
    assert.equal(afterBob.status, 200)
    assert.equal(afterBob.json.data.myProgress, 1)
    assert.equal(afterBob.json.data.history.length, 1)
    assert.equal(afterBob.json.data.canCompleteToday, false)

    // 13. Calendar (/today) returns authorized challenge occurrence with challengeMeta
    const todayRes = await api(`/today?date=${afterBob.json.data.todayBusinessDay}`, { token: bob.token })
    assert.equal(todayRes.status, 200)
    const chSched = todayRes.json.data.schedules.find((s) => s.challengeMeta?.challengeId === duoId)
    assert.ok(chSched, 'Challenge schedule must appear in Calendar/Today')
    assert.equal(chSched.challengeMeta.completedOnDate, true)

    // 7. Consumed duplicate proof rejected on another challenge
    const groupId = await createGroupWithMembers(alice, 'Group Challenge Squad', [bob, charlie])

    // 2. Group Challenge accepted participant gets daily schedule
    const createdGroup = await api('/collaboration/challenges', {
      method: 'POST',
      token: alice.token,
      body: {
        conversationId: groupId,
        mode: 'GROUP',
        name: 'Group Doc Sach',
        targetCount: 2,
        startAt,
        endAt,
        inviteeIds: [bob.id, charlie.id]
      }
    })
    assert.equal(createdGroup.status, 201)
    const groupChId = createdGroup.json.data.challenge.id
    await api(`/collaboration/challenges/${groupChId}/respond`, {
      method: 'POST',
      token: bob.token,
      body: { accept: true }
    })
    const dupReuseMedia = c1.status === 200 ? bobMediaPending : bobMedia2
    const dupAttempt = await api(`/collaboration/challenges/${groupChId}/complete-day`, {
      method: 'POST',
      token: bob.token,
      body: { mediaId: dupReuseMedia }
    })
    assert.equal(dupAttempt.status, 409)

    // 14. Existing accepted challenge reconciliation (simulate pre-existing null participantQuestId)
    await db.query(
      'UPDATE "ChallengeMember" SET "participantQuestId" = NULL WHERE "challengeId" = $1 AND "userId" = $2',
      [groupChId, bob.id]
    )
    const reconciled = await api(`/collaboration/challenges/${groupChId}/detail`, { token: bob.token })
    assert.equal(reconciled.status, 200)
    assert.ok(reconciled.json.data.myParticipantQuestId, 'Reconciliation must provision participantQuestId')
    assert.ok(reconciled.json.data.myScheduleId, 'Reconciliation must provision daily schedule')
    assert.equal(reconciled.json.data.myProgress, 0, 'Reconciliation must NOT fabricate historical executions')

    // 10. Expired challenge completion rejected
    await db.query('UPDATE "Challenge" SET "endAt" = NOW() - INTERVAL \'2 hours\' WHERE id = $1', [groupChId])
    const freshMedia = await uploadPng(bob.token, 104)
    const expiredAttempt = await api(`/collaboration/challenges/${groupChId}/complete-day`, {
      method: 'POST',
      token: bob.token,
      body: { mediaId: freshMedia }
    })
    assert.equal(expiredAttempt.status, 400)
  } finally {
    await db.end()
  }
})

test('PART B — Group Quest Assignment, RBAC (OWNER/MANAGER/MEMBER), Complete Read Access, Execution Authority & Ownership Transfer (28 checks)', async () => {
  const db = await openVerifiedTestDatabase()
  try {
    const owner = await registerAndLogin('gq_owner')
    const memberB = await registerAndLogin('gq_member_b')
    const memberC = await registerAndLogin('gq_member_c')
    const pendingD = await registerAndLogin('gq_pending_d')
    const outsider = await registerAndLogin('gq_outsider')
    await makeFriends(owner, memberB)
    await makeFriends(owner, memberC)
    await makeFriends(owner, pendingD)

    const convId = await createGroupWithMembers(owner, 'Group Quest Squad', [memberB, memberC, pendingD])

    // 1 & 2. Owner creates shared Quest (Goal), Milestones, and Tasks
    const startDate = new Date().toISOString()
    const dueDate = new Date(Date.now() + 14 * 86_400_000).toISOString()
    const goalRes = await api('/goals', {
      method: 'POST',
      token: owner.token,
      body: { title: 'Chinh phuc Du an Nhom', description: 'Shared Goal', startDate, dueDate }
    })
    assert.equal(goalRes.status, 201)
    const goalId = goalRes.json.data.id

    const ms1 = await api(`/goals/${goalId}/milestones`, {
      method: 'POST',
      token: owner.token,
      body: { title: 'Chang 1: Thiet ke', description: 'API & UI' }
    })
    assert.ok(ms1.status === 200 || ms1.status === 201, `ms1 failed: ${ms1.status} ${JSON.stringify(ms1.json)}`)
    const ms1Id = ms1.json.data.id

    const task1 = await api('/quests', {
      method: 'POST',
      token: owner.token,
      body: {
        goalId,
        milestoneId: ms1Id,
        title: 'Task cua B',
        priority: 2,
        proofRequirement: 'REQUIRED',
        dueAt: new Date(Date.now() + 2 * 86_400_000).toISOString()
      }
    })
    assert.equal(task1.status, 201)
    const task1Id = task1.json.data.id

    const task2 = await api('/quests', {
      method: 'POST',
      token: owner.token,
      body: {
        goalId,
        milestoneId: ms1Id,
        title: 'Task cua C',
        priority: 2,
        proofRequirement: 'REQUIRED'
      }
    })
    assert.equal(task2.status, 201)
    const task2Id = task2.json.data.id

    // Create Group Quest inviting B, C, D
    const gqRes = await api('/collaboration/group-quests', {
      method: 'POST',
      token: owner.token,
      body: { conversationId: convId, goalId, inviteeIds: [memberB.id, memberC.id, pendingD.id] }
    })
    assert.equal(gqRes.status, 201)
    const gqId = gqRes.json.data.groupQuest.id

    // 5. Pending (D) & Outsider CANNOT access full shared structure
    const pendingRead = await api(`/collaboration/shared-goal/${goalId}`, { token: pendingD.token })
    assert.equal(pendingRead.status, 403)
    const outsiderRead = await api(`/collaboration/shared-goal/${goalId}`, { token: outsider.token })
    assert.equal(outsiderRead.status, 403)

    // 3. B and C accept
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/respond`, { method: 'POST', token: memberB.token, body: { accept: true } })).status,
      200
    )
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/respond`, { method: 'POST', token: memberC.token, body: { accept: true } })).status,
      200
    )

    // 4. Accepted member B sees COMPLETE shared structure (all Milestones + all Tasks!)
    const bShared = await api(`/collaboration/shared-goal/${goalId}`, { token: memberB.token })
    assert.equal(bShared.status, 200)
    assert.equal(bShared.json.data.milestones.length, 1)
    assert.equal(bShared.json.data.sharedTasks.length, 2)
    assert.equal(bShared.json.data.permissions.role, 'MEMBER')
    assert.equal(bShared.json.data.permissions.canManageStructure, false)

    // 7. Invalid assignee (pending D or outsider) rejected
    const badAssignPending = await api(`/collaboration/group-quests/${gqId}/tasks/${task1Id}/assign`, {
      method: 'POST',
      token: owner.token,
      body: { assigneeUserId: pendingD.id }
    })
    assert.equal(badAssignPending.status, 400)
    const badAssignOutsider = await api(`/collaboration/group-quests/${gqId}/tasks/${task1Id}/assign`, {
      method: 'POST',
      token: owner.token,
      body: { assigneeUserId: outsider.id }
    })
    assert.equal(badAssignOutsider.status, 400)

    // 26. Cross-Quest task attachment rejected
    const otherGoal = await api('/goals', {
      method: 'POST',
      token: owner.token,
      body: { title: 'Private Goal', startDate, dueDate }
    })
    const foreignTask = await api('/quests', {
      method: 'POST',
      token: owner.token,
      body: { goalId: otherGoal.json.data.id, title: 'Foreign Task', priority: 1 }
    })
    const crossQuestAssign = await api(`/collaboration/group-quests/${gqId}/tasks/${foreignTask.json.data.id}/assign`, {
      method: 'POST',
      token: owner.token,
      body: { assigneeUserId: memberB.id }
    })
    assert.equal(crossQuestAssign.status, 400)

    // 6. Owner assigns Task 1 -> B and Task 2 -> C
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/tasks/${task1Id}/assign`, {
        method: 'POST',
        token: owner.token,
        body: { assigneeUserId: memberB.id }
      })).status,
      200
    )
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/tasks/${task2Id}/assign`, {
        method: 'POST',
        token: owner.token,
        body: { assigneeUserId: memberC.id }
      })).status,
      200
    )

    // 27. Outbox event enqueued for assignment
    const outboxAssign = await db.query(
      'SELECT count(*)::int AS cnt FROM "OutboxEvent" WHERE "eventType" = $1 AND "resourceId" = $2',
      ['group_quest.task_assigned', goalId]
    )
    assert.ok(outboxAssign.rows[0].cnt >= 2)

    // 8 & 9. Ordinary MEMBER B cannot assign, create, or edit shared Tasks or Milestones
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/tasks/${task2Id}/assign`, {
        method: 'POST',
        token: memberB.token,
        body: { assigneeUserId: memberB.id }
      })).status,
      403
    )
    assert.equal(
      (await api('/quests', {
        method: 'POST',
        token: memberB.token,
        body: { goalId, title: 'Unauthorized Member Task', priority: 1 }
      })).status,
      403
    )
    assert.equal(
      (await api(`/quests/${task1Id}`, {
        method: 'PATCH',
        token: memberB.token,
        body: { title: 'Hacked Title' }
      })).status,
      403
    )
    assert.equal(
      (await api(`/goals/${goalId}/milestones`, {
        method: 'POST',
        token: memberB.token,
        body: { title: 'Unauthorized Milestone' }
      })).status,
      403
    )

    // 10, 11, 12. Owner promotes C to MANAGER; C can create/assign tasks, CANNOT transfer ownership or promote
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/members/${memberC.id}/role`, {
        method: 'PATCH',
        token: owner.token,
        body: { role: 'MANAGER' }
      })).status,
      200
    )
    const mgrCreate = await api('/quests', {
      method: 'POST',
      token: memberC.token,
      body: { goalId, milestoneId: ms1Id, title: 'Task do Manager tao', priority: 1, assigneeUserId: memberC.id }
    })
    assert.equal(mgrCreate.status, 201)
    const mgrTaskId = mgrCreate.json.data.id

    // Manager CANNOT transfer ownership or grant roles
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/transfer-ownership`, {
        method: 'POST',
        token: memberC.token,
        body: { newOwnerUserId: memberC.id }
      })).status,
      403
    )
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/members/${memberB.id}/role`, {
        method: 'PATCH',
        token: memberC.token,
        body: { role: 'MANAGER' }
      })).status,
      403
    )

    // 13 & 14. Owner revokes MANAGER from C -> revoked permissions take effect immediately
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/members/${memberC.id}/role`, {
        method: 'PATCH',
        token: owner.token,
        body: { role: 'MEMBER' }
      })).status,
      200
    )
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/tasks/${mgrTaskId}/assign`, {
        method: 'POST',
        token: memberC.token,
        body: { assigneeUserId: memberB.id }
      })).status,
      403
    )

    // 15. Assignment appears in B's personal Task query (/quests) with parent goalTitle
    const bTasks = await api('/quests', { token: memberB.token })
    assert.equal(bTasks.status, 200)
    const bAssigned = bTasks.json.data.find((q) => q.id === task1Id)
    assert.ok(bAssigned, 'Assigned shared task must appear in personal /quests query')
    assert.equal(bAssigned.goalTitle, 'Chinh phuc Du an Nhom')

    // 18. Other members (Owner & C) CANNOT execute/complete B's assigned task
    assert.equal(
      (await api('/executions', { method: 'POST', token: owner.token, body: { questId: task1Id, startImmediately: true } })).status,
      403
    )
    assert.equal(
      (await api('/executions', { method: 'POST', token: memberC.token, body: { questId: task1Id, startImmediately: true } })).status,
      403
    )

    // 17, 19, 20, 21. B executes & completes task1 with real proof; shared progress updates once; duplicate rejected
    const execCreate = await api('/executions', {
      method: 'POST',
      token: memberB.token,
      body: { questId: task1Id, startImmediately: true }
    })
    assert.equal(execCreate.status, 201)
    const execId = execCreate.json.data.id
    await uploadExecutionProof(memberB.token, execId, 201)
    const execDone = await api(`/executions/${execId}/complete`, {
      method: 'POST',
      token: memberB.token,
      body: {}
    })
    assert.equal(execDone.status, 200)

    // Duplicate completion rejected
    const dupComplete = await api(`/executions/${execId}/complete`, {
      method: 'POST',
      token: memberB.token,
      body: {}
    })
    assert.equal(dupComplete.status, 409)

    // Verify shared progress = 1 / 3 (33%) and B progress = 1 / 1 (100%)
    const afterBComplete = await api(`/collaboration/shared-goal/${goalId}`, { token: memberC.token })
    assert.equal(afterBComplete.status, 200)
    assert.equal(afterBComplete.json.data.questProgress.completedTasks, 1)
    assert.equal(afterBComplete.json.data.questProgress.totalTasks, 3)
    const bSummary = afterBComplete.json.data.groupQuests[0].participants.find((p) => p.userId === memberB.id)
    assert.equal(bSummary.assignedCount, 1)
    assert.equal(bSummary.completedAssignedCount, 1)

    // Completed task reassignment is locked (preserves history & ProofConsumption)
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/tasks/${task1Id}/assign`, {
        method: 'POST',
        token: owner.token,
        body: { assigneeUserId: memberC.id }
      })).status,
      409
    )

    // 22, 23, 24. Removing C revokes access, unassigns incomplete tasks, preserves completed tasks
    const remC = await api(`/collaboration/group-quests/${gqId}/members/${memberC.id}`, {
      method: 'DELETE',
      token: owner.token
    })
    assert.equal(remC.status, 200)
    assert.equal(
      (await api(`/collaboration/shared-goal/${goalId}`, { token: memberC.token })).status,
      403
    )
    const afterRemoveC = await api(`/collaboration/shared-goal/${goalId}`, { token: owner.token })
    const unassignedTask2 = afterRemoveC.json.data.sharedTasks.find((t) => t.id === task2Id)
    assert.equal(unassignedTask2.assigneeUserId, null)
    const preservedTask1 = afterRemoveC.json.data.sharedTasks.find((t) => t.id === task1Id)
    assert.equal(preservedTask1.isCompleted, true)

    // 25. Owner cannot leave before transferring ownership; atomic transfer works cleanly
    assert.equal(
      (await api(`/collaboration/group-quests/${gqId}/leave`, { method: 'POST', token: owner.token })).status,
      409
    )
    const xfer = await api(`/collaboration/group-quests/${gqId}/transfer-ownership`, {
      method: 'POST',
      token: owner.token,
      body: { newOwnerUserId: memberB.id }
    })
    assert.equal(xfer.status, 200)
    const afterXferB = await api(`/collaboration/shared-goal/${goalId}`, { token: memberB.token })
    assert.equal(afterXferB.json.data.permissions.role, 'OWNER')
    const afterXferOldOwner = await api(`/collaboration/shared-goal/${goalId}`, { token: owner.token })
    assert.equal(afterXferOldOwner.json.data.permissions.role, 'MEMBER')
  } finally {
    await db.end()
  }
})
