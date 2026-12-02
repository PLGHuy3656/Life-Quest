import type { FoxEventName, FoxEventPayloads } from '@/mascot/FoxEventMap'

export const MASCOT_TIMEZONE = 'Asia/Ho_Chi_Minh'
export const MASCOT_MAX_QUEUE_SIZE = 8
const MAX_SEEN_EVENT_IDS = 200
const GREETING_STORAGE_PREFIX = 'lq.mascot.greeted.'

export type MascotPriority = 10 | 20 | 30 | 50 | 60

export const MASCOT_PRIORITY = {
  AMBIENT: 10 as MascotPriority,
  NORMAL: 20 as MascotPriority,
  IMPORTANT: 30 as MascotPriority,
  MAJOR: 50 as MascotPriority,
  CRITICAL: 60 as MascotPriority
} as const

export interface QueuedMascotEvent<E extends FoxEventName = FoxEventName> {
  eventId: string
  name: E
  payload?: FoxEventPayloads[E]
  priority: MascotPriority
  enqueuedAt: number
}

export type VietnamDayPhase = 'morning' | 'noon' | 'afternoon' | 'sleep'

export function getVietnamDateAndPhase(now = new Date()): { businessDay: string; hour: number; phase: VietnamDayPhase } {
  const dayFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: MASCOT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  const hourFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: MASCOT_TIMEZONE,
    hour: 'numeric',
    hour12: false
  })
  const businessDay = dayFmt.format(now)
  const rawHour = Number(hourFmt.format(now))
  const hour = Number.isFinite(rawHour) ? rawHour % 24 : 12

  let phase: VietnamDayPhase = 'afternoon'
  if (hour >= 5 && hour <= 10) phase = 'morning'
  else if (hour >= 11 && hour <= 13) phase = 'noon'
  else if (hour >= 22 || hour <= 4) phase = 'sleep'

  return { businessDay, hour, phase }
}

export function hasGreetedThisPhase(businessDay: string, phase: VietnamDayPhase): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(`${GREETING_STORAGE_PREFIX}${businessDay}:${phase}`) === '1'
  } catch {
    return false
  }
}

export function markGreetedThisPhase(businessDay: string, phase: VietnamDayPhase): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(`${GREETING_STORAGE_PREFIX}${businessDay}:${phase}`, '1')
  } catch {
    // Ignore private-mode storage errors
  }
}

export interface IncomingDomainNotification {
  id?: string
  eventId?: string | null
  type: string
  data?: Record<string, unknown> | null
}

/**
 * Maps committed Backend Notification V2 / Socket.IO events strictly onto verified FoxEventMap events.
 * Uses only real verified Gate I clips (never invents unsupported animation names).
 */
export function mapDomainNotificationToMascotEvent(
  notif: IncomingDomainNotification
): Omit<QueuedMascotEvent, 'enqueuedAt'> | null {
  const eventId = notif.eventId || notif.id || `${notif.type}:${Date.now()}`
  const data = (notif.data && typeof notif.data === 'object') ? notif.data : {}

  switch (notif.type) {
    case 'achievement.unlocked':
      return {
        eventId,
        name: 'ACHIEVEMENT_UNLOCKED',
        payload: { achievementId: typeof data.achievementId === 'string' ? data.achievementId : undefined },
        priority: MASCOT_PRIORITY.MAJOR
      }
    case 'gamification.heart_lost':
      return {
        eventId,
        name: 'QUEST_EXPIRED',
        payload: undefined,
        priority: MASCOT_PRIORITY.CRITICAL
      }
    case 'gamification.heart_recovered_discipline':
    case 'gamification.heart_recovered_natural':
    case 'gamification.heart_recovered_coin':
      return {
        eventId,
        name: 'TASK_COMPLETED',
        payload: undefined,
        priority: MASCOT_PRIORITY.IMPORTANT
      }
    case 'social_streak.formed':
      return {
        eventId,
        name: 'GROUP_STREAK_ACTIVE',
        payload: { days: typeof data.streakCount === 'number' ? data.streakCount : 3 },
        priority: MASCOT_PRIORITY.IMPORTANT
      }
    case 'social_streak.lost':
      return {
        eventId,
        name: 'GROUP_STREAK_LOST',
        payload: { previousDays: typeof data.previousStreak === 'number' ? data.previousStreak : undefined },
        priority: MASCOT_PRIORITY.CRITICAL
      }
    case 'challenge.completed': {
      const outcome = typeof data.outcome === 'string' ? data.outcome : null
      if (outcome === 'WIN') {
        return { eventId, name: 'CHALLENGE_WON', payload: { challengeId: typeof data.challengeId === 'string' ? data.challengeId : undefined }, priority: MASCOT_PRIORITY.MAJOR }
      }
      if (outcome === 'DRAW' || outcome === 'TIE') {
        return { eventId, name: 'CHALLENGE_DRAW', payload: { challengeId: typeof data.challengeId === 'string' ? data.challengeId : undefined }, priority: MASCOT_PRIORITY.IMPORTANT }
      }
      if (outcome === 'LOSE' || outcome === 'INCOMPLETE') {
        return { eventId, name: 'CHALLENGE_LOST', payload: { challengeId: typeof data.challengeId === 'string' ? data.challengeId : undefined }, priority: MASCOT_PRIORITY.IMPORTANT }
      }
      return null
    }
    case 'challenge.invite':
      return {
        eventId,
        name: 'CHALLENGE_INVITED',
        payload: { challengeId: typeof data.challengeId === 'string' ? data.challengeId : undefined },
        priority: MASCOT_PRIORITY.NORMAL
      }
    default:
      return null
  }
}

