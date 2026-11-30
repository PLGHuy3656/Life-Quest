import http from 'http'
import app from './app.js'
import prisma from './config/database.js'
import { startScheduledJobs, stopScheduledJobs } from './jobs/index.js'
import { initSocketServer } from './realtime/socketServer.js'

const PORT = process.env.PORT || 3000

startScheduledJobs()

const server = http.createServer(app)
initSocketServer(server)

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`LifeQuest API & Socket.IO is running on port ${PORT}`)
})

let isShuttingDown = false

const gracefulShutdown = async (signal) => {
  if (isShuttingDown) return
  isShuttingDown = true

  // eslint-disable-next-line no-console
  console.log(`Received ${signal}. Stopping scheduled jobs and closing HTTP server...`)
  stopScheduledJobs()

  server.close(async () => {
    try {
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
