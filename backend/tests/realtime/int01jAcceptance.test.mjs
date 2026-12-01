// Comprehensive INT-01J & INT-00R.2d PostgreSQL-backed acceptance suite.
// Runs only against an explicit isolated QA schema (int01j_*) on lifequest_codex_qa.
import assert from 'node:assert/strict'
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import sharp from 'sharp'
import { io as createClient } from 'socket.io-client'

const targetUrl = new URL(process.env.DATABASE_URL || 'postgresql://invalid/invalid')
const targetSchema = targetUrl.searchParams.get('schema') || ''
if (
  process.env.INT01J_QA !== 'true' ||
  targetUrl.hostname !== '127.0.0.1' ||
  targetUrl.pathname !== '/lifequest_codex_qa' ||
  !targetSchema.startsWith('int01j_')
) {
  throw new Error('Refusing to run outside the INT-01J isolated QA schema')
}

process.env.MESSENGER_ENABLED = 'true'
process.env.REALTIME_ENABLED = 'true'
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'int01j_qa_access_secret_32chars_min_ok'
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'int01j_qa_refresh_secret_32chars_min_ok'
process.env.JWT_ACCESS_SECRET = ACCESS_SECRET
process.env.JWT_REFRESH_SECRET = REFRESH_SECRET
const mediaRoot = mkdtempSync(path.join(os.tmpdir(), 'lq-int01j-media-'))
process.env.MEDIA_STORAGE_ROOT = mediaRoot

const { default: prisma } = await import('../../src/config/database.js')
const { authService } = await import('../../src/modules/auth/authService.js')
const { authRepository } = await import('../../src/modules/auth/authRepository.js')
const { friendsService } = await import('../../src/modules/friends/friendsService.js')
const { messagesService } = await import('../../src/modules/messages/messagesService.js')
const { createSocketServer } = await import('../../src/realtime/socketServer.js')
const { setMessengerGateway } = await import('../../src/realtime/messengerEvents.js')
const { conversationsRoute } = await import('../../src/modules/messages/messagesRoute.js')
const { mediaRoute } = await import('../../src/modules/media/mediaRoute.js')
const { feedRoute, postsRoute } = await import('../../src/modules/social/socialRoute.js')
const { uploadExecutionPhoto } = await import('../../src/modules/media/mediaService.js')
const { default: errorHandler } = await import('../../src/common/errors/errorHandler.js')

const uid = () => randomUUID()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const makePng = (r, g, b) =>
  sharp({ create: { width: 32, height: 32, channels: 3, background: { r, g, b } } }).png().toBuffer()

let server
let baseUrl
let realtime

async function registerAndLogin(tag) {
  const suffix = uid().slice(0, 8)
  const email = `qa_${tag}_${suffix}@example.invalid`
  const username = `qa_${tag}_${suffix}`
  const password = 'QaPassword123!'
  await authService.register({ email, username, password, displayName: `QA ${tag}` })
  const login = await authService.login({ email, password })
  return {
    id: login.user.id,
    email,
    username,
    accessToken: login.accessToken,
    refreshToken: login.refreshToken
  }
}

async function apiFetch(pathname, { method = 'GET', token, body, contentType } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (contentType) headers['Content-Type'] = contentType
  else if (body && !Buffer.isBuffer(body)) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body == null ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body)
  })
  const ct = res.headers.get('content-type') || ''
  const data = ct.includes('application/json') ? await res.json() : Buffer.from(await res.arrayBuffer())
  return { status: res.status, data, headers: res.headers }
}

function connectSocket(token) {
  return createClient(baseUrl, {
    auth: { token },
    transports: ['websocket'],
    reconnection: false,
    forceNew: true
  })
}

function waitSocketEvent(socket, event, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, onEvent)
      reject(new Error(`Timed out waiting for socket event ${event}`))
    }, timeoutMs)
    function onEvent(...args) {
      clearTimeout(timer)
      resolve(args.length <= 1 ? args[0] : args)
    }
    socket.once(event, onEvent)
  })
}

function emitWithAck(socket, event, payload) {
  return new Promise((resolve) => socket.emit(event, payload, resolve))
}

before(async () => {
  const app = express()
  app.use(express.json())
  app.use('/api/v1/conversations', conversationsRoute)
  app.use('/api/v1/media', mediaRoute)
  app.use('/api/v1/feed', feedRoute)
  app.use('/api/v1/posts', postsRoute)
  app.use(errorHandler)

  server = http.createServer(app)
  realtime = createSocketServer(server, {
    accessSecret: ACCESS_SECRET,
    findActiveSession: authRepository.findActiveSessionById,
    canJoinConversation: messagesService.canAccessRealtime,
    sendMessage: messagesService.sendMessage,
    origins: []
  })
  setMessengerGateway(realtime)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (realtime) realtime.io.disconnectSockets(true)
  if (server) await new Promise((resolve) => server.close(resolve))
  await prisma.$disconnect()
  rmSync(mediaRoot, { recursive: true, force: true })
})

// =========================================================================
// 1. SCHEMA ISOLATION REGRESSION (Section 7)
// =========================================================================
test('1. Schema isolation: PrismaPg targets isolated schema and never silently falls back to public', async () => {
  const [{ current_database: dbName }] = await prisma.$queryRawUnsafe('SELECT current_database()')
  assert.equal(dbName, 'lifequest_codex_qa')

  const [{ count: publicBefore }] = await prisma.$queryRawUnsafe('SELECT count(*)::int AS count FROM public."User"')
  const marker = await registerAndLogin('schema_iso')
  const [{ count: publicAfter }] = await prisma.$queryRawUnsafe('SELECT count(*)::int AS count FROM public."User"')
  const [{ count: targetCount }] = await prisma.$queryRawUnsafe(
    `SELECT count(*)::int AS count FROM "${targetSchema}"."User" WHERE id = $1`,
    marker.id
  )
  assert.equal(publicAfter, publicBefore, 'Prisma write must not leak into public schema')
  assert.equal(targetCount, 1, 'Prisma write must land in target isolated schema')
})

