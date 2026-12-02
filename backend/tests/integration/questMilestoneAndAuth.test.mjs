import { attachPhoto } from '../support/proofFixture.mjs'
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'

import { assertLiveIsolation, testApiBase } from '../support/liveIsolation.mjs'

const BASE_URL = testApiBase()
before(assertLiveIsolation)
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'int01a1b_test_access_secret_32chars'

const api = async (method, path, { token, body, headers: extra } = {}) => {
  const headers = { ...(extra || {}) }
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
  return { status: res.status, headers: res.headers, json }
}

const state = {
  userA: null,
  userB: null,
  tokenA: null,
  refreshA: null,
  tokenB: null,
  goalA: null,
  milestoneA: null,
  goalB: null,
  milestoneB: null,
  linkedQuestA: null,
  standaloneQuestA: null
}

test('1. Healthcheck & CORS availability', async () => {
  const health = await api('GET', '/health')
  assert.equal(health.status, 200)
  assert.equal(health.json.success, true)
  assert.equal(health.json.data.status, 'ok')
  assert.equal(health.json.data.database, 'connected')
  assert.equal(JSON.stringify(health.json).includes('postgresql://'), false)

  const allow = await api('OPTIONS', '/health', { headers: { Origin: 'http://localhost:5173' } })
  assert.equal(allow.status, 204)
  assert.equal(allow.headers.get('access-control-allow-origin'), 'http://localhost:5173')

  const deny = await api('OPTIONS', '/health', { headers: { Origin: 'https://evil.example' } })
  assert.equal(deny.status, 403)
  assert.equal(deny.headers.get('access-control-allow-origin'), null)
})

test('2. Auth integration regression (register, duplicate, login, refresh, logout, tokens, admin guard)', async () => {
  const regA = await api('POST', '/auth/register', {
    body: { email: 'int01a1b.a@example.com', username: 'int01a1b_user_a', password: 'Password123!' }
  })
  assert.equal(regA.status, 201)
  state.userA = regA.json.data

  const regB = await api('POST', '/auth/register', {
    body: { email: 'int01a1b.b@example.com', username: 'int01a1b_user_b', password: 'Password123!' }
  })
  assert.equal(regB.status, 201)
  state.userB = regB.json.data

  const dup = await api('POST', '/auth/register', {
    body: { email: 'int01a1b.a@example.com', username: 'int01a1b_dup', password: 'Password123!' }
  })
  assert.equal(dup.status, 409)
  assert.equal(dup.json.error.code, 'EMAIL_ALREADY_EXISTS')

  const badLogin = await api('POST', '/auth/login', {
    body: { email: 'int01a1b.a@example.com', password: 'WrongPassword!' }
  })
  assert.equal(badLogin.status, 401)
  assert.equal(badLogin.json.error.code, 'INVALID_CREDENTIALS')

  const loginA = await api('POST', '/auth/login', {
    body: { email: 'int01a1b.a@example.com', password: 'Password123!' }
  })
  assert.equal(loginA.status, 200)
  state.tokenA = loginA.json.data.accessToken
  state.refreshA = loginA.json.data.refreshToken

  const loginB = await api('POST', '/auth/login', {
    body: { email: 'int01a1b.b@example.com', password: 'Password123!' }
  })
  assert.equal(loginB.status, 200)
  state.tokenB = loginB.json.data.accessToken

  // Missing / Invalid / Expired tokens
  const noTok = await api('GET', '/users/me')
  assert.equal(noTok.status, 401)

  const badTok = await api('GET', '/users/me', { token: 'invalid.jwt.token' })
  assert.equal(badTok.status, 401)
  assert.equal(badTok.json.error.code, 'INVALID_TOKEN')

  const expTok = jwt.sign(
    { sub: state.userA.id, email: state.userA.email, username: state.userA.username, status: 'ACTIVE' },
    ACCESS_SECRET,
    { expiresIn: -10 }
  )
  const expRes = await api('GET', '/users/me', { token: expTok })
  assert.equal(expRes.status, 401)
  assert.equal(expRes.json.error.code, 'TOKEN_EXPIRED')

  // Valid token + Refresh
  const me = await api('GET', '/users/me', { token: state.tokenA })
  assert.equal(me.status, 200)
  assert.equal(me.json.data.id, state.userA.id)

  const refreshed = await api('POST', '/auth/refresh', { body: { refreshToken: state.refreshA } })
  assert.equal(refreshed.status, 200)
  assert.ok(refreshed.json.data.accessToken)
  state.tokenA = refreshed.json.data.accessToken

  // Logout & session revocation
  const loginA2 = await api('POST', '/auth/login', {
    body: { email: 'int01a1b.a@example.com', password: 'Password123!' }
  })
  assert.equal(loginA2.status, 200)
  const logout = await api('POST', '/auth/logout', {
    token: loginA2.json.data.accessToken,
    body: { refreshToken: loginA2.json.data.refreshToken }
  })
  assert.equal(logout.status, 200)

  const refreshRevoked = await api('POST', '/auth/refresh', {
    body: { refreshToken: loginA2.json.data.refreshToken }
  })
  assert.equal(refreshRevoked.status, 401)
  assert.equal(refreshRevoked.json.error.code, 'SESSION_INVALID')

  // Standard USER denied admin endpoint
  const adminDenied = await api('GET', '/admin/users', { token: state.tokenA })
  assert.equal(adminDenied.status, 403)
  assert.equal(adminDenied.json.error.code, 'FORBIDDEN')
})

