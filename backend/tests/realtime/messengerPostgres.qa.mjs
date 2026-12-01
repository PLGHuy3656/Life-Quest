// Explicit opt-in, isolated QA schema only. Does not delete any test data.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, test } from 'node:test'

const target = new URL(process.env.DATABASE_URL || 'postgresql://invalid/invalid')
if (process.env.INT01J_QA !== 'true' || target.hostname !== '127.0.0.1' || target.port !== '45733' ||
    target.pathname !== '/lifequest_codex_qa' || !target.searchParams.get('schema')?.startsWith('int01j_')) {
  throw new Error('Refusing to run outside the INT01J isolated QA schema')
}
const { default: prisma } = await import('../../src/config/database.js')
const { messagesService: service } = await import('../../src/modules/messages/messagesService.js')
const { friendsService } = await import('../../src/modules/friends/friendsService.js')
after(async () => prisma.$disconnect())

const uid = () => randomUUID()
const users = [uid(), uid(), uid(), uid()]
const [a, b, c, d] = users
let direct
let group
let sent

test('synthetic users and accepted friendships are persisted', async () => {
  for (const id of users) await prisma.user.create({ data: { id, username: `qa_${id}`, email: `${id}@example.invalid`, passwordHash: 'synthetic' } })
  await prisma.friendship.createMany({ data: [
    { requesterId: a, receiverId: b, status: 'ACCEPTED' },
    { requesterId: a, receiverId: c, status: 'ACCEPTED' },
    { requesterId: a, receiverId: d, status: 'ACCEPTED' }
  ] })
})

test('direct authorization, concurrency, persistence and idempotency', async () => {
  await assert.rejects(service.getOrCreateDirectConversation(b, c), (error) => error.statusCode === 403)
  const results = await Promise.all(Array.from({ length: 5 }, () => service.getOrCreateDirectConversation(a, b)))
  assert.equal(new Set(results.map((item) => item.id)).size, 1)
  direct = results[0].id
  const input = { type: 'TEXT', content: 'persisted message', clientTempId: uid() }
  const messages = await Promise.all(Array.from({ length: 5 }, () => service.sendMessage(a, direct, input)))
  assert.equal(new Set(messages.map((item) => item.id)).size, 1)
  sent = messages[0].id
  assert.equal(await prisma.message.count({ where: { conversationId: direct, clientTempId: input.clientTempId } }), 1)
  await assert.rejects(service.sendMessage(a, direct, { ...input, content: 'conflicting' }), (error) => error.statusCode === 409)
  assert.equal((await service.getMessages(b, direct)).messages[0].id, sent)
  assert.equal((await service.getConversations(b)).find((item) => item.id === direct).unreadCount, 1)
  await service.markAsRead(b, direct, sent)
  assert.equal((await service.getConversations(b)).find((item) => item.id === direct).unreadCount, 0)
  await assert.rejects(service.getMessages(c, direct))
})

test('group invitations, membership and role security', async () => {
  const result = await service.createGroupConversation(a, { name: 'QA group', memberIds: [c, d] })
  group = result.conversation.id
  assert.equal(await prisma.conversationMember.count({ where: { conversationId: group, leftAt: null } }), 1)
  const inviteC = result.invitations.find((item) => item.recipientId === c)
  const inviteD = result.invitations.find((item) => item.recipientId === d)
  await service.respondToInvitation(c, inviteC.id, true)
  await service.respondToInvitation(d, inviteD.id, false)
  await assert.rejects(service.getMessages(d, group))
  await assert.rejects(service.manageGroup(c, group, { type: 'set-role', targetUserId: c, role: 'ADMIN' }))
  await service.manageGroup(a, group, { type: 'set-role', targetUserId: c, role: 'ADMIN' })
  await service.manageGroup(c, group, { type: 'rename', name: 'QA renamed' })
  await service.sendMessage(c, group, { type: 'TEXT', content: 'group message', clientTempId: uid() })
  await service.manageGroup(a, group, { type: 'remove', targetUserId: c })
  await assert.rejects(service.getMessages(c, group))
  assert.equal(await prisma.message.count({ where: { conversationId: group, content: 'group message' } }), 1)
  const inviteAgain = await service.createGroupInvitation(a, group, c)
  await service.respondToInvitation(c, inviteAgain.id, true)
  assert.equal((await service.getMessages(c, group)).messages.length, 0)
  await service.manageGroup(a, group, { type: 'transfer', targetUserId: c })
  assert.equal((await prisma.conversationMember.findUnique({ where: { conversationId_userId: { conversationId: group, userId: c } } })).role, 'OWNER')
  await assert.rejects(service.manageGroup(a, group, { type: 'dissolve' }))
  await service.manageGroup(c, group, { type: 'dissolve' })
  await assert.rejects(service.getMessages(c, group))
  assert.equal(await prisma.message.count({ where: { conversationId: group, content: 'group message' } }), 1)
})

