import app from './app.js'
import prisma from './config/database.js'
import { startScheduledJobs, stopScheduledJobs, waitForInFlightJobs } from './jobs/index.js'
import { createSocketServer } from './realtime/socketServer.js'
import { authRepository } from './modules/auth/authRepository.js'
import { messagesService } from './modules/messages/messagesService.js'
import { setMessengerGateway } from './realtime/messengerEvents.js'
import { startOutboxPublisher, stopOutboxPublisher } from './modules/outbox/outboxPublisher.js'

const PORT = process.env.PORT || 3000

startScheduledJobs()
startOutboxPublisher()

const server = app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`LifeQuest API is running on port ${PORT}`)
})

// Opt-in until the realtime foundation has completed the integration gate.
const realtime = process.env.REALTIME_ENABLED === 'true'
  ? createSocketServer(server, {
    accessSecret: process.env.JWT_ACCESS_SECRET || (process.env.NODE_ENV === 'production' || process.env.BUILD_MODE === 'production' ? null : 'access_secret_default'),
    findActiveSession: authRepository.findActiveSessionById,
    canJoinConversation: process.env.MESSENGER_ENABLED === 'true' ? messagesService.canAccessRealtime : undefined,
    sendMessage: process.env.MESSENGER_ENABLED === 'true' ? messagesService.sendMessage : undefined,
    origins: (process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter((origin) => origin && origin !== '*')
  })
  : null
if (process.env.MESSENGER_ENABLED === 'true') setMessengerGateway(realtime)

let isShuttingDown = false

const gracefulShutdown = async (signal) => {
  if (isShuttingDown) return
  isShuttingDown = true

  // eslint-disable-next-line no-console
  console.log(`Received ${signal}. Stopping scheduled jobs and closing HTTP server...`)
  stopScheduledJobs()
  void stopOutboxPublisher(4000)
  if (realtime) realtime.io.disconnectSockets(true)

  server.close(async () => {
    try {
      await waitForInFlightJobs(5000)
      await prisma.$disconnect()
    } catch {
      // ignore disconnect errors during shutdown
    }
    process.exit(0)
  })

  // Force exit safeguard if connections linger
  setTimeout(() => process.exit(1), 10000).unref()
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))
