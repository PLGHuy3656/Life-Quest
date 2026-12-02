import crypto from 'node:crypto'
import prisma from '../../config/database.js'
import { buildEventEnvelope, OUTBOX_SCHEMA_VERSION, sanitizePayload } from './outboxContract.js'

const enqueueOutboxEvent = async (
  db,
  {
    eventType,
    schemaVersion = OUTBOX_SCHEMA_VERSION,
    occurredAt = new Date(),
    actorId = null,
    audienceUserIds = [],
    resourceType = null,
    resourceId = null,
    idempotencyKey,
    privacyClass = 'INTERNAL_MINIMAL',
    payload = {},
    maxAttempts = 5
  }
) => {
  const client = db || prisma
  const cleanAudience = Array.from(
    new Set((Array.isArray(audienceUserIds) ? audienceUserIds : []).filter((id) => typeof id === 'string' && id.trim()))
  )
  const key = idempotencyKey || `${eventType}:${resourceId || 'none'}:${crypto.randomUUID()}`

  try {
    return await client.outboxEvent.create({
      data: {
        eventType,
        schemaVersion,
        occurredAt,
        actorId,
        audienceUserIds: cleanAudience,
        resourceType,
        resourceId,
        idempotencyKey: key,
        privacyClass,
        payload: sanitizePayload(payload),
        status: 'PENDING',
        maxAttempts
      }
    })
  } catch (err) {
    if (err?.code === 'P2002') {
      return await client.outboxEvent.findUnique({ where: { idempotencyKey: key } })
    }
    throw err
  }
}

const recoverExpiredClaims = async (now = new Date()) => {
  const result = await prisma.outboxEvent.updateMany({
    where: {
      status: 'CLAIMED',
      leaseExpiresAt: { lt: now }
    },
    data: {
      status: 'PENDING',
      claimedBy: null,
      claimedAt: null,
      leaseExpiresAt: null,
      nextAttemptAt: now,
      lastErrorCode: 'LEASE_EXPIRED',
      lastErrorMessage: 'Recovered expired publisher claim lease'
    }
  })
  return result.count
}

const claimPendingBatch = async ({ workerId, batchSize = 20, leaseMs = 30000, now = new Date() }) => {
  const leaseExpiresAt = new Date(now.getTime() + leaseMs)

  return await prisma.$transaction(async (tx) => {
    const candidates = await tx.$queryRaw`
      SELECT "id"
      FROM "OutboxEvent"
      WHERE "status" = 'PENDING'::"OutboxStatus"
        AND "nextAttemptAt" <= ${now}
      ORDER BY "nextAttemptAt" ASC, "createdAt" ASC
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    `

    if (!candidates || candidates.length === 0) return []
    const ids = candidates.map((r) => r.id)

    await tx.outboxEvent.updateMany({
      where: { id: { in: ids } },
      data: {
        status: 'CLAIMED',
        claimedBy: workerId,
        claimedAt: now,
        leaseExpiresAt,
        attemptCount: { increment: 1 }
      }
    })

    return await tx.outboxEvent.findMany({
      where: { id: { in: ids } },
      orderBy: [{ nextAttemptAt: 'asc' }, { createdAt: 'asc' }]
    })
  })
}

const markDelivered = async (eventId, deliveredAt = new Date()) => {
  return await prisma.outboxEvent.updateMany({
    where: { id: eventId },
    data: {
      status: 'DELIVERED',
      deliveredAt,
      claimedBy: null,
      leaseExpiresAt: null,
      lastErrorCode: null,
      lastErrorMessage: null
    }
  })
}

const scheduleRetry = async (eventId, { nextAttemptAt, lastErrorCode, lastErrorMessage }) => {
  return await prisma.outboxEvent.update({
    where: { id: eventId },
    data: {
      status: 'PENDING',
      nextAttemptAt,
      claimedBy: null,
      claimedAt: null,
      leaseExpiresAt: null,
      lastErrorCode: lastErrorCode ? String(lastErrorCode).slice(0, 80) : null,
      lastErrorMessage: lastErrorMessage ? String(lastErrorMessage).slice(0, 500) : null
    }
  })
}

