import { create } from 'zustand'
import { notificationsApi } from '@/services/api/notificationsApi'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { NOTIFICATION_CATEGORY_TO_DIALOGUE_EVENT } from '@/features/mascot/dialogue/notificationDialogues'

export type NotificationCategory =
  | 'TASK_HABIT'
  | 'QUEST_REWARD'
  | 'FRIENDS'
  | 'MESSENGER'
  | 'SOCIAL'
  | 'CHALLENGES'
  | 'FOX_STREAK'
  | 'SYSTEM'

export type NotificationSource = 'LIVE' | 'DEMO'
export type NotificationTimeGroup = 'TODAY' | 'YESTERDAY' | 'EARLIER'
export type NotificationDestinationStatus =
  | 'SUPPORTED'
  | 'PREVIEW_ONLY'
  | 'MISSING_DELETED'
  | 'PERMISSION_REVOKED'
  | 'FE18_PENDING'

export type NotificationNetworkMode = 'ready' | 'loading' | 'error' | 'offline' | 'action_failed'

/**
 * Backend-compatible Notification DTO shape (aligned with INT-02D).
 */
export interface BackendNotificationDto {
  id: string
  type: string
  title: string
  body: string
  data?: Record<string, unknown> | null
  readAt: string | null
  createdAt: string
}

export interface UiNotificationActor {
  userId: string
  slug?: string
  displayName: string
  initials: string
  avatarTone: 'coral' | 'teal' | 'navy' | 'gold' | 'plum'
}

export interface UiNotificationItem {
  id: string
  category: NotificationCategory
  eventType: string
  /** True only for the 14 verified Backend EVENT_TYPES from INT-02D / FE-17A */
  isBackendSupportedEvent: boolean
  source: NotificationSource
  title: string
  body: string
  createdAt: string
  relativeTimeLabel: string
  timeGroup: NotificationTimeGroup
  readAt: string | null
  actor?: UiNotificationActor
  /** Stable request/user linkage to FE-16 friendsStore (never inferred from text) */
  friendRequestId?: string
  friendUserId?: string
  /** Stable linkage to FE-18 challengesStore (never inferred from text) */
  challengeId?: string
  /** Stable linkage to FE-18H v2 socialCollaborationStore invitations */
  invitationId?: string
  destination: {
    route: string | null
    status: NotificationDestinationStatus
    label?: string
    fallbackMessage?: string
  }
}

export const VERIFIED_BACKEND_EVENT_TYPES = new Set<string>([
  'friend.request',
  'friend.accepted',
  'social.poke',
  'social.reaction',
  'social.comment',
  'duo.invite',
  'duo.accepted',
  'duo.streak_lost',
  'streak.milestone',
  'streak.at_risk',
  'streak.frozen',
  'streak.lost',
  'challenge.invite',
  'challenge.completed',
])

export const NOTIFICATION_CATEGORIES: ReadonlyArray<{
  id: 'ALL' | NotificationCategory
  label: string
}> = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'FRIENDS', label: 'Bạn bè' },
  { id: 'TASK_HABIT', label: 'Nhiệm vụ' },
  { id: 'QUEST_REWARD', label: 'Quest & Thưởng' },
  { id: 'FOX_STREAK', label: 'Fox & Streak' },
  { id: 'SOCIAL', label: 'Social' },
  { id: 'CHALLENGES', label: 'Thử thách' },
  { id: 'MESSENGER', label: 'Tin nhắn' },
  { id: 'SYSTEM', label: 'Hệ thống' },
]

function describeNotificationTime(iso: string): {
  relativeTimeLabel: string
  timeGroup: NotificationTimeGroup
} {
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return { relativeTimeLabel: 'Vừa đồng bộ', timeGroup: 'TODAY' }
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000))
  const dayKey = (d: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d)
  const todayKey = dayKey(new Date())
  const itemKey = dayKey(new Date(ts))
  const yesterdayKey = dayKey(new Date(Date.now() - 86_400_000))
  const timeGroup: NotificationTimeGroup =
    itemKey === todayKey ? 'TODAY' : itemKey === yesterdayKey ? 'YESTERDAY' : 'EARLIER'
  let relativeTimeLabel: string
  if (diffMin < 1) relativeTimeLabel = 'Vừa xong'
  else if (diffMin < 60) relativeTimeLabel = `${diffMin} phút trước`
  else if (diffMin < 1440) relativeTimeLabel = `${Math.floor(diffMin / 60)} giờ trước`
  else relativeTimeLabel = `${Math.floor(diffMin / 1440)} ngày trước`
  return { relativeTimeLabel, timeGroup }
}