test('3. Quest-Milestone positive flow (Goal -> Milestone -> Linked Quest -> Read -> Schedule -> Today -> Execution)', async () => {
  const now = new Date()
  const due = new Date(Date.now() + 14 * 86400_000)

  const goalARes = await api('POST', '/goals', {
    token: state.tokenA,
    body: { title: 'User A Primary Goal', description: 'Integration test goal', startDate: now.toISOString(), dueDate: due.toISOString() }
  })
  assert.equal(goalARes.status, 201)
  state.goalA = goalARes.json.data

  const msARes = await api('POST', `/goals/${state.goalA.id}/milestones`, {
    token: state.tokenA,
    body: { title: 'User A Milestone 1', description: 'First milestone' }
  })
  assert.equal(msARes.status, 200)
  state.milestoneA = msARes.json.data

  // Create Quest linked to Goal + Milestone (previously HTTP 500!)
  const linkedRes = await api('POST', '/quests', {
    token: state.tokenA,
    body: {
      title: 'Linked Quest Under Milestone A',
      goalId: state.goalA.id,
      milestoneId: state.milestoneA.id,
      type: 'SIMPLE'
    }
  })
  assert.equal(linkedRes.status, 201)
  state.linkedQuestA = linkedRes.json.data
  assert.equal(state.linkedQuestA.goalId, state.goalA.id)
  assert.equal(state.linkedQuestA.milestoneId, state.milestoneA.id)

  // Read back via GET /quests/:id and filtered list
  const getById = await api('GET', `/quests/${state.linkedQuestA.id}`, { token: state.tokenA })
  assert.equal(getById.status, 200)
  assert.equal(getById.json.data.milestoneId, state.milestoneA.id)

  const byMilestone = await api('GET', `/quests?milestoneId=${state.milestoneA.id}`, { token: state.tokenA })
  assert.equal(byMilestone.status, 200)
  assert.equal(byMilestone.json.data.length, 1)
  assert.equal(byMilestone.json.data[0].id, state.linkedQuestA.id)

  // Standalone Quest still works
  const standaloneRes = await api('POST', '/quests', {
    token: state.tokenA,
    body: { title: 'Standalone Quest A', type: 'SIMPLE' }
  })
  assert.equal(standaloneRes.status, 201)
  state.standaloneQuestA = standaloneRes.json.data
  assert.equal(state.standaloneQuestA.goalId, null)
  assert.equal(state.standaloneQuestA.milestoneId, null)

  // Schedule linked Quest for today & verify /today
  const schedRes = await api('POST', `/quests/${state.linkedQuestA.id}/schedules`, {
    token: state.tokenA,
    body: { scheduleType: 'ONE_TIME', timezone: 'UTC', startAt: new Date().toISOString() }
  })
  assert.equal(schedRes.status, 201)

  const todayRes = await api('GET', '/today', { token: state.tokenA })
  assert.equal(todayRes.status, 200)
  assert.ok(todayRes.json.data.summary.totalTasks >= 1)

  // Execution create -> start -> complete
  const execCreate = await api('POST', '/executions', {
    token: state.tokenA,
    body: { questId: state.linkedQuestA.id }
  })
  assert.equal(execCreate.status, 201)
  const execId = execCreate.json.data.id

  const execStart = await api('POST', `/executions/${execId}/start`, { token: state.tokenA })
  assert.equal(execStart.status, 200)
  assert.equal(execStart.json.data.status, 'IN_PROGRESS')

  await attachPhoto(execId, state.tokenA)
  const execComplete = await api('POST', `/executions/${execId}/complete`, { token: state.tokenA })
  assert.equal(execComplete.status, 200)
  assert.equal(execComplete.json.data.execution.status, 'COMPLETED')

  const scopedPath = `/quests/${state.standaloneQuestA.id}/executions`
  const scopedCreate = await api('POST', scopedPath, { token: state.tokenA, body: {} })
  assert.equal(scopedCreate.status, 201)
  assert.equal(scopedCreate.json.data.questId, state.standaloneQuestA.id)

  const scopedList = await api('GET', `${scopedPath}?questId=${state.linkedQuestA.id}`, { token: state.tokenA })
  assert.equal(scopedList.status, 200)
  assert.deepEqual(scopedList.json.data.map(({ id }) => id), [scopedCreate.json.data.id])

  const otherAccount = await api('GET', scopedPath, { token: state.tokenB })
  assert.equal(otherAccount.status, 200)
  assert.deepEqual(otherAccount.json.data, [])
  assert.equal((await api('POST', scopedPath, { token: state.tokenB, body: {} })).status, 403)
})

