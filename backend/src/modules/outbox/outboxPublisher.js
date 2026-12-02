import crypto from 'node:crypto'
import { buildEventEnvelope } from './outboxContract.js'
import { outboxRepository } from './outboxRepository.js'

const DEFAULT_POLL_MS = 1000
const DEFAULT_BATCH_SIZE = 20
const DEFAULT_LEASE_MS = 30000
const DEFAULT_TIMEOUT_MS = 5000
const DEFAULT_BASE_BACKOFF_MS = 2000
const MAX_BACKOFF_MS = 60000

const workerId = `outbox-pub-${process.pid}-${crypto.randomBytes(3).toString('hex')}`

let timer = null
let inFlightPromise = null
let running = false

const stats = {
  workerId,
  startedAt: null,
  lastTickAt: null,
  lastError: null,
  publishedCount: 0,
  retryCount: 0,
  deadLetterCount: 0,
  recoveredClaimsCount: 0
}

const computeBackoffMs = (attemptCount, retryAfterHeader = null) => {
  if (retryAfterHeader) {
    const secs = Number(retryAfterHeader)
    if (Number.isFinite(secs) && secs > 0) {
      return Math.min(MAX_BACKOFF_MS, secs * 1000)
    }
  }
  const base = Number(process.env.OUTBOX_RETRY_BASE_MS || DEFAULT_BASE_BACKOFF_MS)
  return Math.min(MAX_BACKOFF_MS, base * Math.pow(2, Math.max(0, attemptCount - 1)))
}

const deliverToNiFi = async (envelope, { ingressUrl, ingressToken, timeoutMs }) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const headers = {
      'Content-Type': 'application/json',
      'X-LifeQuest-Event-Id': envelope.eventId,
      'X-LifeQuest-Event-Type': envelope.eventType,
      'X-LifeQuest-Schema-Version': String(envelope.schemaVersion)
    }
    if (ingressToken) {
      headers['X-LifeQuest-Ingress-Token'] = ingressToken
    }

    const response = await fetch(ingressUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(envelope),
      signal: controller.signal
    })

    const retryAfter = response.headers.get('retry-after')
    let responseText = ''
    try {
      responseText = await response.text()
    } catch {
      responseText = ''
    }
    return { ok: response.ok, status: response.status, retryAfter, responseText }
  } finally {
    clearTimeout(timeout)
  }
}

