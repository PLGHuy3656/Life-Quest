export interface AiNotificationItem {
  id: string
  title: string
  body: string
  category: 'PROGRESS' | 'ALARM' | 'ROADMAP' | 'GROUP_STREAK' | 'WARDROBE' | 'SYSTEM'
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'
  createdAt: string
  read: boolean
}

type Listener = () => void

export interface MorningWakeupPrompt {
  taskTitle: string
  /** 'HH:mm' */
  wakeTime: string
  questId?: string
}

let notifications: AiNotificationItem[] = [
  {
    id: 'init-nudge-50',
    title: '🦊 Fox nhắc nhịp 50% hôm nay',
    body: 'Bạn đang hoàn thành 2/4 nhiệm vụ hôm nay (50%). Làm thêm 1 việc nhỏ nữa để giữ chuỗi 12 ngày nhé!',
    category: 'PROGRESS',
    priority: 'NORMAL',
    createdAt: new Date().toISOString(),
    read: false
  },
  {
    id: 'init-group-streak',
    title: '🔥 Nhóm Chạy Bộ Sáng 6h sắp rớt chuỗi',
    body: 'Nhóm mới đạt 50% (2/4). Cần thêm 1 thành viên nữa trước 23:59 để giữ chuỗi 9 ngày!',
    category: 'GROUP_STREAK',
    priority: 'HIGH',
    createdAt: new Date().toISOString(),
    read: false
  }
]

let activeToast: AiNotificationItem | null = null
let alarmModalOpen = false
let morningPrompt: MorningWakeupPrompt | null = null
const recentPushes = new Map<string, number>()
let toastTimer: number | null = null
const listeners = new Set<Listener>()

function emitChange() {
  listeners.forEach((fn) => fn())
}

export const aiNotificationBus = {
  getAll(): AiNotificationItem[] {
    return notifications
  },

  getUnreadCount(): number {
    return notifications.filter((n) => !n.read).length
  },

  getActiveToast(): AiNotificationItem | null {
    return activeToast
  },

  push(input: Omit<AiNotificationItem, 'id' | 'createdAt' | 'read'>): AiNotificationItem {
    const dedupeKey = `${input.title.trim()}::${input.body.trim()}`
    const now = Date.now()
    const lastTime = recentPushes.get(dedupeKey)
    if (lastTime && now - lastTime < 60_000) {
      const existing = notifications.find((n) => n.title.trim() === input.title.trim() && n.body.trim() === input.body.trim())
      if (existing) return existing
    }
    recentPushes.set(dedupeKey, now)

    const item: AiNotificationItem = {
      ...input,
      id: `ai-notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
      read: false
    }
    notifications = [item, ...notifications].slice(0, 20)
    activeToast = item
    if (toastTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(toastTimer)
    }
    if (typeof window !== 'undefined') {
      toastTimer = window.setTimeout(() => {
        activeToast = null
        toastTimer = null
        emitChange()
      }, 5200)
    }
    emitChange()
    return item
  },

  dismissToast() {
    activeToast = null
    if (toastTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(toastTimer)
      toastTimer = null
    }
    emitChange()
  },

  markAllRead() {
    notifications = notifications.map((n) => ({ ...n, read: true }))
    emitChange()
  },

  // ----- Global AlarmMinigameModal state (open from any page) -----
  isAlarmModalOpen(): boolean {
    return alarmModalOpen
  },

  openAlarmModal() {
    if (alarmModalOpen) return
    alarmModalOpen = true
    emitChange()
  },

  closeAlarmModal() {
    if (!alarmModalOpen) return
    alarmModalOpen = false
    emitChange()
  },

  // ----- Morning wake-up prompt ("Có cần Cáo kêu dậy không?") -----
  getMorningPrompt(): MorningWakeupPrompt | null {
    return morningPrompt
  },

  requestMorningPrompt(prompt: MorningWakeupPrompt) {
    morningPrompt = prompt
    emitChange()
  },

  clearMorningPrompt() {
    morningPrompt = null
    emitChange()
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
}
