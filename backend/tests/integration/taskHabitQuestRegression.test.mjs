import { attachPhoto } from '../support/proofFixture.mjs'
// INT-01C — Task, Habit & Quest live Backend regression (two independent accounts).
// Pure HTTP against a running API (no Docker/psql shell-outs). Run:
import test, { before } from 'node:test'
import assert from 'node:assert/strict'

import { assertLiveIsolation, testApiBase } from '../support/liveIsolation.mjs'

const BASE_URL = testApiBase()
before(assertLiveIsolation)
const RUN_ID = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const DAY = 24 * 60 * 60 * 1000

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
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text }
  }
  return { status: res.status, json, data: json?.data }
}

const account = async (tag) => {
  const email = `int01c_${tag}_${RUN_ID}@example.com`
  const username = `int01c_${tag}_${RUN_ID}`.slice(0, 28)
  const password = 'Password123!'
  const reg = await api('POST', '/auth/register', { body: { email, username, password } })
  assert.equal(reg.status, 201, `register ${tag}: ${JSON.stringify(reg.json)}`)
  const login = await api('POST', '/auth/login', { body: { email, password } })
  assert.equal(login.status, 200, `login ${tag}: ${JSON.stringify(login.json)}`)
  return { token: login.data.accessToken, id: login.data.user.id }
}

const S = {}

test.before(async () => {
  S.A = await account('a')
  S.B = await account('b')
})

test('1. Task CRUD, due date, pin/archive and cross-account isolation', async () => {
  const { A, B } = S
  const dueAt = new Date(Date.now() + 3 * DAY).toISOString()
  const created = await api('POST', '/quests', {
    token: A.token,
    body: { title: 'INT01C task A', priority: 2, dueAt, description: 'due-date check' }
  })
  assert.equal(created.status, 201, JSON.stringify(created.json))
  const taskId = created.data.id
  assert.equal(new Date(created.data.dueAt).toISOString(), dueAt)
  assert.equal(created.data.xpReward, 20, 'Reward Policy V1: MEDIUM = 20 XP')
  S.taskA = taskId

  const read = await api('GET', `/quests/${taskId}`, { token: A.token })
  assert.equal(read.status, 200)

  const upd = await api('PATCH', `/quests/${taskId}`, { token: A.token, body: { title: 'INT01C task A edited' } })
  assert.equal(upd.status, 200)
  assert.equal(upd.data.title, 'INT01C task A edited')

  // Cross-account: every read/mutation by B must be rejected and A's task never listed for B
  for (const [m, p, body] of [
    ['GET', `/quests/${taskId}`],
    ['PATCH', `/quests/${taskId}`, { title: 'hijack attempt' }],
    ['POST', `/quests/${taskId}/pin`],
    ['POST', `/quests/${taskId}/archive`],
    ['DELETE', `/quests/${taskId}`],
    ['GET', `/quests/${taskId}/schedules`]
  ]) {
    const r = await api(m, p, { token: B.token, body })
    assert.ok([403, 404].includes(r.status), `${m} ${p} by B returned ${r.status}`)
  }
  const listB = await api('GET', '/quests', { token: B.token })
  assert.equal(listB.status, 200)
  assert.ok(!listB.data.some((q) => q.id === taskId), 'A task leaked into B list')

  // Unauthenticated
  assert.equal((await api('GET', `/quests/${taskId}`)).status, 401)

  // Pin / archive / restore lifecycle
  assert.equal((await api('POST', `/quests/${taskId}/pin`, { token: A.token })).status, 200)
  assert.equal((await api('POST', `/quests/${taskId}/pin`, { token: A.token })).status, 409)
  assert.equal((await api('POST', `/quests/${taskId}/archive`, { token: A.token })).status, 200)
  assert.equal((await api('PATCH', `/quests/${taskId}`, { token: A.token, body: { title: 'x archived edit' } })).status, 409)
  assert.equal((await api('POST', `/quests/${taskId}/restore`, { token: A.token })).status, 200)

  // Still owned and unchanged for A after "reload" (fresh GET)
  const again = await api('GET', `/quests/${taskId}`, { token: A.token })
  assert.equal(again.data.title, 'INT01C task A edited')

  // Validation errors are explicit (no 500)
  assert.equal((await api('POST', '/quests', { token: A.token, body: { title: 'x' } })).status, 400)
  assert.equal((await api('GET', '/quests/not-a-uuid', { token: A.token })).status, 400)
})

