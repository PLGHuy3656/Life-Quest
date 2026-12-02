import type { NotificationRecord } from '@/services/api/notificationsApi'

export type NotificationIconKind =
  | 'friend'
  | 'poke'
  | 'social'
  | 'duo'
  | 'streak_risk'
  | 'streak_freeze'
  | 'streak_lost'
  | 'streak_milestone'
  | 'challenge'
  | 'default'

export interface NotificationDestination {
  /** Strictly allowlisted internal app route (never arbitrary external URLs from metadata). */
  to: string | null
  supported: boolean
  pendingNotice?: string
}

export interface NotificationPresentation {
  categoryLabel: string
  icon: NotificationIconKind
  tone: 'accent' | 'reward' | 'danger' | 'neutral'
  destination: NotificationDestination
}

const PRESENTATION_MAP: Record<string, NotificationPresentation> = {
  'friend.request': {
    categoryLabel: 'Bạn bè',
    icon: 'friend',
    tone: 'accent',
    destination: {
      to: '/friends/requests',
      supported: true
    }
  },
  'friend.accepted': {
    categoryLabel: 'Bạn bè',
    icon: 'friend',
    tone: 'accent',
    destination: {
      to: '/friends',
      supported: true
    }
  },
  'social.poke': {
    categoryLabel: 'Nhắc nhở',
    icon: 'poke',
    tone: 'reward',
    destination: {
      to: '/work',
      supported: true
    }
  },
  'social.reaction': {
    categoryLabel: 'Tương tác',
    icon: 'social',
    tone: 'accent',
    destination: {
      to: '/',
      supported: true
    }
  },
  'social.comment': {
    categoryLabel: 'Bình luận',
    icon: 'social',
    tone: 'accent',
    destination: {
      to: '/',
      supported: true
    }
  },
  'moment.shared': {
    categoryLabel: 'Moments',
    icon: 'social',
    tone: 'accent',
    destination: {
      to: '/profile',
      supported: true
    }
  },
  'album.shared': {
    categoryLabel: 'Album',
    icon: 'social',
    tone: 'accent',
    destination: {
      to: '/profile',
      supported: true
    }
  },
  'achievement.unlocked': {
    categoryLabel: 'Thành tựu',
    icon: 'challenge',
    tone: 'reward',
    destination: {
      to: '/profile',
      supported: true
    }
  },
  'gamification.heart_recovered_discipline': {
    categoryLabel: 'Trái tim',
    icon: 'streak_milestone',
    tone: 'reward',
    destination: {
      to: '/shop',
      supported: true
    }
  },
  'gamification.heart_recovered_natural': {
    categoryLabel: 'Trái tim',
    icon: 'streak_milestone',
    tone: 'accent',
    destination: {
      to: '/shop',
      supported: true
    }
  },
  'gamification.heart_recovered_coin': {
    categoryLabel: 'Trái tim',
    icon: 'streak_milestone',
    tone: 'reward',
    destination: {
      to: '/shop',
      supported: true
    }
  },
  'duo.invite': {
    categoryLabel: 'Duo',
    icon: 'duo',
    tone: 'accent',
    destination: {
      to: null,
      supported: false,
      pendingNotice:
        'Tính năng Duo đồng hành sẽ được tích hợp ở giai đoạn tiếp theo. Thông báo đã được đánh dấu đã đọc.'
    }
  },
  'duo.accepted': {
    categoryLabel: 'Duo',
    icon: 'duo',
    tone: 'accent',
    destination: {
      to: null,
      supported: false,
      pendingNotice:
        'Tính năng Duo đồng hành sẽ được tích hợp ở giai đoạn tiếp theo. Thông báo đã được đánh dấu đã đọc.'
    }
  },
  'duo.streak_lost': {
    categoryLabel: 'Duo',
    icon: 'streak_lost',
    tone: 'danger',
    destination: {
      to: '/work/habits',
      supported: true
    }
  },
  'streak.milestone': {
    categoryLabel: 'Chuỗi Streak',
    icon: 'streak_milestone',
    tone: 'reward',
    destination: {
      to: '/work/habits',
      supported: true
    }
  },
  'streak.at_risk': {
    categoryLabel: 'Cảnh báo Streak',
    icon: 'streak_risk',
    tone: 'danger',
    destination: {
      to: '/work/habits',
      supported: true
    }
  },
  'streak.frozen': {
    categoryLabel: 'Streak Freeze',
    icon: 'streak_freeze',
    tone: 'accent',
    destination: {
      to: '/work/habits',
      supported: true
    }
  },
  'streak.lost': {
    categoryLabel: 'Chuỗi Streak',
    icon: 'streak_lost',
    tone: 'danger',
    destination: {
      to: '/work/habits',
      supported: true
    }
  },
  'challenge.invite': {
    categoryLabel: 'Thử thách',
    icon: 'challenge',
    tone: 'reward',
    destination: {
      to: null,
      supported: false,
      pendingNotice:
        'Tính năng Thử thách (Challenge) sẽ được tích hợp ở giai đoạn tiếp theo. Thông báo đã được đánh dấu đã đọc.'
    }
  },
  'challenge.completed': {
    categoryLabel: 'Thử thách',
    icon: 'challenge',
    tone: 'reward',
    destination: {
      to: null,
      supported: false,
      pendingNotice:
        'Trang bảng xếp hạng Thử thách sẽ được tích hợp ở giai đoạn tiếp theo. Thông báo đã được đánh dấu đã đọc.'
    }
  }
}

const DEFAULT_PRESENTATION: NotificationPresentation = {
  categoryLabel: 'Thông báo',
  icon: 'default',
  tone: 'neutral',
  destination: {
    to: null,
    supported: false,
    pendingNotice: 'Thông báo đã được đánh dấu đã đọc.'
  }
}

export const NOTIFICATION_TARGET_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

function targetId(value: unknown): string | null {
  return typeof value === 'string' && NOTIFICATION_TARGET_ID.test(value) ? value : null
}

export function getNotificationPresentation(
  type: string,
  data?: NotificationRecord['data']
): NotificationPresentation {
  const presentation = Object.hasOwn(PRESENTATION_MAP, type) ? PRESENTATION_MAP[type] : DEFAULT_PRESENTATION
  let route: string | null = null
  if (type === 'social.reaction' || type === 'social.comment') {
    const postId = targetId(data?.postId)
    if (postId) route = `/?post=${postId}`
  } else if (type === 'task.reminder') {
    const taskId = targetId(data?.questId)
    route = taskId ? `/work/tasks/${taskId}` : '/work/tasks'
  } else if (type === 'habit.reminder') {
    route = '/work/habits'
  } else if (type === 'quest.reminder') {
    const goalId = targetId(data?.goalId)
    route = goalId ? `/work/quests/${goalId}` : '/work/quests'
  }
  return route ? { ...presentation, destination: { to: route, supported: true } } : presentation
}

export function formatNotificationTimestamp(isoString: string, nowMs = Date.now()): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''

  const diffSec = Math.floor((nowMs - date.getTime()) / 1000)
  if (diffSec < 60) return 'Vừa xong'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} phút trước`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `${diffHours} giờ trước`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 7) return `${diffDays} ngày trước`

  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export function isNotificationUnread(item: NotificationRecord): boolean {
  return item.readAt === null
}
