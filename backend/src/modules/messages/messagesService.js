import ApiError from '../../common/errors/ApiError.js'
import { messagesRepository } from './messagesRepository.js'
import { friendsRepository } from '../friends/friendsRepository.js'
import { emitToConversation, emitToUser, joinUserToConversationRoom } from '../../realtime/socketServer.js'

const ensureMember = async (userId, conversationId) => {
  const member = await messagesRepository.findMember(conversationId, userId)
  if (!member) {
    throw new ApiError(403, 'You are not a member of this conversation', 'CONVERSATION_ACCESS_DENIED')
  }
  return member
}

const isMember = async (userId, conversationId) => {
  const member = await messagesRepository.findMember(conversationId, userId)
  return Boolean(member)
}

const getUserConversationIds = async (userId) => {
  return await messagesRepository.findUserConversationIds(userId)
}

const getConversations = async (userId) => {
  return await messagesRepository.findUserConversations(userId)
}

const getOrCreateDirectConversation = async (userId, targetUserId) => {
  if (userId === targetUserId) {
    throw new ApiError(400, 'Cannot create a direct conversation with yourself', 'INVALID_TARGET_USER')
  }

  const targetUser = await messagesRepository.findUserById(targetUserId)
  if (!targetUser) {
    throw new ApiError(404, 'Target user not found', 'USER_NOT_FOUND')
  }

  const relationship = await friendsRepository.findRelationshipBetween(userId, targetUserId)
  if (relationship && relationship.status === 'BLOCKED') {
    throw new ApiError(403, 'Cannot start conversation with a blocked user', 'USER_BLOCKED')
  }

  const [minId, maxId] = [userId, targetUserId].sort()
  const directKey = `${minId}:${maxId}`

  const existing = await messagesRepository.findDirectConversationByKey(directKey)
  if (existing) {
    return existing
  }

  const created = await messagesRepository.createDirectConversation({
    directKey,
    createdById: userId,
    userAId: minId,
    userBId: maxId
  })

  for (const m of created.members || []) {
    joinUserToConversationRoom(m.userId, created.id)
    emitToUser(m.userId, 'conversation:new', created)
  }

  return created
}

const createGroupConversation = async (userId, { name, memberIds, avatarUrl }) => {
  const created = await messagesRepository.createGroupConversation({
    name,
    avatarUrl,
    createdById: userId,
    memberIds
  })

  for (const m of created.members || []) {
    joinUserToConversationRoom(m.userId, created.id)
    emitToUser(m.userId, 'conversation:new', created)
  }

  return created
}

const getMessages = async (userId, conversationId, { cursor, limit = 20 }) => {
  await ensureMember(userId, conversationId)
  return await messagesRepository.findMessagesByCursor(conversationId, { cursor, limit })
}

const sendMessage = async (userId, conversationId, payload) => {
  await ensureMember(userId, conversationId)

  const {
    type = 'TEXT',
    content = null,
    metadata = null,
    clientTempId = null,
    mediaIds = []
  } = payload

  if (!content && (!mediaIds || mediaIds.length === 0) && type === 'TEXT') {
    throw new ApiError(400, 'Message content or attachment is required', 'MESSAGE_CONTENT_REQUIRED')
  }

  const savedMessage = await messagesRepository.createMessage({
    conversationId,
    senderId: userId,
    type,
    content,
    metadata,
    clientTempId,
    mediaIds
  })

  emitToConversation(conversationId, 'message:new', savedMessage)

  return savedMessage
}

const markAsRead = async (userId, conversationId, messageId = null) => {
  await ensureMember(userId, conversationId)

  const targetMessageId = messageId || await messagesRepository.findLatestMessageId(conversationId)
  if (!targetMessageId) {
    return { conversationId, userId, lastReadMessageId: null }
  }

  await messagesRepository.markConversationRead(conversationId, userId, targetMessageId)

  const receiptPayload = {
    conversationId,
    userId,
    lastReadMessageId: targetMessageId
  }

  emitToConversation(conversationId, 'read_receipt:updated', receiptPayload)

  return receiptPayload
}

const deleteGroupConversation = async (userId, conversationId) => {
  const conv = await messagesRepository.findConversationById(conversationId)
  if (!conv) {
    throw new ApiError(404, 'Conversation not found', 'CONVERSATION_NOT_FOUND')
  }
  if (conv.type !== 'GROUP') {
    throw new ApiError(400, 'Only group conversations can be deleted', 'ONLY_GROUP_DELETABLE')
  }

  const member = conv.members?.find((m) => m.userId === userId)
  const isOwner = conv.createdById === userId || member?.role === 'OWNER'
  if (!isOwner) {
    throw new ApiError(403, 'Only group owner can delete this conversation', 'ONLY_GROUP_OWNER_CAN_DELETE')
  }

  const memberIds = await messagesRepository.deleteGroupConversation(conversationId)
  for (const mid of memberIds) {
    emitToUser(mid, 'conversation:deleted', { conversationId })
  }

  return { conversationId, deleted: true }
}

const leaveGroupConversation = async (userId, conversationId) => {
  const conv = await messagesRepository.findConversationById(conversationId)
  if (!conv) {
    throw new ApiError(404, 'Conversation not found', 'CONVERSATION_NOT_FOUND')
  }
  if (conv.type !== 'GROUP') {
    throw new ApiError(400, 'Only group conversations can be left', 'ONLY_GROUP_LEAVABLE')
  }

  const member = conv.members?.find((m) => m.userId === userId)
  if (!member) {
    throw new ApiError(403, 'You are not a member of this conversation', 'CONVERSATION_ACCESS_DENIED')
  }
  if (conv.createdById === userId || member.role === 'OWNER') {
    throw new ApiError(
      400,
      'Group owner cannot leave; delete the group instead',
      'GROUP_OWNER_CANNOT_LEAVE'
    )
  }

  await messagesRepository.removeConversationMember(conversationId, userId)
  emitToUser(userId, 'conversation:deleted', { conversationId })
  emitToConversation(conversationId, 'conversation:member_left', { conversationId, userId })

  return { conversationId, left: true }
}

export const messagesService = {
  isMember,
  getUserConversationIds,
  getConversations,
  getOrCreateDirectConversation,
  createGroupConversation,
  deleteGroupConversation,
  leaveGroupConversation,
  getMessages,
  sendMessage,
  markAsRead
}