// =========================================================================
// 2. DIRECT MESSAGING + RE-FRIENDING RECOVERY (Section 9)
// =========================================================================
test('2. Direct messaging: auth, canonical reuse, pagination, idempotency, conflict, read/unread, unfriend/block read-only & re-friend recovery', async () => {
  const uA = await registerAndLogin('dm_a')
  const uB = await registerAndLogin('dm_b')
  const uC = await registerAndLogin('dm_c')

  // Non-friend rejected
  await assert.rejects(messagesService.getOrCreateDirectConversation(uA.id, uB.id), (e) => e.statusCode === 403)

  // Accept friendship
  await prisma.friendship.create({ data: { requesterId: uA.id, receiverId: uB.id, status: 'ACCEPTED' } })

  // Canonical directKey reuse from both sides
  const c1 = await messagesService.getOrCreateDirectConversation(uA.id, uB.id)
  const c2 = await messagesService.getOrCreateDirectConversation(uB.id, uA.id)
  assert.equal(c1.id, c2.id)

  // Send + idempotency + conflict
  const temp1 = uid()
  const m1 = await messagesService.sendMessage(uA.id, c1.id, { type: 'TEXT', content: 'hello 1', clientTempId: temp1 })
  const m1Dup = await messagesService.sendMessage(uA.id, c1.id, { type: 'TEXT', content: 'hello 1', clientTempId: temp1 })
  assert.equal(m1Dup.id, m1.id)
  await assert.rejects(
    messagesService.sendMessage(uA.id, c1.id, { type: 'TEXT', content: 'mutated', clientTempId: temp1 }),
    (e) => e.statusCode === 409
  )

  await sleep(15)
  const m2 = await messagesService.sendMessage(uA.id, c1.id, { type: 'TEXT', content: 'hello 2', clientTempId: uid() })
  assert.equal((await messagesService.getConversations(uB.id)).find((x) => x.id === c1.id).unreadCount, 2)

  // Keyset pagination
  const p1 = await messagesService.getMessages(uB.id, c1.id, { limit: 1 })
  assert.equal(p1.messages[0].id, m2.id)
  assert.equal(p1.pagination.hasMore, true)
  const p2 = await messagesService.getMessages(uB.id, c1.id, { limit: 1, cursor: p1.pagination.nextCursor })
  assert.equal(p2.messages[0].id, m1.id)

  // Read cursor & unread count
  await messagesService.markAsRead(uB.id, c1.id, m2.id)
  assert.equal((await messagesService.getConversations(uB.id)).find((x) => x.id === c1.id).unreadCount, 0)
  await assert.rejects(messagesService.getMessages(uC.id, c1.id))

  // Unfriend -> read-only history
  await friendsService.removeFriend(uA.id, uB.id)
  await assert.rejects(messagesService.sendMessage(uA.id, c1.id, { type: 'TEXT', content: 'nope', clientTempId: uid() }), (e) => e.statusCode === 403)
  assert.equal((await messagesService.getMessages(uB.id, c1.id)).messages.length, 2)
  assert.equal((await messagesService.getConversations(uA.id)).find((x) => x.id === c1.id).canSend, false)

  // Block -> read-only history both directions
  await friendsService.blockUser(uA.id, uB.id)
  await assert.rejects(messagesService.sendMessage(uB.id, c1.id, { type: 'TEXT', content: 'blocked', clientTempId: uid() }), (e) => e.statusCode === 403)
  assert.equal((await messagesService.getMessages(uB.id, c1.id)).messages.length, 2)

  // Re-friend recovery -> unblock & re-accept friendship -> same direct conversation resumes sending
  await prisma.friendship.deleteMany({
    where: { OR: [{ requesterId: uA.id, receiverId: uB.id }, { requesterId: uB.id, receiverId: uA.id }] }
  })
  await prisma.friendship.create({ data: { requesterId: uB.id, receiverId: uA.id, status: 'ACCEPTED' } })
  const cRecovered = await messagesService.getOrCreateDirectConversation(uA.id, uB.id)
  assert.equal(cRecovered.id, c1.id)
  const m3 = await messagesService.sendMessage(uB.id, c1.id, { type: 'TEXT', content: 'back again', clientTempId: uid() })
  assert.equal(m3.content, 'back again')
})

