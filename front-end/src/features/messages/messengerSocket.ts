import { io, type Socket } from 'socket.io-client'
import { API_CONFIG } from '@/services/api/config'
import { useMessengerStore } from '@/stores/messengerStore'
import { loadHistory, refreshConversations } from './liveMessenger'

let socket: Socket | null = null
let unsubscribe: (() => void) | null = null
let refreshPending: Promise<void> | null = null
let recoveryTimer: ReturnType<typeof setInterval> | null = null

function refresh() {
  if (refreshPending) return refreshPending
  refreshPending = refreshConversations().catch(() => undefined).finally(() => { refreshPending = null })
  return refreshPending
}

export function startMessengerSocket(token: string) {
  stopMessengerSocket()
  const url = new URL(API_CONFIG.baseUrl, window.location.origin)
  socket = io(url.origin, { auth: { token }, autoConnect: true, transports: ['websocket'] })
  const current = socket
  const join = () => {
    for (const conversation of useMessengerStore.getState().conversations) {
      current.emit('conversation:join', { conversationId: conversation.id }, () => undefined)
    }
  }
  current.on('connect', () => {
    void refresh().then(() => {
      join()
      const state = useMessengerStore.getState()
      const visible = state.activeFloatingConvId || (window.location.pathname.startsWith('/messages') ? state.selectedMessengerId : null)
      if (visible) void loadHistory(visible).catch(() => undefined)
      window.dispatchEvent(new Event('messenger:invitations'))
    })
  })
  current.on('server:inbox_changed', () => { void refresh().then(join) })
  current.on('server:invitations_changed', () => window.dispatchEvent(new Event('messenger:invitations')))
  current.on('server:notification_new', (data: { id?: string; eventId?: string; type?: string }) => {
    window.dispatchEvent(new CustomEvent('lifequest:notification_new', { detail: data }))
  })
  current.on('server:conversation_changed', (data: { conversationId?: string }) => {
    const state = useMessengerStore.getState()
    const id = data?.conversationId
    if (id && document.visibilityState === 'visible' &&
      ((window.location.pathname.startsWith('/messages') && id === state.selectedMessengerId) || id === state.activeFloatingConvId)) {
      void loadHistory(id).catch(() => refresh())
    } else void refresh()
  })
  current.on('server:typing', (data: { conversationId: string; userId: string; typing: boolean }) => {
    window.dispatchEvent(new CustomEvent('messenger:typing', { detail: data }))
  })
  unsubscribe = useMessengerStore.subscribe((state, previous) => {
    if (state.conversations !== previous.conversations && current.connected) join()
  })
  recoveryTimer = setInterval(() => { void refresh() }, 30000)
}

export function stopMessengerSocket() {
  unsubscribe?.()
  unsubscribe = null
  if (recoveryTimer) clearInterval(recoveryTimer)
  recoveryTimer = null
  socket?.disconnect()
  socket = null
}

export function sendTyping(conversationId: string, typing: boolean) {
  socket?.emit('typing:update', { conversationId, typing }, () => undefined)
}
