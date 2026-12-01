import { useAuthStore } from '@/stores/authStore'

type Listener = (done: boolean) => void

const listeners = new Set<Listener>()
const memoryFallback = new Map<string, boolean>()

const getTodayKey = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())

const resolveUserId = (userId?: string): string =>
  userId?.trim() || useAuthStore.getState().user?.id?.trim() || 'guest'

const getStorageKey = (userId?: string): string =>
  `lq_daily_wakeup_v1::${resolveUserId(userId)}::${getTodayKey()}`

const getVnHour = (): number => {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    hour12: false
  }).format(new Date())
  return Number(hourStr) % 24
}

export const dailyWakeupState = {
  getVnHour,
  canWakeupNow(): boolean {
    return getVnHour() >= 7
  },
  isCompleted(userId?: string): boolean {
    const key = getStorageKey(userId)
    try {
      const stored = window.localStorage.getItem(key)
      if (stored === '1') return true
      if (stored === '0') return false
    } catch {
      // ignore storage failure
    }
    return memoryFallback.get(key) ?? false
  },
  setCompleted(done: boolean, userId?: string): void {
    const key = getStorageKey(userId)
    memoryFallback.set(key, done)
    try {
      window.localStorage.setItem(key, done ? '1' : '0')
    } catch {
      // ignore storage failure
    }
    listeners.forEach((fn) => fn(this.isCompleted()))
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
}