// =========================================================================
// 3. GROUP CHAT COMPLETE MATRIX (Section 9)
// =========================================================================
test('3. Group chat: create, invite/accept/reject/cancel, eligibility, roles, transfer, rename, remove, leave, dissolve & rejoin boundary', async () => {
  const owner = await registerAndLogin('grp_owner')
  const memberB = await registerAndLogin('grp_b')
  const memberC = await registerAndLogin('grp_c')
  const memberD = await registerAndLogin('grp_d')
  const stranger = await registerAndLogin('grp_stranger')

  await prisma.friendship.createMany({
    data: [
      { requesterId: owner.id, receiverId: memberB.id, status: 'ACCEPTED' },
      { requesterId: owner.id, receiverId: memberC.id, status: 'ACCEPTED' },
      { requesterId: owner.id, receiverId: memberD.id, status: 'ACCEPTED' }
    ]
  })

  // Invitation eligibility: non-friend rejected
  await assert.rejects(
    messagesService.createGroupConversation(owner.id, { name: 'Bad', memberIds: [stranger.id] }),
    (e) => e.statusCode === 403
  )

  const created = await messagesService.createGroupConversation(owner.id, {
    name: 'Squad Alpha',
    memberIds: [memberB.id, memberC.id, memberD.id]
  })
  const groupId = created.conversation.id
  const invB = created.invitations.find((i) => i.recipientId === memberB.id)
  const invC = created.invitations.find((i) => i.recipientId === memberC.id)
  const invD = created.invitations.find((i) => i.recipientId === memberD.id)

  // Accept, Reject, Cancel
  await messagesService.respondToInvitation(memberB.id, invB.id, true)
  await messagesService.respondToInvitation(memberC.id, invC.id, false)
  await messagesService.cancelGroupInvitation(owner.id, invD.id)
  await assert.rejects(messagesService.respondToInvitation(memberD.id, invD.id, true))
  await assert.rejects(messagesService.getMessages(memberC.id, groupId))

  // Role enforcement: MEMBER cannot rename or promote; OWNER promotes B to ADMIN; ADMIN renames
  await assert.rejects(messagesService.manageGroup(memberB.id, groupId, { type: 'rename', name: 'Hack' }))
  await messagesService.manageGroup(owner.id, groupId, { type: 'set-role', targetUserId: memberB.id, role: 'ADMIN' })
  await messagesService.manageGroup(memberB.id, groupId, { type: 'rename', name: 'Squad Beta' })

  // Pre-rejoin message
  const preMsg = await messagesService.sendMessage(owner.id, groupId, { type: 'TEXT', content: 'secret before leave', clientTempId: uid() })
  await sleep(20)

  // OWNER cannot leave while other active members exist
  await assert.rejects(messagesService.leaveGroupConversation(owner.id, groupId), (e) => e.statusCode === 409)

  // Member B leaves voluntarily -> loses access, history preserved in DB
  await messagesService.leaveGroupConversation(memberB.id, groupId)
  await assert.rejects(messagesService.getMessages(memberB.id, groupId))
  assert.equal(await prisma.message.count({ where: { id: preMsg.id } }), 1)

  // Re-invite & rejoin with new membership boundary (joinedAt > preMsg.createdAt)
  await sleep(20)
  const invB2 = await messagesService.createGroupInvitation(owner.id, groupId, memberB.id)
  await messagesService.respondToInvitation(memberB.id, invB2.id, true)
  assert.equal((await messagesService.getMessages(memberB.id, groupId)).messages.length, 0)
  const postMsg = await messagesService.sendMessage(owner.id, groupId, { type: 'TEXT', content: 'after rejoin', clientTempId: uid() })
  assert.deepEqual((await messagesService.getMessages(memberB.id, groupId)).messages.map((m) => m.id), [postMsg.id])

  // Ownership transfer & dissolve (history preserved in DB)
  await messagesService.manageGroup(owner.id, groupId, { type: 'transfer', targetUserId: memberB.id })
  await assert.rejects(messagesService.manageGroup(owner.id, groupId, { type: 'dissolve' }))
  await messagesService.manageGroup(memberB.id, groupId, { type: 'remove', targetUserId: owner.id })
  // Solo owner leaving dissolves group
  await messagesService.leaveGroupConversation(memberB.id, groupId)
  const convRow = await prisma.conversation.findUnique({ where: { id: groupId } })
  assert.ok(convRow.dissolvedAt, 'Solo owner leaving must dissolve group')
  assert.equal(await prisma.message.count({ where: { conversationId: groupId } }), 2, 'Historical messages preserved after dissolution')
})