test('read cursor is conversation-scoped and does not move backwards under concurrency', async () => {
  const newer = await service.sendMessage(a, direct, { type: 'TEXT', content: 'next', clientTempId: uid() })
  await Promise.all([service.markAsRead(b, direct, newer.id), service.markAsRead(b, direct, sent)])
  const membership = await prisma.conversationMember.findUnique({ where: { conversationId_userId: { conversationId: direct, userId: b } } })
  assert.equal(membership.lastReadMessageId, newer.id)
  await assert.rejects(service.markAsRead(c, direct, newer.id))
  const firstPage = await service.getMessages(b, direct, { limit: 1 })
  const secondPage = await service.getMessages(b, direct, { limit: 1, cursor: firstPage.pagination.nextCursor })
  assert.equal(firstPage.messages[0].id, newer.id)
  assert.equal(secondPage.messages[0].id, sent)
})

test('unfriend denies sending while preserving historical access', async () => {
  await friendsService.removeFriend(a, b)
  await assert.rejects(service.sendMessage(a, direct, { type: 'TEXT', content: 'forbidden', clientTempId: uid() }))
  assert.ok((await service.getMessages(b, direct)).messages.some((message) => message.id === sent))
})

test('block denies both directions and retains direct history', async () => {
  await friendsService.blockUser(a, b)
  for (const user of [a, b]) await assert.rejects(service.sendMessage(user, direct, { type: 'TEXT', content: 'blocked', clientTempId: uid() }))
  assert.ok((await service.getMessages(b, direct)).messages.some((message) => message.id === sent))
})

test('simultaneous message and block serialize and subsequent sends are denied', async () => {
  const peer = uid()
  await prisma.user.create({ data: { id: peer, username: `qa_${peer}`, email: `${peer}@example.invalid`, passwordHash: 'synthetic' } })
  await prisma.friendship.create({ data: { requesterId: a, receiverId: peer, status: 'ACCEPTED' } })
  const conversation = await service.getOrCreateDirectConversation(a, peer)
  const [sendResult, blockResult] = await Promise.allSettled([
    service.sendMessage(a, conversation.id, { type: 'TEXT', content: 'race', clientTempId: uid() }),
    friendsService.blockUser(a, peer)
  ])
  assert.equal(blockResult.status, 'fulfilled')
  if (sendResult.status === 'rejected') assert.equal(sendResult.reason.statusCode, 403)
  assert.equal(await prisma.message.count({ where: { conversationId: conversation.id } }), sendResult.status === 'fulfilled' ? 1 : 0)
  await assert.rejects(service.sendMessage(a, conversation.id, { type: 'TEXT', content: 'after block', clientTempId: uid() }))
})

test('simultaneous group send and removal serialize and later access is denied', async () => {
  const created = await service.createGroupConversation(a, { name: 'Race group', memberIds: [d] })
  await service.respondToInvitation(d, created.invitations[0].id, true)
  const [message, removal] = await Promise.allSettled([
    service.sendMessage(d, created.conversation.id, { type: 'TEXT', content: 'race', clientTempId: uid() }),
    service.manageGroup(a, created.conversation.id, { type: 'remove', targetUserId: d })
  ])
  assert.equal(removal.status, 'fulfilled')
  assert.equal(await prisma.message.count({ where: { conversationId: created.conversation.id } }), message.status === 'fulfilled' ? 1 : 0)
  await assert.rejects(service.getMessages(d, created.conversation.id))
  await assert.rejects(service.sendMessage(d, created.conversation.id, { type: 'TEXT', content: 'after removal', clientTempId: uid() }))
})
