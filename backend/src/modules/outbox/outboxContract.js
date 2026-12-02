import { EVENT_TYPES } from '../../common/events/eventTypes.js'

export const OUTBOX_SCHEMA_VERSION = 1

export const V2_DURABLE_EVENT_TYPES = new Set([
  EVENT_TYPES.FRIEND_REQUEST_SENT,
  EVENT_TYPES.FRIEND_REQUEST_ACCEPTED,
  EVENT_TYPES.POKE_SENT,
  EVENT_TYPES.POST_REACTED,
  EVENT_TYPES.POST_COMMENTED,
  EVENT_TYPES.ACTIVITY_SHARED,
  EVENT_TYPES.COLLAB_INVITED,
  EVENT_TYPES.COLLAB_RESPONDED,
  EVENT_TYPES.CHALLENGE_INVITED,
  EVENT_TYPES.CHALLENGE_COMPLETED,
  EVENT_TYPES.SOCIAL_STREAK_FORMED,
  EVENT_TYPES.SOCIAL_STREAK_LOST,
  EVENT_TYPES.ALBUM_SHARED,
  EVENT_TYPES.MOMENT_SHARED,
  EVENT_TYPES.ACHIEVEMENT_UNLOCKED,
  EVENT_TYPES.HEART_LOST,
  EVENT_TYPES.HEART_RECOVERED_DISCIPLINE,
  EVENT_TYPES.HEART_RECOVERED_NATURAL,
  EVENT_TYPES.HEART_RECOVERED_COIN,
  'group_quest.task_assigned',
  'group_quest.task_reassigned',
  'group_quest.task_unassigned',
  'group_quest.deadline_changed',
  'group_quest.role_changed',
  'group_quest.ownership_transferred'
])

const FORBIDDEN_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'authorization',
  'cookie',
  'imageBytes',
  'buffer',
  'storagePath',
  'filePath',
  'rawBytes'
])

export const isOutboxV2Enabled = () => process.env.OUTBOX_V2_ENABLED === 'true'

export const sanitizePayload = (value, depth = 0) => {
  if (value === null || value === undefined) return null
  if (depth > 5) return '[TRUNCATED]'
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value
  }
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((item) => sanitizePayload(item, depth + 1))
  }
  if (typeof value === 'object') {
    const out = {}
    for (const [key, val] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key) || FORBIDDEN_KEYS.has(key.toLowerCase())) continue
      out[key] = sanitizePayload(val, depth + 1)
    }
    return out
  }
  return String(value)
}

export const buildEventEnvelope = (row) => ({
  eventId: row.id,
  eventType: row.eventType,
  schemaVersion: row.schemaVersion,
  occurredAt: row.occurredAt instanceof Date ? row.occurredAt.toISOString() : String(row.occurredAt),
  actorId: row.actorId ?? null,
  audienceUserIds: Array.isArray(row.audienceUserIds) ? row.audienceUserIds : [],
  resourceType: row.resourceType ?? null,
  resourceId: row.resourceId ?? null,
  idempotencyKey: row.idempotencyKey,
  privacyClass: row.privacyClass || 'INTERNAL_MINIMAL',
  payload: sanitizePayload(row.payload ?? {})
})