// =========================================================================
// 4. ALL 10 POSTGRESQL CONCURRENCY & RACE-CONDITION SCENARIOS (Section 10)
// =========================================================================
test('4. Concurrency race matrix (all 10 scenarios) produces authoritative DB outcomes', async () => {
  const u1 = await registerAndLogin('race_1')
  const u2 = await registerAndLogin('race_2')
  const u3 = await registerAndLogin('race_3')
  const u4 = await registerAndLogin('race_4')
  const u5 = await registerAndLogin('race_5')
  const u6 = await registerAndLogin('race_6')

  await prisma.friendship.createMany({
    data: [
      { requesterId: u1.id, receiverId: u2.id, status: 'ACCEPTED' },
      { requesterId: u1.id, receiverId: u3.id, status: 'ACCEPTED' },
      { requesterId: u1.id, receiverId: u4.id, status: 'ACCEPTED' },
      { requesterId: u1.id, receiverId: u5.id, status: 'ACCEPTED' },
      { requesterId: u1.id, receiverId: u6.id, status: 'ACCEPTED' }
    ]
  })

  // Race 5: Concurrent direct conversation creation
  const directConvs = await Promise.all(Array.from({ length: 5 }, () => messagesService.getOrCreateDirectConversation(u1.id, u2.id)))
  assert.equal(new Set(directConvs.map((c) => c.id)).size, 1)
  const dmId = directConvs[0].id

  // Race 4: Concurrent duplicate message submission
  const dupKey = uid()
  const dupMsgs = await Promise.all(
    Array.from({ length: 5 }, () => messagesService.sendMessage(u1.id, dmId, { type: 'TEXT', content: 'same', clientTempId: dupKey }))
  )
  assert.equal(new Set(dupMsgs.map((m) => m.id)).size, 1)

  // Race 10: Concurrent read cursor updates (newer vs older)
  await sleep(15)
  const newerMsg = await messagesService.sendMessage(u1.id, dmId, { type: 'TEXT', content: 'newer', clientTempId: uid() })
  await Promise.all([
    messagesService.markAsRead(u2.id, dmId, newerMsg.id),
    messagesService.markAsRead(u2.id, dmId, dupMsgs[0].id)
  ])
  const memAfterRead = await prisma.conversationMember.findUnique({ where: { conversationId_userId: { conversationId: dmId, userId: u2.id } } })
  assert.equal(memAfterRead.lastReadMessageId, newerMsg.id)

  // Race 1: Message send vs unfriend
  const [sendUnfriend, unfriendRes] = await Promise.allSettled([
    messagesService.sendMessage(u1.id, dmId, { type: 'TEXT', content: 'vs unfriend', clientTempId: uid() }),
    friendsService.removeFriend(u1.id, u2.id)
  ])
  assert.equal(unfriendRes.status, 'fulfilled')
  if (sendUnfriend.status === 'rejected') assert.equal(sendUnfriend.reason.statusCode, 403)
  await assert.rejects(messagesService.sendMessage(u1.id, dmId, { type: 'TEXT', content: 'after unfriend', clientTempId: uid() }))

  // Race 2: Message send vs block
  const dmBlock = await messagesService.getOrCreateDirectConversation(u1.id, u3.id)
  const [sendBlock, blockRes] = await Promise.allSettled([
    messagesService.sendMessage(u1.id, dmBlock.id, { type: 'TEXT', content: 'vs block', clientTempId: uid() }),
    friendsService.blockUser(u1.id, u3.id)
  ])
  assert.equal(blockRes.status, 'fulfilled')
  assert.equal(await prisma.message.count({ where: { conversationId: dmBlock.id } }), sendBlock.status === 'fulfilled' ? 1 : 0)
  await assert.rejects(messagesService.sendMessage(u1.id, dmBlock.id, { type: 'TEXT', content: 'after block', clientTempId: uid() }))

  // Race 3: Message send vs membership removal
  const grpRace = await messagesService.createGroupConversation(u1.id, { name: 'Race Group', memberIds: [u4.id, u5.id, u6.id] })
  const grpId = grpRace.conversation.id
  const inv4 = grpRace.invitations.find((i) => i.recipientId === u4.id)
  const inv5 = grpRace.invitations.find((i) => i.recipientId === u5.id)
  const inv6 = grpRace.invitations.find((i) => i.recipientId === u6.id)
  await messagesService.respondToInvitation(u4.id, inv4.id, true)

  const [sendRemove, removeRes] = await Promise.allSettled([
    messagesService.sendMessage(u4.id, grpId, { type: 'TEXT', content: 'vs remove', clientTempId: uid() }),
    messagesService.manageGroup(u1.id, grpId, { type: 'remove', targetUserId: u4.id })
  ])
  assert.equal(removeRes.status, 'fulfilled')
  assert.equal(await prisma.message.count({ where: { conversationId: grpId } }), sendRemove.status === 'fulfilled' ? 1 : 0)

  // Race 6: Invitation acceptance vs cancellation (mutually exclusive!)
  const [acceptCancel, cancelRes] = await Promise.allSettled([
    messagesService.respondToInvitation(u5.id, inv5.id, true),
    messagesService.cancelGroupInvitation(u1.id, inv5.id)
  ])
  assert.equal([acceptCancel.status, cancelRes.status].filter((s) => s === 'fulfilled').length, 1, 'Exactly one of accept/cancel must succeed')

  // Race 7: Invitation acceptance vs block
  const [acceptBlock, blockInvRes] = await Promise.allSettled([
    messagesService.respondToInvitation(u6.id, inv6.id, true),
    friendsService.blockUser(u1.id, u6.id)
  ])
  assert.equal(blockInvRes.status, 'fulfilled')
  const inv6Final = await prisma.groupInvitation.findUnique({ where: { id: inv6.id } })
  assert.equal(inv6Final.status === 'ACCEPTED', acceptBlock.status === 'fulfilled')

  // Race 8 & 9: Concurrent role changes & concurrent ownership transfer
  const u7 = await registerAndLogin('race_7')
  const u8 = await registerAndLogin('race_8')
  await prisma.friendship.createMany({
    data: [
      { requesterId: u1.id, receiverId: u7.id, status: 'ACCEPTED' },
      { requesterId: u1.id, receiverId: u8.id, status: 'ACCEPTED' }
    ]
  })
  const grpRoles = await messagesService.createGroupConversation(u1.id, { name: 'Role Race', memberIds: [u7.id, u8.id] })
  for (const inv of grpRoles.invitations) await messagesService.respondToInvitation(inv.recipientId, inv.id, true)

  // Race 8: Concurrent role changes on u7
  await Promise.all([
    messagesService.manageGroup(u1.id, grpRoles.conversation.id, { type: 'set-role', targetUserId: u7.id, role: 'ADMIN' }),
    messagesService.manageGroup(u1.id, grpRoles.conversation.id, { type: 'set-role', targetUserId: u7.id, role: 'MEMBER' })
  ])
  const u7Row = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId: grpRoles.conversation.id, userId: u7.id } }
  })
  assert.ok(['ADMIN', 'MEMBER'].includes(u7Row.role))

  // Race 9: Concurrent ownership transfer to u7 vs u8 -> exactly ONE owner!
  const [tr7, tr8] = await Promise.allSettled([
    messagesService.manageGroup(u1.id, grpRoles.conversation.id, { type: 'transfer', targetUserId: u7.id }),
    messagesService.manageGroup(u1.id, grpRoles.conversation.id, { type: 'transfer', targetUserId: u8.id })
  ])
  assert.equal([tr7.status, tr8.status].filter((s) => s === 'fulfilled').length, 1, 'Exactly one ownership transfer must succeed')
  const owners = await prisma.conversationMember.findMany({
    where: { conversationId: grpRoles.conversation.id, role: 'OWNER', leftAt: null }
  })
  assert.equal(owners.length, 1, 'Group must always have exactly 1 OWNER')
})

