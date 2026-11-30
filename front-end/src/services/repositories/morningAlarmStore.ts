import { useAuthStore } from '@/stores/authStore'

export interface MorningAlarm {
  id: string
  userId: string
  questId?: string
  taskTitle: string
  /** 'HH:mm' (24h) */
  wakeTime: string
  enabled: boolean
  lastTriggeredDate?: string
  createdAt: string
}

type Listener = () => void

const STORAGE_PREFIX = 'lq_morning_alarms_v1::'
const listeners = new Set<Listener>()
const memoryFallback = new Map<string, MorningAlarm[]>()
const firedKeys = new Set<string>()

const MORNING_START_MIN = 5 * 60
const MORNING_END_MIN = 9 * 60

const resolveUserId = (userId?: string): string =>
  userId?.trim() || useAuthStore.getState().user?.id?.trim() || 'guest'

const storageKey = (userId?: string) => `${STORAGE_PREFIX}${resolveUserId(userId)}`

export function timeToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

/** True when 05:00 <= HH:mm <= 09:00 */
export function isMorningWakeTime(hhmm: string | null | undefined): boolean {
  if (!hhmm) return false
  const total = timeToMinutes(hhmm)
  return total !== null && total >= MORNING_START_MIN && total <= MORNING_END_MIN
}

/** Returns normalized 'HH:mm' from an ISO date string using local wall-clock time. */
export function isoToLocalHHmm(iso: string): string | null {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function normalizeHHmm(value: string): string | null {
  const total = timeToMinutes(value)
  if (total === null) return null
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

function read(userId?: string): MorningAlarm[] {
  const key = storageKey(userId)
  try {
    const raw = window.localStorage.getItem(key)
    if (raw) {
      const parsed = JSON.parse(raw) as MorningAlarm[]
      if (Array.isArray(parsed)) {
        memoryFallback.set(key, parsed)
        return parsed
      }
    }
  } catch {
    // ignore storage failure
  }
  return memoryFallback.get(key) ?? []
}

function write(list: MorningAlarm[], userId?: string): void {
  const key = storageKey(userId)
  memoryFallback.set(key, list)
  try {
    window.localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // ignore storage failure
  }
  listeners.forEach((fn) => fn())
}

/** Cached snapshot per key so useSyncExternalStore gets stable references. */
let snapshotCache: { key: string; raw: string; list: MorningAlarm[] } | null = null

export const morningAlarmStore = {
  list(userId?: string): MorningAlarm[] {
    return read(userId)
  },

  getSnapshot(userId?: string): MorningAlarm[] {
    const key = storageKey(userId)
    const list = read(userId)
    const raw = JSON.stringify(list)
    if (snapshotCache && snapshotCache.key === key && snapshotCache.raw === raw) {
      return snapshotCache.list
    }
    snapshotCache = { key, raw, list }
    return list
  },

  add(
    input: { questId?: string; taskTitle: string; wakeTime: string },
    userId?: string
  ): MorningAlarm | null {
    const wakeTime = normalizeHHmm(input.wakeTime)
    if (!wakeTime) return null
    const uid = resolveUserId(userId)
    const existing = read(uid)
    const dup = existing.find(
      (a) => a.wakeTime === wakeTime && a.taskTitle === input.taskTitle && a.questId === input.questId
    )
    if (dup) {
      if (!dup.enabled) {
        write(existing.map((a) => (a.id === dup.id ? { ...a, enabled: true } : a)), uid)
      }
      return dup
    }
    const alarm: MorningAlarm = {
      id: `morning-alarm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: uid,
      questId: input.questId,
      taskTitle: input.taskTitle,
      wakeTime,
      enabled: true,
      createdAt: new Date().toISOString()
    }
    write([...existing, alarm].sort((a, b) => a.wakeTime.localeCompare(b.wakeTime)), uid)
    return alarm
  },

  setEnabled(id: string, enabled: boolean, userId?: string): void {
    write(
      read(userId).map((a) => (a.id === id ? { ...a, enabled } : a)),
      userId
    )
  },

  remove(id: string, userId?: string): void {
    write(
      read(userId).filter((a) => a.id !== id),
      userId
    )
  },

  /** Returns alarms due exactly at `hhmm` today that were not yet fired (one fire per alarm/day). */
  consumeDue(hhmm: string, dayKey: string, userId?: string): MorningAlarm[] {
    const list = read(userId)
    const fresh: MorningAlarm[] = []
    let modified = false
    const updated = list.map((a) => {
      const isDue = a.enabled && a.wakeTime === hhmm && a.lastTriggeredDate !== dayKey
      const k = `${a.id}::${dayKey}`
      if (isDue && !firedKeys.has(k)) {
        firedKeys.add(k)
        fresh.push(a)
        modified = true
        return { ...a, lastTriggeredDate: dayKey }
      }
      return a
    })
    if (modified) {
      write(updated, userId)
    }
    return fresh
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
}
