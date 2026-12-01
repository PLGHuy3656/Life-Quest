import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { friendsRepository } from '../friends/friendsRepository.js'

// Reconciles contributor directKey and transactional message creation.
// The module remains unmounted until migration and group/Media gates pass.
const unavailable = () => new ApiError(404, 'Conversation unavailable', 'CONVERSATION_NOT_FOUND')

async function activeMember(db, userId, conversationId) {
  const member = await db.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    include: { conversation: { include: { members: true } } }
  })
  if (!member || member.leftAt || member.conversation.dissolvedAt) throw unavailable()
  return member
}

async function requireDirectFriendship(db, conversation) {
  const peers = conversation.members.filter((member) => !member.leftAt)
  if (peers.length !== 2) throw unavailable()
  const relationship = await friendsRepository.findRelationshipBetween(peers[0].userId, peers[1].userId, db)
  if (relationship?.status !== 'ACCEPTED') {
    throw new ApiError(403, 'Messaging requires an accepted friendship', 'MESSAGING_FORBIDDEN')
  }
}

async function getOrCreateDirectConversation(userId, targetUserId) {
  if (userId === targetUserId) throw new ApiError(400, 'Invalid target user', 'INVALID_TARGET_USER')
  const ids = [userId, targetUserId].sort()
  const directKey = ids.join(':')
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:direct:' + directKey)
    const relationship = await friendsRepository.findRelationshipBetween(userId, targetUserId, tx)
    if (relationship?.status !== 'ACCEPTED') throw new ApiError(403, 'Messaging requires an accepted friendship', 'MESSAGING_FORBIDDEN')
    const target = await tx.user.findFirst({ where: { id: targetUserId, status: 'ACTIVE', deletedAt: null }, select: { id: true } })
    if (!target) throw unavailable()
    const existing = await tx.conversation.findUnique({ where: { directKey } })
    if (existing) return existing
    return tx.conversation.create({
      data: { type: 'DIRECT', directKey, createdById: userId, members: { create: ids.map((id) => ({ userId: id })) } }
    })
  })
}

async function sendMessage(userId, conversationId, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some((key) => !['type', 'content', 'clientTempId', 'metadata', 'mediaIds'].includes(key)) ||
      (input.type ?? 'TEXT') !== 'TEXT' || typeof input.content !== 'string' ||
      !input.content.trim() || input.content.length > 4000 || typeof input.clientTempId !== 'string' ||
      !input.clientTempId.trim() || input.clientTempId.length > 100 ||
      input.metadata != null || input.mediaIds?.length) {
    throw new ApiError(400, 'Invalid or unsupported message', 'MESSAGE_INVALID')
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:conversation:' + conversationId)
    const member = await activeMember(tx, userId, conversationId)
    if (member.conversation.type === 'DIRECT') await requireDirectFriendship(tx, member.conversation)
    const previous = await tx.message.findUnique({
      where: { conversationId_senderId_clientTempId: { conversationId, senderId: userId, clientTempId: input.clientTempId } }
    })
    if (previous) {
      if (member.conversation.type === 'GROUP' && previous.createdAt < member.joinedAt) throw unavailable()
      if (previous.content !== input.content.trim() || previous.type !== 'TEXT') {
        throw new ApiError(409, 'Message request identity conflict', 'MESSAGE_IDEMPOTENCY_CONFLICT')
      }
      return previous
    }
    const message = await tx.message.create({
      data: { conversationId, senderId: userId, type: 'TEXT', content: input.content.trim(), clientTempId: input.clientTempId }
    })
    await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: message.createdAt } })
    return message
  })
}

async function getMessages(userId, conversationId, { cursor, limit = 20 } = {}) {
  const member = await activeMember(prisma, userId, conversationId)
  const boundary = member.conversation.type === 'GROUP' ? member.joinedAt : undefined
  const where = { conversationId, deletedAt: null, ...(boundary ? { createdAt: { gte: boundary } } : {}) }
  if (cursor) {
    const item = await prisma.message.findFirst({ where: { ...where, id: cursor } })
    if (!item) throw unavailable()
    where.OR = [{ createdAt: { lt: item.createdAt } }, { createdAt: item.createdAt, id: { lt: item.id } }]
  }
  const take = Math.min(100, Math.max(1, Number(limit) || 20))
  const rows = await prisma.message.findMany({ where, take: take + 1, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] })
  const hasMore = rows.length > take
  const messages = rows.slice(0, take)
  return { messages, pagination: { hasMore, nextCursor: hasMore ? messages[messages.length - 1].id : null, limit: take } }
}

