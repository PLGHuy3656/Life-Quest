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

  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
}
