import express from 'express'
import path from 'path'
import corsMiddleware from './common/middleware/cors.js'
import errorHandler from './common/errors/errorHandler.js'
import { routes } from './routes/index.js'
import { registerNotificationListeners } from './common/events/registerNotificationListeners.js'

const app = express()

registerNotificationListeners()

app.use(corsMiddleware)
app.use(express.json())
app.use('/uploads', express.static(path.resolve('uploads')))

app.use('/api/v1', routes)


// Xử lý lỗi tập trung
app.use(errorHandler)

export default app