test('4. Quest-Milestone negative & ownership enforcement cases', async () => {
  const now = new Date()
  const due = new Date(Date.now() + 14 * 86400_000)

  // Setup User B Goal & Milestone
  const goalBRes = await api('POST', '/goals', {
    token: state.tokenB,
    body: { title: 'User B Private Goal', startDate: now.toISOString(), dueDate: due.toISOString() }
  })
  assert.equal(goalBRes.status, 201)
  state.goalB = goalBRes.json.data

  const msBRes = await api('POST', `/goals/${state.goalB.id}/milestones`, {
    token: state.tokenB,
    body: { title: 'User B Private Milestone' }
  })
  assert.equal(msBRes.status, 200)
  state.milestoneB = msBRes.json.data

  // 4a. Invalid Milestone ID format -> 400
  const invalidFormat = await api('POST', '/quests', {
    token: state.tokenA,
    body: { title: 'Invalid MS Format', goalId: state.goalA.id, milestoneId: 'not-a-uuid' }
  })
  assert.equal(invalidFormat.status, 400)
  assert.equal(invalidFormat.json.error.code, 'VALIDATION_ERROR')

  // 4b. Nonexistent Milestone UUID -> 404
  const nonExistent = await api('POST', '/quests', {
    token: state.tokenA,
    body: {
      title: 'Nonexistent MS Quest',
      goalId: state.goalA.id,
      milestoneId: '00000000-0000-4000-8000-000000000999'
    }
  })
  assert.equal(nonExistent.status, 404)
  assert.equal(nonExistent.json.error.code, 'MILESTONE_NOT_FOUND')

  // 4c. User A links to User B's Goal + User B's Milestone -> 403 GOAL_ACCESS_DENIED
  const crossGoalAndMs = await api('POST', '/quests', {
    token: state.tokenA,
    body: { title: 'Cross User Goal+MS', goalId: state.goalB.id, milestoneId: state.milestoneB.id }
  })
  assert.equal(crossGoalAndMs.status, 403)
  assert.equal(crossGoalAndMs.json.error.code, 'GOAL_ACCESS_DENIED')

  // 4d. User A links User A's Goal + User B's Milestone -> 400 MILESTONE_GOAL_MISMATCH
  const crossMsOwnGoal = await api('POST', '/quests', {
    token: state.tokenA,
    body: { title: 'Cross User MS Only', goalId: state.goalA.id, milestoneId: state.milestoneB.id }
  })
  assert.equal(crossMsOwnGoal.status, 400)
  assert.equal(crossMsOwnGoal.json.error.code, 'MILESTONE_GOAL_MISMATCH')

  // 4e. Milestone without Goal -> 400 MILESTONE_REQUIRES_GOAL
  const msNoGoal = await api('POST', '/quests', {
    token: state.tokenA,
    body: { title: 'MS Without Goal', milestoneId: state.milestoneB.id }
  })
  assert.equal(msNoGoal.status, 400)
  assert.equal(msNoGoal.json.error.code, 'MILESTONE_REQUIRES_GOAL')

  // 4f. Unauthenticated Quest creation -> 401
  const unauth = await api('POST', '/quests', {
    body: { title: 'Unauthenticated Quest' }
  })
  assert.equal(unauth.status, 401)
  assert.equal(unauth.json.error.code, 'AUTHENTICATION_REQUIRED')

  // 4g. User B unauthorized modification of User A's Quest -> 403
  const crossUpdate = await api('PATCH', `/quests/${state.linkedQuestA.id}`, {
    token: state.tokenB,
    body: { title: 'Hijacked Title' }
  })
  assert.equal(crossUpdate.status, 403)
  assert.equal(crossUpdate.json.error.code, 'QUEST_ACCESS_DENIED')

  // 4h. Invalid payload (unknown field + short title) -> 400
  const invalidPayload = await api('POST', '/quests', {
    token: state.tokenA,
    body: { title: 'ab', unknownField: true }
  })
  assert.equal(invalidPayload.status, 400)
  assert.equal(invalidPayload.json.error.code, 'VALIDATION_ERROR')

  // 4i. Soft-deleted Milestone cannot be linked -> 404
  const delMsRes = await api('POST', `/goals/${state.goalA.id}/milestones`, {
    token: state.tokenA,
    body: { title: 'To Be Soft Deleted' }
  })
  assert.equal(delMsRes.status, 200)
  const delMsId = delMsRes.json.data.id
  const softDel = await api('DELETE', `/milestones/${delMsId}`, { token: state.tokenA })
  assert.equal(softDel.status, 200)

  const linkSoftDel = await api('POST', '/quests', {
    token: state.tokenA,
    body: { title: 'Link To Soft Deleted MS', goalId: state.goalA.id, milestoneId: delMsId }
  })
  assert.equal(linkSoftDel.status, 404)
  assert.equal(linkSoftDel.json.error.code, 'MILESTONE_NOT_FOUND')
})