const moveToDeadLetter = async (eventRow, { failureCategory, lastErrorCode, lastErrorMessage }) => {
  const envelope = buildEventEnvelope(eventRow)
  return await prisma.$transaction(async (tx) => {
    await tx.outboxEvent.update({
      where: { id: eventRow.id },
      data: {
        status: 'DEAD_LETTERED',
        claimedBy: null,
        leaseExpiresAt: null,
        lastErrorCode: lastErrorCode ? String(lastErrorCode).slice(0, 80) : null,
        lastErrorMessage: lastErrorMessage ? String(lastErrorMessage).slice(0, 500) : null
      }
    })

    return await tx.outboxDeadLetter.upsert({
      where: { eventId: eventRow.id },
      create: {
        eventId: eventRow.id,
        eventType: eventRow.eventType,
        schemaVersion: eventRow.schemaVersion,
        failureCategory,
        attemptCount: eventRow.attemptCount,
        lastErrorCode: lastErrorCode ? String(lastErrorCode).slice(0, 80) : null,
        lastErrorMessage: lastErrorMessage ? String(lastErrorMessage).slice(0, 500) : null,
        envelope
      },
      update: {
        failureCategory,
        attemptCount: eventRow.attemptCount,
        lastErrorCode: lastErrorCode ? String(lastErrorCode).slice(0, 80) : null,
        lastErrorMessage: lastErrorMessage ? String(lastErrorMessage).slice(0, 500) : null,
        envelope,
        failedAt: new Date()
      }
    })
  })
}

const listDeadLetters = async (limit = 50) => {
  return await prisma.outboxDeadLetter.findMany({
    orderBy: { failedAt: 'desc' },
    take: Math.min(100, Math.max(1, Number(limit) || 50))
  })
}

const replayDeadLetter = async (eventId) => {
  return await prisma.$transaction(async (tx) => {
    const dlq = await tx.outboxDeadLetter.findUnique({ where: { eventId } })
    if (!dlq) return null

    const now = new Date()
    const existing = await tx.outboxEvent.findUnique({ where: { id: eventId } })
    if (existing) {
      await tx.outboxEvent.update({
        where: { id: eventId },
        data: {
          status: 'PENDING',
          attemptCount: 0,
          nextAttemptAt: now,
          claimedBy: null,
          claimedAt: null,
          leaseExpiresAt: null,
          lastErrorCode: null,
          lastErrorMessage: null
        }
      })
    }

    return await tx.outboxDeadLetter.update({
      where: { eventId },
      data: {
        replayedAt: now,
        replayCount: { increment: 1 }
      }
    })
  })
}

const getDiagnostics = async () => {
  const [grouped, oldestPending, dlqCount, notificationV2Count, notificationV1Count] = await Promise.all([
    prisma.outboxEvent.groupBy({
      by: ['status'],
      _count: { _all: true }
    }),
    prisma.outboxEvent.findFirst({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      select: { id: true, createdAt: true }
    }),
    prisma.outboxDeadLetter.count(),
    prisma.notification.count({ where: { deliveryVersion: 'V2' } }),
    prisma.notification.count({ where: { deliveryVersion: 'V1' } })
  ])

  const counts = { PENDING: 0, CLAIMED: 0, DELIVERED: 0, FAILED: 0, DEAD_LETTERED: 0 }
  for (const row of grouped) {
    counts[row.status] = row._count._all
  }

  return {
    outbox: {
      counts,
      oldestPendingAgeMs: oldestPending ? Math.max(0, Date.now() - oldestPending.createdAt.getTime()) : 0
    },
    dlqCount,
    notifications: {
      v1Count: notificationV1Count,
      v2Count: notificationV2Count
    }
  }
}

export const outboxRepository = {
  enqueueOutboxEvent,
  recoverExpiredClaims,
  claimPendingBatch,
  markDelivered,
  scheduleRetry,
  moveToDeadLetter,
  listDeadLetters,
  replayDeadLetter,
  getDiagnostics
}
