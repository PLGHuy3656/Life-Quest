import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requireConversationAccess, requireMessageInConversation, validateTextMessage } from '../../src/modules/messenger-policy/messagePolicy.js'

const userId = '11111111-1111-4111-8111-111111111111'
const conversationId = '22222222-2222-4222-8222-222222222222'
const member = { userId, conversationId, leftAt: null }
const context = { userId, conversationId, membership: member, accountActive: true, relationshipAllowed: true }

test('text messages reject impersonation fields and require stable request identity', () => {
  assert.deepEqual(validateTextMessage({ content: ' hello ', clientRequestId: 'request-1' }),
    { content: 'hello', clientRequestId: 'request-1' })
  for (const value of [
    { content: 'hello', clientRequestId: 'x', senderId: userId },
    { content: '', clientRequestId: 'x' },
    { content: 'hello' },
    { content: 'x'.repeat(4001), clientRequestId: 'x' }
  ]) assert.throws(() => validateTextMessage(value))
})

test('conversation and read cursor are scoped to authorized current membership', () => {
  assert.doesNotThrow(() => requireConversationAccess(context))
  for (const change of [
    { membership: null },
    { membership: { ...member, userId: conversationId } },
    { membership: { ...member, leftAt: new Date() } },
    { relationshipAllowed: false },
    { relationshipAllowed: undefined },
    { accountActive: false }
  ]) assert.throws(() => requireConversationAccess({ ...context, ...change }))
  assert.doesNotThrow(() => requireMessageInConversation({ conversationId, deletedAt: null }, conversationId))
  assert.throws(() => requireMessageInConversation({ conversationId: userId }, conversationId))
  assert.throws(() => requireMessageInConversation({ conversationId, deletedAt: new Date() }, conversationId))
})
