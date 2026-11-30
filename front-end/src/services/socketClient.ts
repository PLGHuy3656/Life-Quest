import { io, type Socket } from 'socket.io-client'
import { aiNotificationBus } from '@/services/notifications/aiNotificationBus'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'

export interface RealtimeNotificationPayload {
  id: string
  userId: string
  type: string
  title: string
  body: string
  data?: Record<string, unknown> | null
  readAt?: string | null
  createdAt: string
}

const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL as string | undefined)?.trim() || undefined

class SocketClient {
  private socket: Socket | null = null
  private currentToken: string | null = null
  private notificationListeners = new Set<(notif: RealtimeNotificationPayload) => void>()

  connect(accessToken: string): Socket | null {
    const token = accessToken.trim()
    if (!token) {
      this.disconnect()
      return null
    }

    if (this.socket && this.currentToken === token) {
      if (!this.socket.connected) {
        this.socket.connect()
      }
      return this.socket
    }

    this.disconnect()
    this.currentToken = token

    const socketOptions = {
      auth: { token },
      transports: ['websocket', 'polling'],
      autoConnect: true
    }
    const socket = SOCKET_URL ? io(SOCKET_URL, socketOptions) : io(socketOptions)

    socket.on('notification:new', (notification: RealtimeNotificationPayload) => {
      const category =
        notification.type?.includes('streak') || notification.type?.includes('duo')
          ? 'GROUP_STREAK'
          : 'PROGRESS'

      aiNotificationBus.push({
        title: notification.title || 'Thông báo mới',
        body: notification.body || '',
        category,
        priority: 'NORMAL'
      })

      foxDialogueBus.emitCustomBubble({
        text: `${notification.title}: ${notification.body}`,
        emotion: 'happy',
        durationMs: 5500
      })

      this.notificationListeners.forEach((fn) => fn(notification))
    })

    this.socket = socket
    return socket
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners()
      this.socket.disconnect()
      this.socket = null
    }
    this.currentToken = null
  }

  getSocket(): Socket | null {
    return this.socket
  }

  subscribeNotifications(listener: (notif: RealtimeNotificationPayload) => void): () => void {
    this.notificationListeners.add(listener)
    return () => {
      this.notificationListeners.delete(listener)
    }
  }

  on<T = unknown>(event: string, handler: (payload: T) => void): () => void {
    const s = this.socket
    if (!s) return () => undefined
    s.on(event, handler as (...args: unknown[]) => void)
    return () => {
      s.off(event, handler as (...args: unknown[]) => void)
    }
  }

  joinConversation(conversationId: string): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      if (!this.socket?.connected) {
        resolve({ ok: false, error: 'SOCKET_NOT_CONNECTED' })
        return
      }
      this.socket.emit('conversation:join', { conversationId }, (ack: { ok: boolean; error?: string }) => {
        resolve(ack ?? { ok: true })
      })
    })
  }

  sendMessage<T = unknown>(payload: {
    conversationId: string
    type?: string
    content?: string | null
    metadata?: Record<string, unknown> | null
    clientTempId?: string | null
    mediaIds?: string[]
  }): Promise<{ ok: boolean; data?: T; error?: string; message?: string }> {
    return new Promise((resolve) => {
      if (!this.socket?.connected) {
        resolve({ ok: false, error: 'SOCKET_NOT_CONNECTED' })
        return
      }
      this.socket.emit(
        'message:send',
        payload,
        (ack: { ok: boolean; data?: T; error?: string; message?: string }) => {
          resolve(ack ?? { ok: false, error: 'NO_ACK' })
        }
      )
    })
  }

  emitTypingStart(conversationId: string): void {
    this.socket?.emit('typing:start', { conversationId })
  }

  emitTypingStop(conversationId: string): void {
    this.socket?.emit('typing:stop', { conversationId })
  }
}

export const socketClient = new SocketClient()