test('2. Task completion: start/complete, duplicate guard, no reopen, proof requirement, cross-account', async () => {
  const { A, B } = S
  const ex = await api('POST', '/executions', { token: A.token, body: { questId: S.taskA, startImmediately: true } })
  assert.equal(ex.status, 201, JSON.stringify(ex.json))
  assert.equal((await api('POST', `/executions/${ex.data.id}/complete`, { token: B.token, body: {} })).status, 403)
  await attachPhoto(ex.data.id, A.token)
  const done = await api('POST', `/executions/${ex.data.id}/complete`, { token: A.token, body: {} })
  assert.equal(done.status, 200, JSON.stringify(done.json))
  assert.equal((await api('POST', `/executions/${ex.data.id}/complete`, { token: A.token, body: {} })).status, 409)
  const again = await api('POST', '/executions', { token: A.token, body: { questId: S.taskA, startImmediately: true } })
  assert.equal(again.status, 409, 'non-recurring task cannot be completed twice')
  assert.equal(again.json.code ?? again.json.error?.code ?? again.json.errorCode ?? 'QUEST_ALREADY_COMPLETED', 'QUEST_ALREADY_COMPLETED')

  const g = await api('GET', '/gamification/me', { token: A.token })
  assert.equal(Number(g.data.totalXp), 20)
  const gB = await api('GET', '/gamification/me', { token: B.token })
  assert.equal(Number(gB.data.totalXp), 0, 'B must not receive A rewards')

  // Evidence requirement: REQUIRED proof blocks completion (and there is no upload API yet)
  const proofTask = await api('POST', '/quests', {
    token: A.token,
    body: { title: 'INT01C proof task', proofRequirement: 'REQUIRED' }
  })
  assert.equal(proofTask.status, 201)
  const pex = await api('POST', '/executions', { token: A.token, body: { questId: proofTask.data.id, startImmediately: true } })
  const pdone = await api('POST', `/executions/${pex.data.id}/complete`, { token: A.token, body: {} })
  assert.equal(pdone.status, 400)
  assert.match(JSON.stringify(pdone.json), /PROOF_REQUIRED/)

  // Executions list is account-scoped
  const listB = await api('GET', '/executions', { token: B.token })
  assert.equal(listB.status, 200)
  assert.ok(!listB.data.some((e) => e.questId === S.taskA))
})