export function formatUnreadBadge(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null
  if (count > 99) return '99+'
  return String(Math.floor(count))
}

/**
 * Projects a live Backend NotificationDto into the shared UI Notification model.
 * Keeps explicit `source: 'LIVE'` and maps all 14 verified Backend event types safely.
 */
export function projectBackendNotificationDto(dto: BackendNotificationDto): UiNotificationItem {
  const isSupported = VERIFIED_BACKEND_EVENT_TYPES.has(dto.type)
  let category: NotificationCategory = 'SYSTEM'
  let destination: UiNotificationItem['destination'] = {
    route: '/',
    status: 'SUPPORTED',
    label: 'Mở Trang chủ',
  }

  const upperType = dto.type.toUpperCase()
  const isDuoNotif =
    upperType.startsWith('DUO') ||
    dto.title.toLowerCase().includes('duo')

  if (dto.type === 'friend.request') {
    category = 'FRIENDS'
    destination = { route: '/friends/requests', status: 'SUPPORTED', label: 'Xem lời mời' }
  } else if (dto.type === 'friend.accepted') {
    category = 'FRIENDS'
    destination = { route: '/friends', status: 'SUPPORTED', label: 'Xem bạn bè' }
  } else if (dto.type === 'social.poke') {
    category = 'TASK_HABIT'
    destination = { route: '/work/tasks', status: 'SUPPORTED', label: 'Mở nhiệm vụ' }
  } else if (dto.type === 'social.reaction' || dto.type === 'social.comment') {
    category = 'SOCIAL'
    destination = { route: '/', status: 'PREVIEW_ONLY', label: 'Xem bảng tin' }
  } else if (isDuoNotif) {
    category = 'CHALLENGES'
    const duoId = typeof dto.data?.duoId === 'string' ? dto.data.duoId : undefined
    const isInvite =
      upperType.includes('INVITE') ||
      upperType.includes('INVITATION') ||
      dto.title.toLowerCase().includes('lời mời')
    destination = {
      route: !isInvite && duoId ? `/work/quests/duo/${duoId}` : '/work/quests',
      status: 'SUPPORTED',
      label: !isInvite && duoId ? 'Mở chi tiết Duo' : 'Mở Thử thách Duo',
    }
  } else if (dto.type.startsWith('challenge.')) {
    category = 'CHALLENGES'
    const duelId =
      typeof dto.data?.challengeId === 'string' ? dto.data.challengeId : undefined
    destination = {
      route: duelId ? `/work/habits?duel=${duelId}` : '/work/habits',
      status: 'SUPPORTED',
      label: 'Mở Habit Duel',
    }
  } else if (dto.type.startsWith('streak.')) {
    category = 'FOX_STREAK'
    destination = { route: '/', status: 'SUPPORTED', label: 'Về Trang chủ' }
  } else if (
    dto.type === 'QUEST_REWARD' ||
    dto.type === 'DAILY_BONUS' ||
    dto.type === 'SOCIAL_BONUS'
  ) {
    category = 'QUEST_REWARD'
    destination = { route: '/shop/wallet', status: 'SUPPORTED', label: 'Mở Ví Xu' }
  } else if (dto.type === 'PROOF_DUE_SOON') {
    category = 'TASK_HABIT'
    destination = { route: '/work/tasks', status: 'SUPPORTED', label: 'Mở nhiệm vụ' }
  }

  const { relativeTimeLabel, timeGroup } = describeNotificationTime(dto.createdAt)

  return {
    id: dto.id,
    category,
    eventType: dto.type,
    isBackendSupportedEvent: isSupported,
    source: 'LIVE',
    title: dto.title,
    body: dto.body,
    createdAt: dto.createdAt,
    relativeTimeLabel,
    timeGroup,
    readAt: dto.readAt,
    friendRequestId:
      typeof dto.data?.friendshipId === 'string' ? dto.data.friendshipId : undefined,
    friendUserId:
      typeof dto.data?.requesterId === 'string' ? dto.data.requesterId : undefined,
    destination,
  }
}

