import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Membership remains deny-by-default until INT-01J supplies an authoritative adapter.
export function createSocketServer(httpServer, {
  accessSecret,
  findActiveSession,
  canJoinConversation = async () => false,
  sendMessage,
  origins = []
}) {
  if (!accessSecret || typeof findActiveSession !== 'function') throw new Error('Realtime authentication configuration required');
  const io = new Server(httpServer, {
    cors: {
      origin: origins,
      credentials: true
    },
    allowRequest: (req, callback) => callback(null, !req.headers.origin || origins.includes(req.headers.origin)),
    maxHttpBufferSize: 16 * 1024
  });
  async function verify(token) {
    if (typeof token !== 'string' || !token || token.length > 8192) throw new Error('AUTHENTICATION_REQUIRED');
    const claims = jwt.verify(token, accessSecret, {
      algorithms: ['HS256']
    });
    if (typeof claims !== 'object' || !uuid.test(claims.sub || '') || !uuid.test(claims.sid || '') || !Number.isInteger(claims.exp)) {
      throw new Error('INVALID_TOKEN');
    }
    const session = await findActiveSession(claims.sid);
    if (!session || session.userId !== claims.sub || session.revokedAt || new Date(session.expiresAt) <= new Date() || !session.user || session.user.status !== 'ACTIVE' || session.user.deletedAt) throw new Error('SESSION_INVALID');
    return {
      userId: claims.sub,
      sessionId: claims.sid,
      expiresAt: claims.exp * 1000
    };
  }
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    verify(token).then(identity => {
      socket.data.identity = identity;
      socket.data.token = token;
      next();
    }).catch(() => next(new Error('UNAUTHORIZED')));
  });
  io.on('connection', socket => {
    const {
      userId,
      expiresAt
    } = socket.data.identity;
    socket.join('user:' + userId);
    const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, Math.min(expiresAt - Date.now(), 2147483647)));
    const timer = setInterval(() => {
      verify(socket.data.token).catch(() => socket.disconnect(true));
    }, 5000);
    let lastTypingAt = 0;
    timer.unref();
    expiry.unref();
    socket.use((_packet, next) => {
      verify(socket.data.token).then(() => next()).catch(() => {
        next(new Error('UNAUTHORIZED'));
        socket.disconnect(true);
      });
    });
    socket.on('conversation:join', async (payload, ack) => {
      if (typeof ack !== 'function') return;
      if (!payload || Object.keys(payload).length !== 1 || typeof payload.conversationId !== 'string' || !uuid.test(payload.conversationId)) {
        return ack({
          ok: false,
          error: 'INVALID_PAYLOAD'
        });
      }
      try {
        if (!(await canJoinConversation(userId, payload.conversationId))) return ack({
          ok: false,
          error: 'FORBIDDEN'
        });
        await verify(socket.data.token);
        await socket.join('conversation:' + payload.conversationId);
        return ack({
          ok: true
        });
      } catch {
        return ack({
          ok: false,
          error: 'FORBIDDEN'
        });
      }
    });
    socket.on('message:send', async (payload, ack) => {
      if (typeof ack !== 'function') return;
      if (!sendMessage || !payload || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).some(key => !['conversationId', 'message'].includes(key)) || !uuid.test(payload.conversationId || '')) return ack({
        ok: false,
        error: 'INVALID_PAYLOAD'
      });
      try {
        const message = await sendMessage(userId, payload.conversationId, payload.message);
        await emitToConversation(payload.conversationId, 'server:conversation_changed', {
          conversationId: payload.conversationId
        });
        return ack({
          ok: true,
          message
        });
      } catch {
        return ack({
          ok: false,
          error: 'MESSAGE_UNAVAILABLE'
        });
      }
    });
    socket.on('typing:update', async (payload, ack) => {
      if (typeof ack !== 'function') return;
      if (!payload || typeof payload !== 'object' || Object.keys(payload).some(key => !['conversationId', 'typing'].includes(key)) || !uuid.test(payload.conversationId || '') || typeof payload.typing !== 'boolean' || Date.now() - lastTypingAt < 500) {
        return ack({
          ok: false,
          error: 'INVALID_PAYLOAD'
        });
      }
      lastTypingAt = Date.now();
      try {
        if (!(await canJoinConversation(userId, payload.conversationId))) return ack({
          ok: false,
          error: 'FORBIDDEN'
        });
        await verify(socket.data.token);
        await emitToConversation(payload.conversationId, 'server:typing', {
          conversationId: payload.conversationId,
          userId,
          typing: payload.typing
        });
        return ack({
          ok: true
        });
      } catch {
        return ack({
          ok: false,
          error: 'FORBIDDEN'
        });
      }
    });
    socket.on('disconnect', () => {
      clearTimeout(expiry);
      clearInterval(timer);
    });
  });
  async function emitToConversation(conversationId, event, payload) {
    if (!uuid.test(conversationId) || typeof event !== 'string' || !event.startsWith('server:')) throw new Error('INVALID_EVENT');
    const sockets = await io.in('conversation:' + conversationId).fetchSockets();
    await Promise.all(sockets.map(async socket => {
      try {
        const identity = await verify(socket.data.token);
        if (!(await canJoinConversation(identity.userId, conversationId))) {
          await socket.leave('conversation:' + conversationId);
          return;
        }
        socket.emit(event, payload);
      } catch {
        socket.disconnect(true);
      }
    }));
  }
  async function emitToUser(userId, event, payload) {
    if (!uuid.test(userId) || typeof event !== 'string' || !event.startsWith('server:')) throw new Error('INVALID_EVENT');
    const sockets = await io.in('user:' + userId).fetchSockets();
    await Promise.all(sockets.map(async socket => {
      try {
        const identity = await verify(socket.data.token);
        if (identity.userId === userId) socket.emit(event, payload);
      } catch {
        socket.disconnect(true);
      }
    }));
  }
  return {
    io,
    emitToUser,
    emitToConversation
  };
}