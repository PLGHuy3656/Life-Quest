import express from 'express'
import { openVerifiedTestDatabase, testApiBase } from './liveIsolation.mjs'

const url = new URL(testApiBase())
const initialCheck = await openVerifiedTestDatabase()
const database = (await initialCheck.query('SELECT current_database() AS name')).rows[0].name
await initialCheck.end()
const { default: app } = await import('../../build/src/app.js')
const server = express()

server.get('/api/v1/__test_identity', async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (req.get('x-lq-test-nonce') !== process.env.LQ_TEST_NONCE) return res.sendStatus(403)
  const client = await openVerifiedTestDatabase()
  await client.end()
  return res.json({ nonce: process.env.LQ_TEST_NONCE, database })
})

server.use(app)
const bindHost = process.env.LQ_TEST_BIND_HOST || '127.0.0.1'
const httpServer = server.listen(Number(url.port), bindHost, () => console.log('Disposable LifeQuest API ready'))
if (process.env.OUTBOX_PUBLISHER_ENABLED === 'true') {
  const { startOutboxPublisher } = await import('../../build/src/modules/outbox/outboxPublisher.js')
  startOutboxPublisher()
}
if (process.env.REALTIME_ENABLED === 'true') {
  const { createSocketServer } = await import('../../build/src/realtime/socketServer.js')
  const { authRepository } = await import('../../build/src/modules/auth/authRepository.js')
  const { messagesService } = await import('../../build/src/modules/messages/messagesService.js')
  const { setMessengerGateway } = await import('../../build/src/realtime/messengerEvents.js')
  const realtime = createSocketServer(httpServer, {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'access_secret_default',
    findActiveSession: authRepository.findActiveSessionById,
    canJoinConversation: process.env.MESSENGER_ENABLED === 'true' ? messagesService.canAccessRealtime : undefined,
    sendMessage: process.env.MESSENGER_ENABLED === 'true' ? messagesService.sendMessage : undefined,
    origins: (process.env.CORS_ORIGINS || 'http://127.0.0.1:5175,http://localhost:5175').split(',').map((o) => o.trim()).filter(Boolean)
  })
  if (process.env.MESSENGER_ENABLED === 'true') setMessengerGateway(realtime)
}