export type MascotDispatcher = <E extends FoxEventName>(name: E, payload?: FoxEventPayloads[E]) => void

/**
 * Bounded, priority-ordered, deduplicating runtime event coordinator for Fox V2.
 * Prevents low-priority ambient events from interrupting major celebrations/losses,
 * deduplicates repeated REST + Socket.IO eventIds, and guarantees clean timer disposal.
 */
export class MascotRuntimeCoordinator {
  private queue: QueuedMascotEvent[] = []
  private seenIds: string[] = []
  private seenSet = new Set<string>()
  private dispatchFn: MascotDispatcher | null = null
  private drainTimer: ReturnType<typeof setTimeout> | null = null
  private cooldownMs: number
  private disposed = false

  constructor(cooldownMs = 900) {
    this.cooldownMs = cooldownMs
  }

  attach(dispatcher: MascotDispatcher): () => void {
    this.dispatchFn = dispatcher
    this.scheduleDrain(0)
    return () => {
      if (this.dispatchFn === dispatcher) {
        this.dispatchFn = null
      }
      if (this.drainTimer !== null) {
        clearTimeout(this.drainTimer)
        this.drainTimer = null
      }
    }
  }

  enqueue<E extends FoxEventName>(event: Omit<QueuedMascotEvent<E>, 'enqueuedAt'>): boolean {
    if (this.disposed) return false
    if (this.seenSet.has(event.eventId)) return false

    this.seenSet.add(event.eventId)
    this.seenIds.push(event.eventId)
    if (this.seenIds.length > MAX_SEEN_EVENT_IDS) {
      const oldest = this.seenIds.shift()
      if (oldest) this.seenSet.delete(oldest)
    }

    const item: QueuedMascotEvent = {
      ...event,
      enqueuedAt: Date.now()
    }

    // Insert maintaining descending priority (FIFO within same priority)
    let inserted = false
    for (let i = 0; i < this.queue.length; i += 1) {
      if (item.priority > this.queue[i].priority) {
        this.queue.splice(i, 0, item)
        inserted = true
        break
      }
    }
    if (!inserted) this.queue.push(item)

    // Enforce bounded queue by dropping lowest-priority tail
    while (this.queue.length > MASCOT_MAX_QUEUE_SIZE) {
      this.queue.pop()
    }

    this.scheduleDrain(0)
    return true
  }

  private scheduleDrain(delayMs: number): void {
    if (this.disposed || !this.dispatchFn || this.queue.length === 0 || this.drainTimer !== null) {
      return
    }
    this.drainTimer = setTimeout(() => {
      this.drainTimer = null
      this.drainNext()
    }, delayMs)
  }

  private drainNext(): void {
    if (this.disposed || !this.dispatchFn || this.queue.length === 0) return
    const next = this.queue.shift()
    if (!next) return
    try {
      this.dispatchFn(next.name, next.payload)
    } catch {
      // Never allow mascot rendering errors to break primary app workflows
    }
    if (this.queue.length > 0) {
      this.scheduleDrain(this.cooldownMs)
    }
  }

  getQueueLength(): number {
    return this.queue.length
  }

  dispose(): void {
    this.disposed = true
    this.queue = []
    this.dispatchFn = null
    if (this.drainTimer !== null) {
      clearTimeout(this.drainTimer)
      this.drainTimer = null
    }
  }
}

export const mascotRuntimeCoordinator = new MascotRuntimeCoordinator()