async function getConversations(userId) {
  const memberships = await prisma.conversationMember.findMany({
    where: { userId, leftAt: null, conversation: { dissolvedAt: null } },
    include: { conversation: { include: { members: { where: { leftAt: null }, include: {
      user: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
    } } } } }
  })
  return Promise.all(memberships.map(async (member) => {
    const conversation = member.conversation
    const boundary = conversation.type === 'GROUP' ? member.joinedAt : undefined
    const where = { conversationId: conversation.id, deletedAt: null, ...(boundary ? { createdAt: { gte: boundary } } : {}) }
    const prior = member.lastReadMessageId
      ? await prisma.message.findFirst({ where: { id: member.lastReadMessageId, conversationId: conversation.id } })
      : null
    const newer = prior
      ? { OR: [{ createdAt: { gt: prior.createdAt } }, { createdAt: prior.createdAt, id: { gt: prior.id } }] }
      : {}
    const [lastMessage, unreadCount] = await Promise.all([
      prisma.message.findFirst({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }),
      prisma.message.count({ where: { ...where, ...newer, senderId: { not: userId } } })
    ])
    return { ...conversation, lastMessage, unreadCount }
  }))
}

async function inviteMember(tx, conversationId, inviterId, recipientId) {
  if (inviterId === recipientId) throw new ApiError(400, 'Invalid invitee', 'INVALID_TARGET_USER')
  const inviter = await activeMember(tx, inviterId, conversationId)
  if (inviter.conversation.type !== 'GROUP') throw unavailable()
  const relationship = await friendsRepository.findRelationshipBetween(inviterId, recipientId, tx)
  if (relationship?.status !== 'ACCEPTED') throw new ApiError(403, 'Invitation requires an accepted friendship', 'INVITE_FORBIDDEN')
  const recipient = await tx.user.findFirst({ where: { id: recipientId, status: 'ACTIVE', deletedAt: null }, select: { id: true } })
  if (!recipient) throw unavailable()
  const existingMember = await tx.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId: recipientId } }
  })
  if (existingMember && !existingMember.leftAt) throw new ApiError(409, 'Already a member', 'ALREADY_MEMBER')
  const pending = await tx.groupInvitation.findFirst({ where: { conversationId, recipientId, status: 'PENDING' } })
  if (pending) return pending
  return tx.groupInvitation.create({ data: { conversationId, inviterId, recipientId } })
}

async function createGroupConversation(userId, { name, memberIds }) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 200 ||
      !Array.isArray(memberIds) || memberIds.length > 50 || new Set(memberIds).size !== memberIds.length) {
    throw new ApiError(400, 'Invalid group', 'GROUP_INVALID')
  }
  return prisma.$transaction(async (tx) => {
    const conversation = await tx.conversation.create({
      data: { type: 'GROUP', name: name.trim(), createdById: userId,
        members: { create: { userId, role: 'OWNER' } } }
    })
    const invitations = []
    for (const recipientId of memberIds) {
      invitations.push(await inviteMember(tx, conversation.id, userId, recipientId))
    }
    return { conversation, invitations }
  })
}

async function createGroupInvitation(userId, conversationId, recipientId) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:conversation:' + conversationId)
    return inviteMember(tx, conversationId, userId, recipientId)
  })
}

async function respondToInvitation(userId, invitationId, accept) {
  if (typeof accept !== 'boolean') throw new ApiError(400, 'Invalid response', 'INVITE_INVALID')
  return prisma.$transaction(async (tx) => {
    const initial = await tx.groupInvitation.findUnique({ where: { id: invitationId } })
    if (!initial || initial.recipientId !== userId) throw unavailable()
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:conversation:' + initial.conversationId)
    const invitation = await tx.groupInvitation.findUnique({ where: { id: invitationId } })
    if (!invitation || invitation.status !== 'PENDING') throw unavailable()
    if (accept) {
      await activeMember(tx, invitation.inviterId, invitation.conversationId)
      const relation = await friendsRepository.findRelationshipBetween(invitation.inviterId, userId, tx)
      if (relation?.status !== 'ACCEPTED') throw new ApiError(403, 'Invitation unavailable', 'INVITE_FORBIDDEN')
      const current = await tx.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId: invitation.conversationId, userId } }
      })
      if (current && !current.leftAt) throw new ApiError(409, 'Already a member', 'ALREADY_MEMBER')
      const joinedAt = new Date()
      await tx.conversationMember.upsert({
        where: { conversationId_userId: { conversationId: invitation.conversationId, userId } },
        create: { conversationId: invitation.conversationId, userId, joinedAt },
        update: { role: 'MEMBER', leftAt: null, joinedAt, lastReadMessageId: null }
      })
    }
    return tx.groupInvitation.update({
      where: { id: invitationId },
      data: { status: accept ? 'ACCEPTED' : 'REJECTED', respondedAt: new Date() }
    })
  })
}