export const INITIAL_DEMO_NOTIFICATIONS: readonly UiNotificationItem[] = [
  {
    id: 'notif-friend-req-thuha',
    category: 'FRIENDS',
    eventType: 'friend.request',
    isBackendSupportedEvent: true,
    source: 'DEMO',
    title: 'Thu Hà đã gửi lời mời kết bạn',
    body: '“Mình cũng đang chạy Quest 10km nè, cùng tập nhé!”',
    createdAt: '2026-11-28T19:05:00+07:00',
    relativeTimeLabel: '2 giờ trước',
    timeGroup: 'TODAY',
    readAt: null,
    actor: {
      userId: 'user-thuha',
      slug: 'thu-ha',
      displayName: 'Thu Hà',
      initials: 'TH',
      avatarTone: 'coral',
    },
    friendRequestId: 'req-in-thuha',
    friendUserId: 'user-thuha',
    destination: {
      route: '/friends/requests',
      status: 'SUPPORTED',
      label: 'Xem lời mời',
    },
  },
  {
    id: 'notif-streak-risk',
    category: 'FOX_STREAK',
    eventType: 'streak.at_risk',
    isBackendSupportedEvent: true,
    source: 'DEMO',
    title: 'Chuỗi ngày của bạn sắp đến hạn!',
    body: 'Hoàn thành 1 nhiệm vụ hôm nay để bảo vệ chuỗi 12 ngày cùng Fox V2.',
    createdAt: '2026-11-28T18:30:00+07:00',
    relativeTimeLabel: '3 giờ trước',
    timeGroup: 'TODAY',
    readAt: null,
    destination: {
      route: '/',
      status: 'SUPPORTED',
      label: 'Mở Trang chủ',
    },
  },
  {
    id: 'notif-task-deadline',
    category: 'TASK_HABIT',
    eventType: 'ui.task.upcoming_deadline',
    isBackendSupportedEvent: false,
    source: 'DEMO',
    title: 'Nhiệm vụ sắp đến hạn hôm nay',
    body: '“Ôn tập Reading IELTS” sẽ đến hạn lúc 22:00 tối nay.',
    createdAt: '2026-11-28T17:15:00+07:00',
    relativeTimeLabel: '4 giờ trước',
    timeGroup: 'TODAY',
    readAt: null,
    destination: {
      route: '/work/tasks',
      status: 'SUPPORTED',
      label: 'Mở Nhiệm vụ',
    },
  },
  {
    id: 'notif-duo-invite',
    category: 'CHALLENGES',
    eventType: 'duo.invite',
    isBackendSupportedEvent: true,
    source: 'DEMO',
    title: 'Gia Huy thách đấu Habit Duel 1v1',
    body: 'Cùng duy trì thói quen đọc sách 20 phút mỗi tối trong 7 ngày.',
    createdAt: '2026-11-28T15:40:00+07:00',
    relativeTimeLabel: '5 giờ trước',
    timeGroup: 'TODAY',
    readAt: null,
    actor: {
      userId: 'user-giahuy',
      slug: 'gia-huy',
      displayName: 'Gia Huy',
      initials: 'GH',
      avatarTone: 'teal',
    },
    challengeId: 'ch-duo-reading',
    destination: {
      route: '/work/habits?duel=duel-reading-1v1',
      status: 'SUPPORTED',
      label: 'Mở Habit Duel',
    },
  },
  {
    id: 'notif-social-comment',
    category: 'SOCIAL',
    eventType: 'social.comment',
    isBackendSupportedEvent: true,
    source: 'DEMO',
    title: 'Đức Khá đã bình luận về khoảnh khắc của bạn',
    body: '“Đỉnh quá, giữ nhịp sáng sớm cực hiệu quả luôn!”',
    createdAt: '2026-11-28T14:10:00+07:00',
    relativeTimeLabel: '7 giờ trước',
    timeGroup: 'TODAY',
    readAt: null,
    actor: {
      userId: 'user-duckha',
      slug: 'duc-kha',
      displayName: 'Đức Khá',
      initials: 'ĐK',
      avatarTone: 'navy',
    },
    destination: {
      route: '/',
      status: 'SUPPORTED',
      label: 'Xem bảng tin',
    },
  },
  {
    id: 'notif-friend-req-thaovy',
    category: 'FRIENDS',
    eventType: 'friend.request',
    isBackendSupportedEvent: true,
    source: 'DEMO',
    title: 'Thảo Vy đã gửi lời mời kết bạn',
    body: '“Cùng giữ chuỗi luyện Speaking mỗi tối 20h nhé!”',
    createdAt: '2026-11-27T20:15:00+07:00',
    relativeTimeLabel: 'Hôm qua',
    timeGroup: 'YESTERDAY',
    readAt: null,
    actor: {
      userId: 'user-thaovy',
      slug: 'thao-vy',
      displayName: 'Thảo Vy',
      initials: 'TV',
      avatarTone: 'plum',
    },
    friendRequestId: 'req-in-thaovy',
    friendUserId: 'user-thaovy',
    destination: {
      route: '/friends/requests',
      status: 'SUPPORTED',
      label: 'Xem lời mời',
    },
  },
  {
    id: 'notif-friend-accepted-giabao',
    category: 'FRIENDS',
    eventType: 'friend.accepted',
    isBackendSupportedEvent: true,
    source: 'DEMO',
    title: 'Gia Bảo đã chấp nhận lời mời kết bạn',
    body: 'Hai bạn giờ có thể xem Album bạn bè và cổ vũ khoảnh khắc của nhau.',
    createdAt: '2026-11-27T16:00:00+07:00',
    relativeTimeLabel: 'Hôm qua',
    timeGroup: 'YESTERDAY',
    readAt: '2026-11-27T16:30:00+07:00',
    actor: {
      userId: 'user-giabao',
      slug: 'gia-bao',
      displayName: 'Gia Bảo',
      initials: 'GB',
      avatarTone: 'gold',
    },
    destination: {
      route: '/profile/gia-bao',
      status: 'SUPPORTED',
      label: 'Xem hồ sơ',
    },
  },
  {
    id: 'notif-quest-reward',
    category: 'QUEST_REWARD',
    eventType: 'ui.quest.reward_summary',
    isBackendSupportedEvent: false,
    source: 'DEMO',
    title: 'Cập nhật tiến độ Quest & Ví Xu',
    body: 'Bạn đã hoàn thành cột mốc tuần mới. Mở Ví Xu để xem lịch sử thưởng.',
    createdAt: '2026-11-27T11:20:00+07:00',
    relativeTimeLabel: 'Hôm qua',
    timeGroup: 'YESTERDAY',
    readAt: '2026-11-27T12:00:00+07:00',
    destination: {
      route: '/shop/wallet',
      status: 'SUPPORTED',
      label: 'Mở Ví Xu',
    },
  },
  {
    id: 'notif-messenger-preview',
    category: 'MESSENGER',
    eventType: 'ui.messenger.direct_message',
    isBackendSupportedEvent: false,
    source: 'DEMO',
    title: 'Tin nhắn mới từ Gia Bảo',
    body: '“Cột mốc tuần này hoàn thành đẹp luôn!” (Chỉ tính trong Trung tâm Thông báo, không cộng trùng badge Tin nhắn).',
    createdAt: '2026-11-27T09:05:00+07:00',
    relativeTimeLabel: 'Hôm qua',
    timeGroup: 'YESTERDAY',
    readAt: '2026-11-27T09:10:00+07:00',
    actor: {
      userId: 'user-giabao',
      slug: 'gia-bao',
      displayName: 'Gia Bảo',
      initials: 'GB',
      avatarTone: 'gold',
    },
    destination: {
      route: '/messages?conv=conv-gia-bao',
      status: 'SUPPORTED',
      label: 'Mở hội thoại',
    },
  },
  {
    id: 'notif-challenge-completed',
    category: 'CHALLENGES',
    eventType: 'challenge.completed',
    isBackendSupportedEvent: true,
    source: 'DEMO',
    title: 'Thử thách tuần đã kết thúc',
    body: 'Kết quả chính thức và phần thưởng sẽ đồng bộ khi mở khóa mô-đun Thử thách FE-18.',
    createdAt: '2026-11-25T21:00:00+07:00',
    relativeTimeLabel: '3 ngày trước',
    timeGroup: 'EARLIER',
    readAt: '2026-11-26T08:00:00+07:00',
    destination: {
      route: null,
      status: 'FE18_PENDING',
      label: 'Xem kết quả (FE-18)',
      fallbackMessage:
        'Bảng xếp hạng và kết quả Thử thách đang chờ FE-18 & Backend Challenge API.',
    },
  },
  {
    id: 'notif-edge-deleted-task',
    category: 'TASK_HABIT',
    eventType: 'ui.task.reminder',
    isBackendSupportedEvent: false,
    source: 'DEMO',
    title: 'Nhắc nhở nhiệm vụ cũ (Đã xóa)',
    body: 'Nhiệm vụ “Tổng hợp tài liệu tuần 42” đã được chủ sở hữu xóa khỏi danh sách.',
    createdAt: '2026-11-24T10:00:00+07:00',
    relativeTimeLabel: '4 ngày trước',
    timeGroup: 'EARLIER',
    readAt: '2026-11-24T12:00:00+07:00',
    destination: {
      route: null,
      status: 'MISSING_DELETED',
      label: 'Kiểm tra đích',
      fallbackMessage: 'Nhiệm vụ này đã bị xóa hoặc không còn tồn tại.',
    },
  },
  {
    id: 'notif-edge-revoked-moment',
    category: 'SOCIAL',
    eventType: 'social.reaction',
    isBackendSupportedEvent: true,
    source: 'DEMO',
    title: 'Cập nhật quyền truy cập khoảnh khắc',
    body: 'Một khoảnh khắc được chia sẻ trước đây đã thay đổi quyền riêng tư.',
    createdAt: '2026-11-23T18:00:00+07:00',
    relativeTimeLabel: '5 ngày trước',
    timeGroup: 'EARLIER',
    readAt: '2026-11-23T19:00:00+07:00',
    destination: {
      route: null,
      status: 'PERMISSION_REVOKED',
      label: 'Kiểm tra quyền',
      fallbackMessage: 'Nội dung này không còn khả dụng hoặc bạn không còn quyền truy cập.',
    },
  },
  {
    id: 'notif-system-security',
    category: 'SYSTEM',
    eventType: 'ui.system.security',
    isBackendSupportedEvent: false,
    source: 'DEMO',
    title: 'Cập nhật bảo mật & Cài đặt thông báo',
    body: 'Bạn có thể bật hoặc tắt thông báo LifeQuest bất kỳ lúc nào trong trang Cài đặt.',
    createdAt: '2026-11-22T09:00:00+07:00',
    relativeTimeLabel: '6 ngày trước',
    timeGroup: 'EARLIER',
    readAt: '2026-11-22T10:00:00+07:00',
    destination: {
      route: '/settings',
      status: 'SUPPORTED',
      label: 'Mở Cài đặt',
    },
  },
]

