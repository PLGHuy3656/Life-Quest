// Notifications are hints only; REST remains authoritative after reconnect.
import prisma from '../config/database.js'

let gateway = null

export function setMessengerGateway(value) {
  gateway = value
}

export function conversationChanged(conversationId) {
  if (!gateway) return
  gateway.emitToConversation(conversationId, 'server:conversation_changed', { conversationId })
    .catch(() => process.emitWarning('Messenger realtime notification failed', { code: 'MESSENGER_REALTIME_FAILED' }))
  // A generic user-room hint also reaches clients that have not joined the room,
  // or whose membership was just revoked; it contains no conversation data.
  prisma.conversationMember.findMany({ where: { conversationId }, select: { userId: true } })
    .then((members) => Promise.all(members.map(({ userId }) => gateway.emitToUser(userId, 'server:inbox_changed', {}))))
    .catch(() => process.emitWarning('Messenger inbox notification failed', { code: 'MESSENGER_REALTIME_FAILED' }))
}

export function invitationChanged(userId) {
  if (!gateway) return
  gateway.emitToUser(userId, 'server:invitations_changed', {})
    .catch(() => process.emitWarning('Messenger invitation notification failed', { code: 'MESSENGER_REALTIME_FAILED' }))
}

export function notificationCreated(userId, payload = {}) {
  if (!gateway || !userId) return
  gateway.emitToUser(userId, 'server:notification_new', payload)
    .catch(() => process.emitWarning('Notification V2 realtime hint failed', { code: 'NOTIFICATION_REALTIME_FAILED' }))
}
