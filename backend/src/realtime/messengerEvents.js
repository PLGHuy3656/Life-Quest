// Notifications are hints only; REST remains authoritative after reconnect.
let gateway = null

export function setMessengerGateway(value) {
  gateway = value
}

export function conversationChanged(conversationId) {
  if (!gateway) return
  gateway.emitToConversation(conversationId, 'server:conversation_changed', { conversationId })
    .catch(() => process.emitWarning('Messenger realtime notification failed', { code: 'MESSENGER_REALTIME_FAILED' }))
}

export function invitationChanged(userId) {
  if (!gateway) return
  gateway.emitToUser(userId, 'server:invitations_changed', {})
    .catch(() => process.emitWarning('Messenger invitation notification failed', { code: 'MESSENGER_REALTIME_FAILED' }))
}