export const publishPendingBatchOnce = async (options = {}) => {
  const ingressUrl = options.ingressUrl ?? process.env.NIFI_INGRESS_URL
  if (!ingressUrl) {
    return { skipped: true, reason: 'NIFI_INGRESS_URL_NOT_CONFIGURED', processed: 0 }
  }

  const ingressToken = options.ingressToken ?? process.env.NIFI_INGRESS_TOKEN ?? ''
  const batchSize = Number(options.batchSize ?? process.env.OUTBOX_BATCH_SIZE ?? DEFAULT_BATCH_SIZE)
  const leaseMs = Number(options.leaseMs ?? process.env.OUTBOX_LEASE_MS ?? DEFAULT_LEASE_MS)
  const timeoutMs = Number(options.timeoutMs ?? process.env.OUTBOX_HTTP_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS)
  const ackMode = options.ackMode ?? process.env.OUTBOX_ACK_MODE ?? 'NIFI_CUSTODY'

  stats.lastTickAt = new Date().toISOString()

  const recovered = await outboxRepository.recoverExpiredClaims(new Date())
  stats.recoveredClaimsCount += recovered

  const claimed = await outboxRepository.claimPendingBatch({
    workerId: options.workerId || workerId,
    batchSize,
    leaseMs,
    now: new Date()
  })

  if (claimed.length === 0) {
    return { skipped: false, recovered, processed: 0, delivered: 0, retried: 0, deadLettered: 0 }
  }

  let delivered = 0
  let retried = 0
  let deadLettered = 0

  for (const row of claimed) {
    const envelope = buildEventEnvelope(row)
    try {
      const res = await deliverToNiFi(envelope, { ingressUrl, ingressToken, timeoutMs })
      if (res.ok) {
        if (ackMode !== 'DOWNSTREAM') {
          await outboxRepository.markDelivered(row.id, new Date())
        }
        delivered += 1
        stats.publishedCount += 1
        stats.lastError = null
        continue
      }

      if (res.status === 401 || res.status === 403) {
        await outboxRepository.moveToDeadLetter(row, {
          failureCategory: 'AUTH_FAILED',
          lastErrorCode: `HTTP_${res.status}`,
          lastErrorMessage: 'NiFi ingress authentication/authorization failed'
        })
        deadLettered += 1
        stats.deadLetterCount += 1
        continue
      }

      if (res.status === 400 || res.status === 422) {
        await outboxRepository.moveToDeadLetter(row, {
          failureCategory: 'SCHEMA_INVALID',
          lastErrorCode: `HTTP_${res.status}`,
          lastErrorMessage: res.responseText.slice(0, 300) || 'Permanent payload rejection'
        })
        deadLettered += 1
        stats.deadLetterCount += 1
        continue
      }

      if (row.attemptCount >= row.maxAttempts) {
        await outboxRepository.moveToDeadLetter(row, {
          failureCategory: 'MAX_RETRIES_EXCEEDED',
          lastErrorCode: `HTTP_${res.status}`,
          lastErrorMessage: res.responseText.slice(0, 300) || `Exhausted ${row.maxAttempts} attempts`
        })
        deadLettered += 1
        stats.deadLetterCount += 1
      } else {
        const delayMs = computeBackoffMs(row.attemptCount, res.retryAfter)
        await outboxRepository.scheduleRetry(row.id, {
          nextAttemptAt: new Date(Date.now() + delayMs),
          lastErrorCode: res.status === 429 ? 'HTTP_429' : `HTTP_${res.status}`,
          lastErrorMessage: res.responseText.slice(0, 300) || `Transient HTTP ${res.status}`
        })
        retried += 1
        stats.retryCount += 1
      }
    } catch (err) {
      const code = err?.name === 'AbortError' ? 'HTTP_TIMEOUT' : 'NETWORK_ERROR'
      const message = err?.message || 'Failed to connect to NiFi ingress'
      stats.lastError = `${code}: ${message}`
      if (row.attemptCount >= row.maxAttempts) {
        await outboxRepository.moveToDeadLetter(row, {
          failureCategory: 'MAX_RETRIES_EXCEEDED',
          lastErrorCode: code,
          lastErrorMessage: message
        })
        deadLettered += 1
        stats.deadLetterCount += 1
      } else {
        const delayMs = computeBackoffMs(row.attemptCount)
        await outboxRepository.scheduleRetry(row.id, {
          nextAttemptAt: new Date(Date.now() + delayMs),
          lastErrorCode: code,
          lastErrorMessage: message
        })
        retried += 1
        stats.retryCount += 1
      }
    }
  }

  return { skipped: false, recovered, processed: claimed.length, delivered, retried, deadLettered }
}

export const startOutboxPublisher = () => {
  if (running) return
  if (process.env.OUTBOX_PUBLISHER_ENABLED !== 'true' || !process.env.NIFI_INGRESS_URL) {
    return
  }
  running = true
  stats.startedAt = new Date().toISOString()
  const pollMs = Math.max(250, Number(process.env.OUTBOX_POLL_MS || DEFAULT_POLL_MS))

  const tick = async () => {
    if (!running) return
    if (inFlightPromise) return
    inFlightPromise = publishPendingBatchOnce()
      .catch((err) => {
        stats.lastError = err?.message || 'Publisher tick failed'
      })
      .finally(() => {
        inFlightPromise = null
      })
    await inFlightPromise
  }

  timer = setInterval(() => {
    void tick()
  }, pollMs)
  if (typeof timer.unref === 'function') timer.unref()
}

export const stopOutboxPublisher = async (timeoutMs = 5000) => {
  running = false
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  if (inFlightPromise) {
    await Promise.race([
      inFlightPromise,
      new Promise((resolve) => setTimeout(resolve, timeoutMs))
    ])
  }
}

export const getOutboxPublisherHealth = () => ({
  enabled: process.env.OUTBOX_PUBLISHER_ENABLED === 'true',
  running,
  ingressConfigured: Boolean(process.env.NIFI_INGRESS_URL),
  ...stats
})
