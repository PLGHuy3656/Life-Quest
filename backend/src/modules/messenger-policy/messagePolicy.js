import ApiError from '../../common/errors/ApiError.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const REQUEST_ID = /^[A-Za-z0-9._:-]{1,100}$/

// This policy has no routes or persistence and is intentionally fail-closed.
export function validateTextMessage(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some((key) => !['content', 'clientRequestId'].includes(key)) ||
      typeof input.content !== 'string' || !input.content.trim() || input.content.length > 4000 ||
      typeof input.clientRequestId !== 'string' || !REQUEST_ID.test(input.clientRequestId)) {
    throw new ApiError(400, 'Invalid message payload', 'MESSAGE_INVALID')
  }
  return { content: input.content.trim(), clientRequestId: input.clientRequestId }
}

export function requireConversationAccess({ userId, conversationId, membership, accountActive, relationshipAllowed }) {
  if (!UUID.test(userId || '') || !UUID.test(conversationId || '') || accountActive !== true ||
      relationshipAllowed !== true || !membership || membership.userId !== userId ||
      membership.conversationId !== conversationId || membership.leftAt != null) {
    throw new ApiError(403, 'Conversation unavailable', 'CONVERSATION_ACCESS_DENIED')
  }
}

export function requireMessageInConversation(message, conversationId) {
  if (!message || message.conversationId !== conversationId || message.deletedAt) {
    throw new ApiError(404, 'Message unavailable', 'MESSAGE_NOT_FOUND')
  }
}