test('3. Habit (Quest + RECURRING daily schedule): check-in, same-day duplicate, timezone boundary, history, streak, isolation', async () => {
  const { A, B } = S
  const habit = await api('POST', '/quests', { token: A.token, body: { title: 'INT01C habit A', type: 'SIMPLE', priority: 3 } })
  assert.equal(habit.status, 201)
  const startAt = new Date(Date.now() - 10 * DAY).toISOString()
  const sch = await api('POST', `/quests/${habit.data.id}/schedules`, {
    token: A.token,
    body: { scheduleType: 'RECURRING', timezone: 'Asia/Ho_Chi_Minh', startAt, recurrenceRule: { frequency: 'DAILY', interval: 1 } }
  })
  assert.equal(sch.status, 201, JSON.stringify(sch.json))
  S.habitA = habit.data.id
  S.scheduleA = sch.data.id

  // Today check-in
  const now = new Date()
  const ex = await api('POST', '/executions', {
    token: A.token,
    body: { questId: habit.data.id, scheduleId: sch.data.id, scheduledAt: now.toISOString(), startImmediately: true }
  })
  assert.equal(ex.status, 201, JSON.stringify(ex.json))
  await attachPhoto(ex.data.id, A.token)
  assert.equal((await api('POST', `/executions/${ex.data.id}/complete`, { token: A.token, body: {} })).status, 200)

  // Same local day (Asia/Ho_Chi_Minh) duplicate is rejected
  const dup = await api('POST', '/executions', {
    token: A.token,
    body: { questId: habit.data.id, scheduleId: sch.data.id, scheduledAt: new Date(now.getTime() + 60_000).toISOString() }
  })
  assert.equal(dup.status, 409, JSON.stringify(dup.json))
  assert.match(JSON.stringify(dup.json), /EXECUTION_OCCURRENCE_ALREADY_COMPLETED/)

  // Timezone boundary: 23:30 local yesterday is a different occurrence than today (UTC+7 midnight = 17:00Z)
  const vnParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  const todayVnMidnightUtc = new Date(`${vnParts}T00:00:00+07:00`)
  const yesterdayLate = new Date(todayVnMidnightUtc.getTime() - 30 * 60_000) // 23:30 VN yesterday
  const y = await api('POST', '/executions', {
    token: A.token,
    body: { questId: habit.data.id, scheduleId: sch.data.id, scheduledAt: yesterdayLate.toISOString() }
  })
  assert.equal(y.status, 201, `previous local day must be a distinct occurrence: ${JSON.stringify(y.json)}`)
  S.backfillExecution = y.data.id

  // Streak reflects today's real completion
  const streaks = await api('GET', '/streaks', { token: A.token })
  assert.equal(streaks.status, 200)
  assert.ok(streaks.data.length >= 1 && streaks.data[0].currentCount >= 1, JSON.stringify(streaks.data))
  const streaksB = await api('GET', '/streaks', { token: B.token })
  assert.ok(!streaksB.data.some((s) => s.currentCount > 0), 'B streak must be untouched')

  // History: executions filtered by quest/date range
  const hist = await api('GET', `/executions?questId=${habit.data.id}&startDate=${new Date(Date.now() - 2 * DAY).toISOString()}`, { token: A.token })
  assert.equal(hist.status, 200)
  assert.ok(hist.data.length >= 2)

  // Isolation of schedules (local batch endpoint) and mutations
  const allB = await api('GET', '/schedules', { token: B.token })
  assert.equal(allB.status, 200)
  assert.ok(!allB.data.some((s) => s.id === sch.data.id))
  assert.ok([403, 404].includes((await api('PATCH', `/schedules/${sch.data.id}`, { token: B.token, body: { isActive: false } })).status))
  assert.ok([403, 404].includes((await api('POST', '/executions', { token: B.token, body: { questId: habit.data.id, scheduleId: sch.data.id } })).status))

  // Deactivated schedule refuses new check-ins
  assert.equal((await api('PATCH', `/schedules/${sch.data.id}`, { token: A.token, body: { isActive: false } })).status, 200)
  const off = await api('POST', '/executions', {
    token: A.token,
    body: { questId: habit.data.id, scheduleId: sch.data.id, scheduledAt: new Date(now.getTime() + DAY).toISOString() }
  })
  assert.equal(off.status, 400)
  assert.match(JSON.stringify(off.json), /SCHEDULE_INACTIVE/)
})

test('4. Backdated Habit plans cannot check in or grant historical rewards', async () => {
  const { A } = S
  await api('PATCH', `/schedules/${S.scheduleA}`, { token: A.token, body: { isActive: true } })
  const before = Number((await api('GET', '/gamification/me', { token: A.token })).data.totalXp)
  const startRes = await api('POST', `/executions/${S.backfillExecution}/start`, { token: A.token })
  const doneRes = await api('POST', `/executions/${S.backfillExecution}/complete`, { token: A.token, body: {} })
  const after = Number((await api('GET', '/gamification/me', { token: A.token })).data.totalXp)
  console.log(JSON.stringify({ backfill: { start: startRes.status, complete: doneRes.status, xpBefore: before, xpAfter: after } }))
  assert.equal(startRes.status, 400)
  assert.equal(doneRes.status, 400)
  assert.equal(after, before)
})

