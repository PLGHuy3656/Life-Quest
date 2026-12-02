import assert from 'node:assert/strict'
import { test } from 'node:test'
import { messagesValidation } from '../../src/modules/messages/messagesValidation.js'

const params = { conversationId: '22222222-2222-4222-8222-222222222222' }
const valid = { type: 'TEXT', content: 'hello', clientTempId: 'test-1' }
const check = (body) => messagesValidation.sendMessage.validate({ body, params, query: {} }).error

test('contributor message contract blocks privileged types, metadata and impersonation', () => {
  assert.equal(check(valid), undefined)
  for (const payload of [
    { ...valid, type: 'SYSTEM' },
    { ...valid, type: 'DUEL_RESULT' },
    { ...valid, senderId: '11111111-1111-4111-8111-111111111111' },
    { ...valid, metadata: { reward: 1000 } },
    { ...valid, clientTempId: '' }
  ]) assert.ok(check(payload))
})