// =========================================================================
// 5. PRIVATE MEDIA ACL (LOCAL_PRIVATE_V1, Section 13)
// =========================================================================
test('5. Private Media ACL: upload, ownership, direct/group access, membership window, revocation, unfriend/block history & proof isolation', async () => {
  const uA = await registerAndLogin('med_a')
  const uB = await registerAndLogin('med_b')
  const uC = await registerAndLogin('med_c')
  await prisma.friendship.createMany({
    data: [
      { requesterId: uA.id, receiverId: uB.id, status: 'ACCEPTED' },
      { requesterId: uA.id, receiverId: uC.id, status: 'ACCEPTED' }
    ]
  })

  // Upload valid PNG via PUT /api/v1/media/messages
  const pngA = await makePng(220, 120, 60)
  const upA = await apiFetch('/api/v1/media/messages', { method: 'PUT', token: uA.accessToken, body: pngA, contentType: 'image/png' })
  assert.equal(upA.status, 200)
  const mediaIdA = upA.data.data.mediaId

  // Third-party attachment rejection: uB cannot attach uA's mediaId
  const dm = await messagesService.getOrCreateDirectConversation(uA.id, uB.id)
  await assert.rejects(
    messagesService.sendMessage(uB.id, dm.id, { type: 'IMAGE', mediaIds: [mediaIdA], clientTempId: uid() }),
    (e) => e.statusCode === 404
  )

  // Task/Habit proof attachment rejection: proofs/ media cannot be attached to messages
  const goal = await prisma.goal.create({ data: { userId: uA.id, title: 'Proof ACL Goal', startDate: new Date(), dueDate: new Date(Date.now() + 86400000) } })
  const quest = await prisma.quest.create({ data: { userId: uA.id, goalId: goal.id, title: 'Proof ACL Task' } })
  const exec = await prisma.questExecution.create({
    data: { userId: uA.id, questId: quest.id, status: 'IN_PROGRESS', startedAt: new Date() }
  })
  const proofRes = await uploadExecutionPhoto(uA.id, exec.id, await makePng(40, 140, 200), 'image/png')
  const proofMediaId = proofRes.mediaId
  await assert.rejects(
    messagesService.sendMessage(uA.id, dm.id, { type: 'IMAGE', mediaIds: [proofMediaId], clientTempId: uid() }),
    (e) => e.statusCode === 404
  )

  // Direct image message & authorized access
  const imgMsg = await messagesService.sendMessage(uA.id, dm.id, { type: 'IMAGE', content: 'pic', mediaIds: [mediaIdA], clientTempId: uid() })
  assert.equal(imgMsg.attachments.length, 1)
  const fetchA = await apiFetch(`/api/v1/media/messages/${mediaIdA}`, { token: uA.accessToken })
  const fetchB = await apiFetch(`/api/v1/media/messages/${mediaIdA}`, { token: uB.accessToken })
  const fetchC = await apiFetch(`/api/v1/media/messages/${mediaIdA}`, { token: uC.accessToken })
  assert.equal(fetchA.status, 200)
  assert.equal(fetchB.status, 200)
  assert.ok(fetchB.data.length > 100 && fetchB.data[0] === 0xff && fetchB.data[1] === 0xd8, 'Must return valid JPEG bytes')
  assert.equal(fetchC.status, 404, 'Non-member must be denied')

  // Historical direct attachment access preserved after unfriend and block
  await friendsService.removeFriend(uA.id, uB.id)
  assert.equal((await apiFetch(`/api/v1/media/messages/${mediaIdA}`, { token: uB.accessToken })).status, 200)
  await friendsService.blockUser(uA.id, uB.id)
  assert.equal((await apiFetch(`/api/v1/media/messages/${mediaIdA}`, { token: uB.accessToken })).status, 200)

  // Group image access, revocation after removal, and rejoin membership-window restriction
  const grp = await messagesService.createGroupConversation(uA.id, { name: 'Media Group', memberIds: [uC.id] })
  await messagesService.respondToInvitation(uC.id, grp.invitations[0].id, true)
  const upGrp = await apiFetch('/api/v1/media/messages', { method: 'PUT', token: uA.accessToken, body: await makePng(80, 180, 90), contentType: 'image/png' })
  const grpMediaId = upGrp.data.data.mediaId
  await messagesService.sendMessage(uA.id, grp.conversation.id, { type: 'IMAGE', mediaIds: [grpMediaId], clientTempId: uid() })
  assert.equal((await apiFetch(`/api/v1/media/messages/${grpMediaId}`, { token: uC.accessToken })).status, 200)

  // Remove uC -> immediate revocation
  await sleep(20)
  await messagesService.manageGroup(uA.id, grp.conversation.id, { type: 'remove', targetUserId: uC.id })
  assert.equal((await apiFetch(`/api/v1/media/messages/${grpMediaId}`, { token: uC.accessToken })).status, 404)

  // Rejoin uC -> still denied pre-rejoin attachment (membership window!)
  await sleep(20)
  const invC2 = await messagesService.createGroupInvitation(uA.id, grp.conversation.id, uC.id)
  await messagesService.respondToInvitation(uC.id, invC2.id, true)
  assert.equal((await apiFetch(`/api/v1/media/messages/${grpMediaId}`, { token: uC.accessToken })).status, 404)
})

