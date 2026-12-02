import crypto from 'node:crypto'
import express from 'express'
import { StatusCodes } from 'http-status-codes'
import ApiError from '../../common/errors/ApiError.js'
import { notificationV2Service } from './notificationV2Service.js'
import { outboxRepository } from './outboxRepository.js'
import { getOutboxPublisherHealth } from './outboxPublisher.js'

const router = express.Router()

const safeTokenEqual = (provided, expected) => {
  if (!provided || !expected) return false
  const a = Buffer.from(String(provided), 'utf8')
  const b = Buffer.from(String(expected), 'utf8')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

const requireNotificationV2ServiceAuth = (req, res, next) => {
  const configuredToken = process.env.NOTIFICATION_V2_SERVICE_TOKEN
  if (!configuredToken || configuredToken.length < 16) {
    return next(
      new ApiError(
        StatusCodes.SERVICE_UNAVAILABLE,
        'Notification V2 service authentication is not configured',
        'SERVICE_AUTH_NOT_CONFIGURED'
      )
    )
  }

  const providedToken = req.get('x-lifequest-service-token')
  if (!safeTokenEqual(providedToken, configuredToken)) {
    return next(
      new ApiError(
        StatusCodes.UNAUTHORIZED,
        'Invalid or missing Notification V2 service credentials',
        'INVALID_SERVICE_TOKEN'
      )
    )
  }

  return next()
}

router.use(requireNotificationV2ServiceAuth)

router.post('/ingest', async (req, res, next) => {
  try {
    const result = await notificationV2Service.ingestNotificationEvent(req.body)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (err) {
    return next(err)
  }
})

router.get('/diagnostics', async (req, res, next) => {
  try {
    const dbDiag = await outboxRepository.getDiagnostics()
    return res.status(StatusCodes.OK).json({
      success: true,
      data: {
        ...dbDiag,
        publisher: getOutboxPublisherHealth(),
        serverTime: new Date().toISOString()
      }
    })
  } catch (err) {
    return next(err)
  }
})

router.get('/dlq', async (req, res, next) => {
  try {
    const items = await outboxRepository.listDeadLetters(req.query.limit)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: { items }
    })
  } catch (err) {
    return next(err)
  }
})

router.post('/dlq/:eventId/replay', async (req, res, next) => {
  try {
    const replayed = await outboxRepository.replayDeadLetter(req.params.eventId)
    if (!replayed) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Dead letter event not found', 'DLQ_EVENT_NOT_FOUND')
    }
    return res.status(StatusCodes.OK).json({
      success: true,
      data: replayed
    })
  } catch (err) {
    return next(err)
  }
})

export default router
