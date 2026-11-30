import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'
import { messagesService } from '../modules/messages/messagesService.js'

const IS_PRODUCTION = process.env.NODE_ENV === 'production' || process.env.BUILD_MODE === 'production'
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || (IS_PRODUCTION ? null : 'access_secret_default')
const DEFAULT_DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173']

const parseAllowedOrigins = () => {
  const raw = process.env.CORS_ORIGINS
  if (!raw || !raw.trim()) {
    return isProductionOrigins()
  }
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item !== '*')
}

const isProductionOrigins = () => (IS_PRODUCTION ? [] : DEFAULT_DEV_ORIGINS)

let ioInstance = null

export const getIO = () => ioInstance

export const emitToUser = (userId, event, data) => {
  if (!ioInstance || !userId) return
  ioInstance.to(`user:${userId}`).emit(event, data)
}

export const emitToConversation = (conversationId, event, data) => {
  if (!ioInstance || !conversationId) return
  ioInstance.to(`conv:${conversationId}`).emit(event, data)
}

export const joinUserToConversationRoom = (userId, conversationId) => {
  if (!ioInstance || !userId || !conversationId) return
  ioInstance.in(`user:${userId}`).socketsJoin(`conv:${conversationId}`)
}

export const initSocketServer = (httpServer) => {
  if (!ACCESS_SECRET) {
    throw new Error('JWT_ACCESS_SECRET must be configured in production')
  }

  const io = new Server(httpServer, {
    cors: {
      origin: parseAllowedOrigins(),
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: true
    }
  })

  // Handshake JWT authentication middleware
  io.use((socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token
      const headerAuth = socket.handshake.headers?.authorization
      let token = authToken

      if (!token && headerAuth && headerAuth.startsWith('Bearer ')) {
        token = headerAuth.split(' ')[1]
      } else if (token && typeof token === 'string' && token.startsWith('Bearer ')) {
        token = token.split(' ')[1]
      }

      if (!token) {
        return next(new Error('AUTHENTICATION_REQUIRED'))
      }

      const payload = jwt.verify(token, ACCESS_SECRET)
      socket.userId = payload.sub
      socket.user = {
        id: payload.sub,
        email: payload.email,
        username: payload.username,
        status: payload.status
      }

      return next()
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return next(new Error('TOKEN_EXPIRED'))
      }
      return next(new Error('INVALID_TOKEN'))
    }
  })

  io.on('connection', async (socket) => {
    const userId = socket.userId
    socket.join(`user:${userId}`)

    // Auto-join all conversations where user is a member
    try {
      const conversationIds = await messagesService.getUserConversationIds(userId)
      for (const convId of conversationIds) {
        socket.join(`conv:${convId}`)
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(`[Socket.IO] Failed to auto-join conversations for user ${userId}:`, error?.message || error)
    }

    // Join a specific conversation room after membership check
    socket.on('conversation:join', async (payload, ack) => {
      try {
        const conversationId = payload?.conversationId
        if (!conversationId) {
          return ack?.({ ok: false, error: 'CONVERSATION_ID_REQUIRED' })
        }

        const isMember = await messagesService.isMember(userId, conversationId)
        if (!isMember) {
          return ack?.({ ok: false, error: 'CONVERSATION_ACCESS_DENIED' })
        }

        socket.join(`conv:${conversationId}`)
        return ack?.({ ok: true, conversationId })
      } catch (error) {
        return ack?.({ ok: false, error: error?.message || 'JOIN_FAILED' })
      }
    })

    // Send message: persist to PostgreSQL first via messagesService (which emits message:new)
    socket.on('message:send', async (payload, ack) => {
      try {
        const conversationId = payload?.conversationId
        if (!conversationId) {
          return ack?.({ ok: false, error: 'CONVERSATION_ID_REQUIRED' })
        }

        const savedMessage = await messagesService.sendMessage(userId, conversationId, {
          type: payload.type || 'TEXT',
          content: payload.content ?? null,
          metadata: payload.metadata ?? null,
          clientTempId: payload.clientTempId ?? null,
          mediaIds: payload.mediaIds || []
        })

        return ack?.({ ok: true, data: savedMessage })
      } catch (error) {
        return ack?.({
          ok: false,
          error: error?.errorCode || 'MESSAGE_SEND_FAILED',
          message: error?.message || 'Failed to send message'
        })
      }
    })

    // Typing indicators
    socket.on('typing:start', ({ conversationId } = {}) => {
      if (!conversationId) return
      socket.to(`conv:${conversationId}`).emit('typing:updated', {
        conversationId,
        userId,
        isTyping: true
      })
    })

    socket.on('typing:stop', ({ conversationId } = {}) => {
      if (!conversationId) return
      socket.to(`conv:${conversationId}`).emit('typing:updated', {
        conversationId,
        userId,
        isTyping: false
      })
    })
  })

  ioInstance = io
  return io
}
