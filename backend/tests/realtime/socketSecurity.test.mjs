import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { once } from 'node:events'
import jwt from 'jsonwebtoken'
import { io as connect } from 'socket.io-client'
import { createSocketServer } from '../../src/realtime/socketServer.js'

test('session-bound sockets enforce identity, rooms, revocation and reconnect', async (t) => {
  const secret = 'test-only-access-secret-not-production'
  const userA = '11111111-1111-4111-8111-111111111111'
  const userB = '22222222-2222-4222-8222-222222222222'
  const sessionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const sessionB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  const conversation = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
  const sessions = new Map([[sessionA, userA], [sessionB, userB]])
  const members = new Set([userA])
  const server = createServer()
  const realtime = createSocketServer(server, {
    accessSecret: secret,
    findActiveSession: async (id) => sessions.has(id)
      ? { userId: sessions.get(id), expiresAt: new Date(Date.now() + 60000), user: { status: 'ACTIVE' } }
      : null,
    canJoinConversation: async (user, id) => members.has(user) && id === conversation
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  const clients = []
  t.after(async () => {
    clients.forEach((client) => client.disconnect())
    await new Promise((resolve) => realtime.io.close(resolve))
  })
  const token = (user, sid, options = {}) => jwt.sign({ sub: user, sid }, secret, { expiresIn: '1m', ...options })
  const socket = (value) => {
    const client = connect(url, { auth: value ? { token: value } : {}, transports: ['websocket'], reconnection: false })
    clients.push(client)
    return client
  }
  for (const invalid of [null, 'invalid', jwt.sign({ sub: userA, sid: sessionA }, secret, { expiresIn: -1 }), token(userA, 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'), jwt.sign({ sub: userA }, secret, { expiresIn: '1m' })]) {
    const client = socket(invalid)
    const [error] = await once(client, 'connect_error')
    assert.equal(error.message, 'UNAUTHORIZED')
  }
  const a = socket(token(userA, sessionA))
  const b = socket(token(userB, sessionB))
  await Promise.all([once(a, 'connect'), once(b, 'connect')])
  const secondA = socket(token(userA, sessionA))
  await once(secondA, 'connect')
  let ownA = 0
  let ownB = 0
  a.on('server:private', () => { ownA += 1 })
  secondA.on('server:private', () => { ownA += 1 })
  b.on('server:private', () => { ownB += 1 })
  await realtime.emitToUser(userA, 'server:private', {})
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.equal(ownA, 2)
  assert.equal(ownB, 0)
  b.emit('server:private', { forged: true })
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.equal(ownA, 2)
  assert.deepEqual(await a.emitWithAck('conversation:join', { conversationId: 'bad' }), { ok: false, error: 'INVALID_PAYLOAD' })
  assert.deepEqual(await b.emitWithAck('conversation:join', { conversationId: conversation }), { ok: false, error: 'FORBIDDEN' })
  assert.deepEqual(await a.emitWithAck('conversation:join', { conversationId: conversation }), { ok: true })
  assert.deepEqual(await b.emitWithAck('typing:update', { conversationId: conversation, typing: true }), { ok: false, error: 'FORBIDDEN' })
  assert.deepEqual(await a.emitWithAck('typing:update', { conversationId: conversation, typing: true, userId: userB }), { ok: false, error: 'INVALID_PAYLOAD' })
  const typing = once(a, 'server:typing')
  assert.deepEqual(await a.emitWithAck('typing:update', { conversationId: conversation, typing: true }), { ok: true })
  assert.deepEqual((await typing)[0], { conversationId: conversation, userId: userA, typing: true })
  assert.deepEqual(await a.emitWithAck('typing:update', { conversationId: conversation, typing: true }), { ok: false, error: 'INVALID_PAYLOAD' })
  const received = once(a, 'server:test')
  await realtime.emitToConversation(conversation, 'server:test', { value: 1 })
  assert.deepEqual((await received)[0], { value: 1 })
  let leaked = 0
  b.on('server:test', () => { leaked += 1 })
  members.delete(userA)
  await realtime.emitToConversation(conversation, 'server:test', { value: 2 })
  assert.equal(leaked, 0)
  const disconnect = once(a, 'disconnect')
  sessions.delete(sessionA)
  await realtime.emitToUser(userA, 'server:test', {})
  await disconnect
  const again = socket(token(userA, sessionA))
  assert.equal((await once(again, 'connect_error'))[0].message, 'UNAUTHORIZED')
  const short = socket(token(userB, sessionB, { expiresIn: '1s' }))
  await once(short, 'connect')
  await once(short, 'disconnect')
})