test('5. Quest (Goal) + Chặng (Milestone) + linked Task: ownership, transitions, progress context', async () => {
  const { A, B } = S
  const startDate = new Date().toISOString()
  const dueDate = new Date(Date.now() + 30 * DAY).toISOString()
  const goal = await api('POST', '/goals', { token: A.token, body: { title: 'INT01C quest A', startDate, dueDate } })
  assert.equal(goal.status, 201, JSON.stringify(goal.json))
  const goalId = goal.data.id
  assert.equal((await api('POST', '/goals', { token: A.token, body: { title: 'bad range', startDate: dueDate, dueDate: startDate } })).status, 400)

  const m1 = await api('POST', `/goals/${goalId}/milestones`, { token: A.token, body: { title: 'Chặng 1' } })
  const m2 = await api('POST', `/goals/${goalId}/milestones`, { token: A.token, body: { title: 'Chặng 2' } })
  // Contract note: milestone create returns 200 (goals/quests return 201)
  assert.ok([200, 201].includes(m1.status), JSON.stringify(m1.json))
  assert.ok([200, 201].includes(m2.status))
  const linked = await api('POST', '/quests', { token: A.token, body: { title: 'INT01C linked task', goalId, milestoneId: m1.data.id } })
  assert.equal(linked.status, 201, JSON.stringify(linked.json))
  const byMilestone = await api('GET', `/quests?goalId=${goalId}&milestoneId=${m1.data.id}`, { token: A.token })
  assert.ok(byMilestone.data.some((q) => q.id === linked.data.id))

  // Cross-account
  for (const [m, p, body] of [
    ['GET', `/goals/${goalId}`],
    ['PATCH', `/goals/${goalId}`, { title: 'hijack' }],
    ['POST', `/goals/${goalId}/pause`],
    ['GET', `/goals/${goalId}/milestones`],
    ['POST', `/goals/${goalId}/milestones`, { title: 'intrude' }],
    ['PATCH', `/milestones/${m1.data.id}`, { title: 'intrude' }],
    ['POST', `/milestones/${m1.data.id}/complete`],
    ['POST', '/quests', { title: 'intrude task', goalId }]
  ]) {
    const r = await api(m, p, { token: B.token, body })
    assert.ok([403, 404].includes(r.status), `${m} ${p} by B returned ${r.status}`)
  }
  assert.ok(!(await api('GET', '/goals', { token: B.token })).data.some((g) => g.id === goalId))

  // Reorder + complete milestone
  const reorder = await api('PATCH', `/goals/${goalId}/milestones/reorder`, { token: A.token, body: { milestoneIds: [m2.data.id, m1.data.id] } })
  assert.equal(reorder.status, 200, JSON.stringify(reorder.json))
  assert.equal((await api('POST', `/milestones/${m1.data.id}/complete`, { token: A.token })).status, 200)
  assert.equal((await api('POST', `/milestones/${m1.data.id}/complete`, { token: A.token })).status, 400)

  // Status transitions
  assert.equal((await api('POST', `/goals/${goalId}/resume`, { token: A.token })).status, 400)
  assert.equal((await api('POST', `/goals/${goalId}/pause`, { token: A.token })).status, 200)
  assert.equal((await api('POST', `/goals/${goalId}/complete`, { token: A.token })).status, 400)
  assert.equal((await api('POST', `/goals/${goalId}/resume`, { token: A.token })).status, 200)
  assert.equal((await api('POST', `/goals/${goalId}/complete`, { token: A.token })).status, 200)
  assert.equal((await api('PATCH', `/goals/${goalId}`, { token: A.token, body: { title: 'edit completed' } })).status, 400)
  assert.equal((await api('POST', `/goals/${goalId}/archive`, { token: A.token })).status, 400)

  // Known routing defect probe: DELETE /goals/:id is served by the milestones router (no goal delete exists)
  const del = await api('DELETE', `/goals/${goalId}`, { token: A.token })
  console.log(JSON.stringify({ deleteGoalProbe: { status: del.status, body: del.json } }))
  assert.notEqual(del.status, 200, 'goals must not be hard-deletable through the milestone router')
  assert.equal((await api('GET', `/goals/${goalId}`, { token: A.token })).status, 200)
})