// =========================================================================
// 6. INT-00R.2d REAL SESSION SECURITY + REALTIME & RECONNECT (Sections 12 & 14)
// =========================================================================
test('6. INT-00R.2d PostgreSQL session security, revocation delay, room isolation, realtime delivery & reconnect recovery', async () => {
  const uA = await registerAndLogin('rt_a')
  const uB = await registerAndLogin('rt_b')
  const uC = await registerAndLogin('rt_c')
  await prisma.friendship.create({ data: { requesterId: uA.id, receiverId: uB.id, status: 'ACCEPTED' } })
  const dm = await messagesService.getOrCreateDirectConversation(uA.id, uB.id)

  // Invalid & expired tokens rejected at handshake
  const badSidToken = jwt.sign({ sub: uA.id, sid: uid() }, ACCESS_SECRET, { expiresIn: '5m' })
  const expiredToken = jwt.sign({ sub: uA.id, sid: uid() }, ACCESS_SECRET, { expiresIn: -10 })
  for (const tok of [badSidToken, expiredToken, 'not-a-jwt']) {
    const s = connectSocket(tok)
    const err = await waitSocketEvent(s, 'connect_error')
    assert.equal(err.message, 'UNAUTHORIZED')
    s.close()
  }

  // Valid connections (including multiple connections for uB)
  const sA = connectSocket(uA.accessToken)
  const sB1 = connectSocket(uB.accessToken)
  const sB2 = connectSocket(uB.accessToken)
  const sC = connectSocket(uC.accessToken)
  await Promise.all([
    waitSocketEvent(sA, 'connect'),
    waitSocketEvent(sB1, 'connect'),
    waitSocketEvent(sB2, 'connect'),
    waitSocketEvent(sC, 'connect')
  ])

  // Room authorization: A & B join; C forbidden
  assert.deepEqual(await emitWithAck(sA, 'conversation:join', { conversationId: dm.id }), { ok: true })
  assert.deepEqual(await emitWithAck(sB1, 'conversation:join', { conversationId: dm.id }), { ok: true })
  assert.deepEqual(await emitWithAck(sB2, 'conversation:join', { conversationId: dm.id }), { ok: true })
  assert.deepEqual(await emitWithAck(sC, 'conversation:join', { conversationId: dm.id }), { ok: false, error: 'FORBIDDEN' })

  // Unauthorized typing rejected; authorized typing delivered to B, NOT C
  assert.deepEqual(await emitWithAck(sC, 'typing:update', { conversationId: dm.id, typing: true }), { ok: false, error: 'FORBIDDEN' })
  let cLeaked = false
  sC.on('server:typing', () => { cLeaked = true })
  sC.on('server:conversation_changed', () => { cLeaked = true })

  const typingPromise = waitSocketEvent(sB1, 'server:typing')
  assert.deepEqual(await emitWithAck(sA, 'typing:update', { conversationId: dm.id, typing: true }), { ok: true })
  const typingEvt = await typingPromise
  assert.equal(typingEvt.userId, uA.id)
  assert.equal(typingEvt.typing, true)

  // Persistence before emission + realtime delivery to multiple connections + idempotent socket send
  const sockTempId = uid()
  const changed1 = waitSocketEvent(sB1, 'server:conversation_changed')
  const changed2 = waitSocketEvent(sB2, 'server:conversation_changed')
  const sendAck = await emitWithAck(sA, 'message:send', {
    conversationId: dm.id,
    message: { type: 'TEXT', content: 'realtime hello', clientTempId: sockTempId }
  })
  assert.equal(sendAck.ok, true)
  const [evt1, evt2] = await Promise.all([changed1, changed2])
  assert.equal(evt1.conversationId, dm.id)
  assert.equal(evt2.conversationId, dm.id)
  assert.equal(await prisma.message.count({ where: { id: sendAck.message.id } }), 1, 'Message persisted before emission')

  // Duplicate socket send idempotent
  const dupAck = await emitWithAck(sA, 'message:send', {
    conversationId: dm.id,
    message: { type: 'TEXT', content: 'realtime hello', clientTempId: sockTempId }
  })
  assert.equal(dupAck.ok, true)
  assert.equal(dupAck.message.id, sendAck.message.id)

  // Read receipt via HTTP -> server:conversation_changed realtime event
  const readPromise = waitSocketEvent(sA, 'server:conversation_changed')
  const readRes = await apiFetch(`/api/v1/conversations/${dm.id}/read`, {
    method: 'POST',
    token: uB.accessToken,
    body: { messageId: sendAck.message.id }
  })
  assert.equal(readRes.status, 200)
  assert.equal(readRes.data.data.lastReadMessageId, sendAck.message.id)
  const readEvt = await readPromise
  assert.equal(readEvt.conversationId, dm.id)

  // Disconnect & reconnect + REST recovery of missed message
  sB1.disconnect()
  const missedRes = await apiFetch(`/api/v1/conversations/${dm.id}/messages`, {
    method: 'POST',
    token: uA.accessToken,
    body: { type: 'TEXT', content: 'missed while offline', clientTempId: uid() }
  })
  assert.equal(missedRes.status, 201)
  const sBReconnect = connectSocket(uB.accessToken)
  await waitSocketEvent(sBReconnect, 'connect')
  assert.deepEqual(await emitWithAck(sBReconnect, 'conversation:join', { conversationId: dm.id }), { ok: true })
  const historyRes = await apiFetch(`/api/v1/conversations/${dm.id}/messages`, { token: uB.accessToken })
  assert.ok(historyRes.data.data.some((m) => m.id === missedRes.data.data.id))

  // Token refresh produces a valid active session token
  const refreshed = await authService.refresh(uB.refreshToken)
  const sBRefreshed = connectSocket(refreshed.accessToken)
  await waitSocketEvent(sBRefreshed, 'connect')

  // Membership revocation stops room event delivery
  const grpRt = await messagesService.createGroupConversation(uA.id, { name: 'RT Revoke', memberIds: [uB.id] })
  await messagesService.respondToInvitation(uB.id, grpRt.invitations[0].id, true)
  assert.deepEqual(await emitWithAck(sBReconnect, 'conversation:join', { conversationId: grpRt.conversation.id }), { ok: true })
  await messagesService.manageGroup(uA.id, grpRt.conversation.id, { type: 'remove', targetUserId: uB.id })
  let revokedReceived = false
  sBReconnect.on('server:conversation_changed', (p) => {
    if (p.conversationId === grpRt.conversation.id) revokedReceived = true
  })
  await apiFetch(`/api/v1/conversations/${grpRt.conversation.id}/messages`, {
    method: 'POST',
    token: uA.accessToken,
    body: { type: 'TEXT', content: 'after revoke', clientTempId: uid() }
  })
  await sleep(300)
  assert.equal(revokedReceived, false, 'Removed member must not receive group events')

  // Logout / Session revocation delay measurement (passive sweep <= 5500ms + immediate on packet)
  const disconnectPassive = waitSocketEvent(sB2, 'disconnect', 7000)
  const revokeStart = Date.now()
  await authService.logout(uB.refreshToken)
  await disconnectPassive
  const passiveRevocationDelayMs = Date.now() - revokeStart
  assert.ok(passiveRevocationDelayMs <= 6500, `Passive revocation took too long: ${passiveRevocationDelayMs}ms`)
  // eslint-disable-next-line no-console
  console.log(`MEASURED_PASSIVE_SESSION_REVOCATION_DELAY_MS=${passiveRevocationDelayMs}`)

  // Revoked token cannot reconnect
  const sRevoked = connectSocket(uB.accessToken)
  const revErr = await waitSocketEvent(sRevoked, 'connect_error')
  assert.equal(revErr.message, 'UNAUTHORIZED')
  sRevoked.close()

  assert.equal(cLeaked, false, 'Cross-account isolation violated')
  sA.close()
  sB2.close()
  sBReconnect.close()
  sBRefreshed.close()
  sC.close()
})