function cloneDemoNotifications(): UiNotificationItem[] {
  return INITIAL_DEMO_NOTIFICATIONS.map((item) => ({
    ...item,
    actor: item.actor ? { ...item.actor } : undefined,
    destination: { ...item.destination },
  }))
}

export interface NotificationsStoreState {
  items: UiNotificationItem[]
  networkMode: NotificationNetworkMode
  actionError: string | null
  visibleLimit: number
  lastFeedback: string | null
  demoPreviewOptIn: boolean

  markAsRead: (id: string) => void
  /** Replace list with real Backend notifications (GET /notifications) */
  syncLive: (dtos: BackendNotificationDto[]) => void
  /** Merge a single realtime `notification:new` payload */
  upsertLive: (dto: BackendNotificationDto) => void
  toggleRead: (id: string) => void
  markAllAsRead: () => void
  pushNotification: (item: UiNotificationItem) => void
  dismissItem: (id: string) => void
  loadMore: () => void
  setNetworkMode: (mode: NotificationNetworkMode) => void
  setDemoPreviewOptIn: (enabled: boolean) => void
  clearActionError: () => void
  clearFeedback: () => void
  resetDemoState: () => void
}

export const useNotificationsStore = create<NotificationsStoreState>((set, get) => ({
  items: cloneDemoNotifications(),
  networkMode: 'ready',
  actionError: null,
  visibleLimit: 8,
  lastFeedback: null,
  demoPreviewOptIn: false,

  markAsRead: (id) => {
    const state = get()
    if (state.networkMode === 'action_failed') {
      set({ actionError: 'Không thể đánh dấu đã đọc lúc này. Vui lòng thử lại.' })
      return
    }
    const target = state.items.find((n) => n.id === id)
    if (!target || target.readAt) return
    const now = new Date().toISOString()
    set({
      actionError: null,
      items: state.items.map((n) => (n.id === id ? { ...n, readAt: now } : n)),
    })
    if (target.source === 'LIVE') {
      void notificationsApi.markRead(id).catch(() => {
        set((s) => ({
          actionError: 'Không thể đánh dấu đã đọc lúc này. Vui lòng thử lại.',
          items: s.items.map((n) => (n.id === id ? { ...n, readAt: null } : n)),
        }))
      })
    }
  },

  syncLive: (dtos) => {
    set({
      items: dtos.map(projectBackendNotificationDto),
      networkMode: 'ready',
      actionError: null,
    })
  },

  upsertLive: (dto) => {
    set((state) => ({
      items: [
        projectBackendNotificationDto(dto),
        ...state.items.filter((n) => n.id !== dto.id),
      ],
    }))
  },

  toggleRead: (id) => {
    const state = get()
    if (state.networkMode === 'action_failed') {
      set({ actionError: 'Thao tác cập nhật trạng thái đọc thất bại. Vui lòng thử lại.' })
      return
    }
    const now = new Date().toISOString()
    set({
      actionError: null,
      items: state.items.map((n) =>
        n.id === id ? { ...n, readAt: n.readAt ? null : now } : n
      ),
    })
  },

  markAllAsRead: () => {
    const state = get()
    if (state.networkMode === 'action_failed') {
      set({ actionError: 'Không thể đánh dấu tất cả đã đọc. Vui lòng thử lại.' })
      return
    }
    const now = new Date().toISOString()
    const hasLive = state.items.some((n) => n.source === 'LIVE' && !n.readAt)
    set({
      actionError: null,
      items: state.items.map((n) => (n.readAt ? n : { ...n, readAt: now })),
      lastFeedback: hasLive
        ? 'Đã đánh dấu tất cả thông báo là đã đọc.'
        : 'Đã đánh dấu tất cả thông báo là đã đọc (Xem trước cục bộ).',
    })
    if (hasLive) {
      void notificationsApi.markAllRead().catch(() => {
        set({ actionError: 'Không thể đồng bộ trạng thái đã đọc. Vui lòng thử lại.' })
      })
    }
  },

  pushNotification: (item) => {
    set((state) => ({
      items: [item, ...state.items.filter((n) => n.id !== item.id)],
    }))
    foxDialogueBus.emit({
      event: NOTIFICATION_CATEGORY_TO_DIALOGUE_EVENT[item.category] ?? 'NOTIF_SYSTEM',
      dedupeKey: `notif:${item.id}`,
      taskTitle: item.title,
      actionRoute: item.destination.route ?? '/notifications',
      actionLabel: 'Xem thông báo',
    })
  },

  dismissItem: (id) => {
    set((state) => ({
      items: state.items.filter((n) => n.id !== id),
      lastFeedback: 'Đã ẩn thông báo khỏi danh sách xem trước.',
    }))
  },

  loadMore: () => {
    set((state) => ({ visibleLimit: state.visibleLimit + 8 }))
  },

  setNetworkMode: (mode) => {
    set({
      networkMode: mode,
      actionError: mode === 'action_failed' ? 'Thao tác gần nhất chưa thể hoàn tất.' : null,
    })
  },

  setDemoPreviewOptIn: (enabled) => set({ demoPreviewOptIn: enabled }),

  clearActionError: () => set({ actionError: null }),
  clearFeedback: () => set({ lastFeedback: null }),

  resetDemoState: () =>
    set({
      items: cloneDemoNotifications(),
      networkMode: 'ready',
      actionError: null,
      visibleLimit: 8,
      lastFeedback: null,
      demoPreviewOptIn: false,
    }),
}))