async function leaveGroupConversation(userId, conversationId) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:conversation:' + conversationId)
    const member = await activeMember(tx, userId, conversationId)
    if (member.conversation.type !== 'GROUP') throw unavailable()
    if (member.role === 'OWNER') throw new ApiError(409, 'Transfer ownership before leaving', 'OWNER_TRANSFER_REQUIRED')
    return tx.conversationMember.update({ where: { id: member.id }, data: { leftAt: new Date() } })
  })
}

async function manageGroup(userId, conversationId, action) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:conversation:' + conversationId)
    const actor = await activeMember(tx, userId, conversationId)
    if (actor.conversation.type !== 'GROUP') throw unavailable()
    if (!action || typeof action !== 'object') throw new ApiError(400, 'Invalid group action', 'GROUP_INVALID')
    if (action.type === 'rename') {
      if (!['OWNER', 'ADMIN'].includes(actor.role)) throw unavailable()
      if (typeof action.name !== 'string' || !action.name.trim() || action.name.trim().length > 200) {
        throw new ApiError(400, 'Invalid group name', 'GROUP_INVALID')
      }
      return tx.conversation.update({ where: { id: conversationId }, data: { name: action.name.trim() } })
    }
    if (action.type === 'dissolve') {
      if (actor.role !== 'OWNER') throw unavailable()
      return tx.conversation.update({ where: { id: conversationId }, data: { dissolvedAt: new Date() } })
    }
    const target = await tx.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId: action.targetUserId } }
    })
    if (!target || target.leftAt || target.userId === userId) throw unavailable()
    if (action.type === 'remove') {
      if (actor.role !== 'OWNER' && !(actor.role === 'ADMIN' && target.role === 'MEMBER')) throw unavailable()
      if (target.role === 'OWNER') throw unavailable()
      return tx.conversationMember.update({ where: { id: target.id }, data: { leftAt: new Date() } })
    }
    if (actor.role !== 'OWNER') throw unavailable()
    if (action.type === 'set-role' && ['ADMIN', 'MEMBER'].includes(action.role) && target.role !== 'OWNER') {
      return tx.conversationMember.update({ where: { id: target.id }, data: { role: action.role } })
    }
    if (action.type === 'transfer') {
      await tx.conversationMember.update({ where: { id: actor.id }, data: { role: 'MEMBER' } })
      return tx.conversationMember.update({ where: { id: target.id }, data: { role: 'OWNER' } })
    }
    throw new ApiError(400, 'Invalid group action', 'GROUP_INVALID')
  })
}

async function markAsRead(userId, conversationId, messageId) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:conversation:' + conversationId)
    const member = await activeMember(tx, userId, conversationId)
    const boundary = member.conversation.type === 'GROUP' ? member.joinedAt : undefined
    const target = await tx.message.findFirst({
      where: { id: messageId, conversationId, deletedAt: null, ...(boundary ? { createdAt: { gte: boundary } } : {}) }
    })
    if (!target) throw unavailable()
    if (member.lastReadMessageId) {
      const prior = await tx.message.findFirst({ where: { id: member.lastReadMessageId, conversationId } })
      if (prior && (prior.createdAt > target.createdAt ||
          (prior.createdAt.getTime() === target.createdAt.getTime() && prior.id >= target.id))) {
        return { conversationId, userId, lastReadMessageId: prior.id }
      }
    }
    await tx.conversationMember.update({ where: { id: member.id }, data: { lastReadMessageId: target.id } })
    return { conversationId, userId, lastReadMessageId: target.id }
  })
}

async function cancelGroupInvitation(userId, invitationId) {
  return prisma.$transaction(async (tx) => {
    const initial = await tx.groupInvitation.findUnique({ where: { id: invitationId } })
    if (!initial) throw unavailable()
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:conversation:' + initial.conversationId)
    const invitation = await tx.groupInvitation.findUnique({ where: { id: invitationId } })
    const actor = await activeMember(tx, userId, initial.conversationId)
    if (!invitation || invitation.status !== 'PENDING' ||
        (invitation.inviterId !== userId && !['OWNER', 'ADMIN'].includes(actor.role))) throw unavailable()
    return tx.groupInvitation.update({ where: { id: invitationId }, data: { status: 'CANCELED', respondedAt: new Date() } })
  })
}

export const messagesService = {
  getOrCreateDirectConversation, sendMessage, getMessages, getConversations, createGroupConversation,
  createGroupInvitation, respondToInvitation, leaveGroupConversation, manageGroup,
  markAsRead, cancelGroupInvitation
}