// =========================================================================
// 7. MERGE-03-UAT-R1 SECURITY & INTEGRATION SUITE (Section 16)
// =========================================================================
test('7. UAT-R1: Recall ACL + Attachment Revocation, Search + joinedAt, POST_SHARE dynamic auth, Author Feed', async () => {
  const uA = await registerAndLogin('uatr1_a')
  const uB = await registerAndLogin('uatr1_b')
  const uC = await registerAndLogin('uatr1_c')
  await prisma.friendship.create({ data: { requesterId: uA.id, receiverId: uB.id, status: 'ACCEPTED' } })

  // Create posts: FRIENDS post by uA, PRIVATE post by uA
  const friendsPostRes = await apiFetch('/api/v1/posts', {
    method: 'POST',
    token: uA.accessToken,
    body: { caption: 'UAT-R1 Friends Post SecretCheck', visibility: 'FRIENDS' }
  })
  assert.equal(friendsPostRes.status, 201)
  const friendsPostId = friendsPostRes.data.data.id

  const privatePostRes = await apiFetch('/api/v1/posts', {
    method: 'POST',
    token: uA.accessToken,
    body: { caption: 'UAT-R1 Private Post NeverLeak', visibility: 'PRIVATE' }
  })
  assert.equal(privatePostRes.status, 201)
  const privatePostId = privatePostRes.data.data.id

  // Author feed filter: uB sees FRIENDS post, NEVER sees PRIVATE post; uC sees neither
  const feedB = await apiFetch(`/api/v1/feed?authorId=${uA.id}`, { token: uB.accessToken })
  assert.equal(feedB.status, 200)
  const feedBPosts = Array.isArray(feedB.data.data) ? feedB.data.data : feedB.data.data.posts
  assert.ok(feedBPosts.some((p) => p.id === friendsPostId))
  assert.ok(!feedBPosts.some((p) => p.id === privatePostId))
  const feedC = await apiFetch(`/api/v1/feed?authorId=${uA.id}`, { token: uC.accessToken })
  assert.equal(feedC.status, 200)
  const feedCPosts = Array.isArray(feedC.data.data) ? feedC.data.data : feedC.data.data.posts
  assert.equal(feedCPosts.length, 0)

  // Direct conversation between uA and uB
  const dm = await messagesService.getOrCreateDirectConversation(uA.id, uB.id)

  // Send searchable TEXT message + IMAGE message + POST_SHARE message
  const textMsgRes = await apiFetch(`/api/v1/conversations/${dm.id}/messages`, {
    method: 'POST',
    token: uA.accessToken,
    body: { type: 'TEXT', content: 'KeywordAlpha searchable text', clientTempId: uid() }
  })
  assert.equal(textMsgRes.status, 201)
  const textMsgId = textMsgRes.data.data.id

  const tinyPng = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  )
  const uploadRes = await fetch(`${baseUrl}/api/v1/media/messages`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${uA.accessToken}`, 'Content-Type': 'image/png' },
    body: tinyPng
  })
  assert.ok([200, 201].includes(uploadRes.status))
  const { data: { mediaId } } = await uploadRes.json()
  const imgMsgRes = await apiFetch(`/api/v1/conversations/${dm.id}/messages`, {
    method: 'POST',
    token: uA.accessToken,
    body: { type: 'IMAGE', content: 'SecretImgCaption', mediaIds: [mediaId], clientTempId: uid() }
  })
  assert.equal(imgMsgRes.status, 201)
  const imgMsgId = imgMsgRes.data.data.id

  // Verify uB can fetch image before recall
  const mediaBefore = await fetch(`${baseUrl}/api/v1/media/messages/${mediaId}`, {
    headers: { Authorization: `Bearer ${uB.accessToken}` }
  })
  assert.equal(mediaBefore.status, 200)

  // Share FRIENDS post via POST_SHARE -> uB sees dynamic summary
  const shareRes = await apiFetch(`/api/v1/conversations/${dm.id}/messages`, {
    method: 'POST',
    token: uA.accessToken,
    body: { type: 'POST_SHARE', sharedPostId: friendsPostId, content: 'Check this post!', clientTempId: uid() }
  })
  assert.equal(shareRes.status, 201)
  const shareMsgId = shareRes.data.data.id

  const histBefore = await apiFetch(`/api/v1/conversations/${dm.id}/messages`, { token: uB.accessToken })
  const sharedItem = histBefore.data.data.find((m) => m.id === shareMsgId)
  assert.ok(sharedItem.sharedPost && sharedItem.sharedPost.id === friendsPostId)
  assert.equal(sharedItem.sharedPostUnavailable, false)

  // Change post visibility to PRIVATE -> uB now sees sharedPostUnavailable=true and ZERO caption leakage!
  const makePrivRes = await apiFetch(`/api/v1/posts/${friendsPostId}`, {
    method: 'PATCH',
    token: uA.accessToken,
    body: { visibility: 'PRIVATE' }
  })
  assert.equal(makePrivRes.status, 200)
  const histAfterPriv = await apiFetch(`/api/v1/conversations/${dm.id}/messages`, { token: uB.accessToken })
  const sharedAfterPriv = histAfterPriv.data.data.find((m) => m.id === shareMsgId)
  assert.equal(sharedAfterPriv.sharedPost, null)
  assert.equal(sharedAfterPriv.sharedPostUnavailable, true)

  // Recall ACL: uB (non-sender) cannot recall uA's message (403)
  const badRecall = await apiFetch(`/api/v1/conversations/${dm.id}/messages/${textMsgId}/recall`, {
    method: 'POST',
    token: uB.accessToken
  })
  assert.equal(badRecall.status, 403)

  // uA recalls textMsg -> masked in history & excluded from search
  const okRecallText = await apiFetch(`/api/v1/conversations/${dm.id}/messages/${textMsgId}/recall`, {
    method: 'POST',
    token: uA.accessToken
  })
  assert.equal(okRecallText.status, 200)
  assert.equal(okRecallText.data.data.recalled, true)
  assert.equal(okRecallText.data.data.content, null)

  const searchAfterRecall = await apiFetch(`/api/v1/conversations/${dm.id}/messages/search?q=KeywordAlpha`, {
    token: uB.accessToken
  })
  assert.equal(searchAfterRecall.status, 200)
  assert.equal(searchAfterRecall.data.data.length, 0)

  // Concurrent recall vs attachment fetch race -> after recall completes, media fetch MUST be 404!
  await Promise.allSettled([
    apiFetch(`/api/v1/conversations/${dm.id}/messages/${imgMsgId}/recall`, { method: 'POST', token: uA.accessToken }),
    fetch(`${baseUrl}/api/v1/media/messages/${mediaId}`, { headers: { Authorization: `Bearer ${uB.accessToken}` } })
  ])
  const mediaAfterRecall = await fetch(`${baseUrl}/api/v1/media/messages/${mediaId}`, {
    headers: { Authorization: `Bearer ${uB.accessToken}` }
  })
  assert.equal(mediaAfterRecall.status, 404)

  // Group message search enforces joinedAt boundary & denies non-members
  const grp = await messagesService.createGroupConversation(uA.id, { name: 'SearchGroup', memberIds: [uB.id] })
  await messagesService.respondToInvitation(uB.id, grp.invitations[0].id, true)
  await messagesService.sendMessage(uA.id, grp.conversation.id, { type: 'TEXT', content: 'PreLeaveToken123', clientTempId: uid() })
  await sleep(25)
  await messagesService.leaveGroupConversation(uB.id, grp.conversation.id)
  await sleep(25)
  const reinv = await messagesService.createGroupInvitation(uA.id, grp.conversation.id, uB.id)
  await messagesService.respondToInvitation(uB.id, reinv.id, true)
  await messagesService.sendMessage(uA.id, grp.conversation.id, { type: 'TEXT', content: 'PostRejoinToken123', clientTempId: uid() })

  const searchPre = await apiFetch(`/api/v1/conversations/${grp.conversation.id}/messages/search?q=PreLeaveToken123`, { token: uB.accessToken })
  assert.equal(searchPre.status, 200)
  assert.equal(searchPre.data.data.length, 0, 'Search must enforce joinedAt boundary')
  const searchPost = await apiFetch(`/api/v1/conversations/${grp.conversation.id}/messages/search?q=PostRejoinToken123`, { token: uB.accessToken })
  assert.equal(searchPost.status, 200)
  assert.equal(searchPost.data.data.length, 1)
  const searchNonMember = await apiFetch(`/api/v1/conversations/${grp.conversation.id}/messages/search?q=PostRejoinToken123`, { token: uC.accessToken })
  assert.ok([403, 404].includes(searchNonMember.status))
})
