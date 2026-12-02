import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getNotificationPresentation } from '@/features/notifications/notificationPresentation'
import {
  notificationsApi,
  type NotificationRecord,
  type NotificationsListParams,
  type NotificationsListResponse
} from '@/services/api/notificationsApi'
import { useAuthStore } from '@/stores/authStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import {
  formatUnreadBadge,
  useNotificationsStore,
  VERIFIED_BACKEND_EVENT_TYPES,
  type NotificationCategory,
  type NotificationSource,
  type UiNotificationItem,
} from '@/stores/notificationsStore'

/** Controlled foreground polling interval (45s) — NOT realtime push/WebSocket. */
export const NOTIFICATION_POLL_INTERVAL_MS = 45_000

const DEFAULT_INBOX_PARAMS: Required<NotificationsListParams> = {
  page: 1,
  limit: 20,
  unreadOnly: false
}

const GUEST_LIST_KEY = ['notifications', 'guest', 'list', 1, 20, false] as const

export const notificationKeys = {
  all: (userKey: string) => ['notifications', userKey] as const,
  list: (userKey: string, params: Required<NotificationsListParams>) =>
    userKey === 'guest' && params.page === 1 && params.limit === 20 && !params.unreadOnly
      ? GUEST_LIST_KEY
      : (['notifications', userKey, 'list', params.page, params.limit, params.unreadOnly] as const),
  settings: (userKey: string) => ['notifications', userKey, 'settings'] as const
}

function useNotificationAuthScope() {
  const userKey = useAuthStore((s) =>
    s.accessToken.trim() && s.user?.id ? s.user.id : 'guest'
  )
  return { isAuthenticated: userKey !== 'guest', userKey }
}

/**
 * Guard guaranteeing unauthenticated guests NEVER trigger private authenticated notification queries.
 */
export function shouldQueryLiveNotifications(accessToken: string): boolean {
  return Boolean(accessToken.trim())
}

export interface NotificationsViewData {
  items: UiNotificationItem[]
  unreadCount: number
  unreadBadgeText: string | null
  source: NotificationSource
  isGuestIsolated: boolean
  isAuthenticated: boolean
  isLoading: boolean
  isError: boolean
  refetch: () => void
}

/**
 * Single shared Notifications view hook reused by:
 * - Header Notification Bell (DesktopHeader + AppShell mobile header)
 * - Quick Notification Dropdown
 * - Full Notifications Center (/notifications)
 *
 * Prevents double counting with Messenger unread badges and enforces strict
 * guest query isolation (unauthenticated guests see 0 private notifications).
 */
function mapNotificationTypeToCategory(type: string): NotificationCategory {
  if (type.startsWith('friend.') || type.startsWith('FRIEND_') || type === 'POKE_SENT') return 'FRIENDS'
  if (type.startsWith('social.') || type.startsWith('POST_') || type === 'MOMENT_SHARED' || type === 'ALBUM_SHARED') return 'SOCIAL'
  if (type.startsWith('duo.') || type.startsWith('streak.') || type.startsWith('SOCIAL_STREAK_') || type.startsWith('HEART_') || type === 'ACHIEVEMENT_UNLOCKED') return 'FOX_STREAK'
  if (type.startsWith('challenge.') || type.startsWith('CHALLENGE_') || type.startsWith('COLLAB_')) return 'CHALLENGES'
  if (type.startsWith('quest.') || type.startsWith('task.') || type === 'ACTIVITY_SHARED') return 'TASK_HABIT'
  return 'SYSTEM'
}

function mapLiveNotificationRecord(record: NotificationRecord): UiNotificationItem {
  const presentation = getNotificationPresentation(record.type, record.data)
  return {
    id: record.id,
    category: mapNotificationTypeToCategory(record.type),
    eventType: record.type,
    isBackendSupportedEvent: VERIFIED_BACKEND_EVENT_TYPES.has(record.type),
    source: 'LIVE',
    title: record.title,
    body: record.body,
    createdAt: record.createdAt,
    relativeTimeLabel: new Date(record.createdAt).toLocaleString('vi-VN'),
    timeGroup: 'TODAY',
    readAt: record.readAt,
    destination: {
      route: presentation.destination.to,
      status: presentation.destination.supported ? 'SUPPORTED' : 'PREVIEW_ONLY',
      fallbackMessage: presentation.destination.pendingNotice,
    },
  }
}

export function useNotificationsData(): NotificationsViewData {
  const accessToken = useAuthStore((s) => s.accessToken)
  const hasIdentity = useAuthStore((s) => Boolean(s.user?.id))
  const isMockSession = useMockProfileStore((s) => s.isMockSession)
  const items = useNotificationsStore((s) => s.items)
  const demoPreviewOptIn = useNotificationsStore((s) => s.demoPreviewOptIn)

  const isAuthenticated = shouldQueryLiveNotifications(accessToken)
  const isLiveMode = isAuthenticated && !isMockSession
  const queryClient = useQueryClient()
  const liveQuery = useNotificationsQuery(DEFAULT_INBOX_PARAMS, {
    enabled: isLiveMode,
    enablePolling: isLiveMode,
  })

  useEffect(() => {
    if (!isLiveMode) return
    const onNotificationNew = () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] })
    }
    window.addEventListener('lifequest:notification_new', onNotificationNew)
    return () => window.removeEventListener('lifequest:notification_new', onNotificationNew)
  }, [isLiveMode, queryClient])
  const isGuestIsolated = !isAuthenticated && !isMockSession && !demoPreviewOptIn

  return useMemo(() => {
    if (isLiveMode) {
      const liveItems = (liveQuery.data?.notifications ?? []).map(mapLiveNotificationRecord)
      const liveUnread = Math.max(0, liveQuery.data?.unreadCount ?? 0)
      return {
        items: liveItems,
        unreadCount: liveUnread,
        unreadBadgeText: formatUnreadBadge(liveUnread),
        source: 'LIVE',
        isGuestIsolated: false,
        isAuthenticated: true,
        isLoading: !hasIdentity || liveQuery.isLoading,
        isError: liveQuery.isError,
        refetch: liveQuery.refetch,
      }
    }
    const visibleItems = isGuestIsolated ? [] : items
    const unreadCount = visibleItems.filter((n) => n.readAt === null).length
    return {
      items: visibleItems,
      unreadCount,
      unreadBadgeText: formatUnreadBadge(unreadCount),
      source: 'DEMO',
      isGuestIsolated,
      isAuthenticated,
      isLoading: false,
      isError: false,
      refetch: () => {},
    }
  }, [isLiveMode, liveQuery.data, liveQuery.isLoading, liveQuery.isError, liveQuery.refetch, hasIdentity, isGuestIsolated, items, isAuthenticated])
}

/**
 * Shared authoritative notification inbox query.
 * Reused by both Notification Bell unread count (page=1, limit=20, unreadOnly=false)
 * and the Notification Inbox Sheet so only one poller runs per authenticated session.
 */
export function useNotificationsQuery(
  params: NotificationsListParams = {},
  options: { enabled?: boolean; enablePolling?: boolean } = {}
) {
  const { isAuthenticated, userKey } = useNotificationAuthScope()
  const normalized: Required<NotificationsListParams> = {
    page: params.page ?? DEFAULT_INBOX_PARAMS.page,
    limit: params.limit ?? DEFAULT_INBOX_PARAMS.limit,
    unreadOnly: Boolean(params.unreadOnly)
  }
  const enabled = isAuthenticated && (options.enabled ?? true)

  return useQuery<NotificationsListResponse>({
    queryKey: notificationKeys.list(userKey, normalized),
    queryFn: () => notificationsApi.list(normalized),
    enabled,
    retry: false,
    refetchOnWindowFocus: enabled,
    refetchInterval: enabled && options.enablePolling ? NOTIFICATION_POLL_INTERVAL_MS : false,
    refetchIntervalInBackground: false,
    staleTime: 15_000
  })
}

/**
 * Authoritative unread badge count derived directly from the shared page-1 inbox query.
 * Guarantees zero duplicate pollers and zero conflicting count state.
 */
export function useNotificationUnreadCount() {
  const { isAuthenticated } = useNotificationAuthScope()
  const query = useNotificationsQuery(DEFAULT_INBOX_PARAMS, {
    enabled: isAuthenticated,
    enablePolling: true
  })

  return {
    unreadCount: isAuthenticated ? Math.max(0, query.data?.unreadCount ?? 0) : 0,
    isLoading: isAuthenticated && query.isLoading,
    isError: isAuthenticated && query.isError,
    refetch: query.refetch
  }
}

export function useNotificationMutations() {
  const qc = useQueryClient()
  const { userKey } = useNotificationAuthScope()

  return {
    markRead: useMutation({
      mutationFn: (notificationId: string) => notificationsApi.markRead(notificationId),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: notificationKeys.all(userKey) })
      }
    }),
    markAllRead: useMutation({
      mutationFn: () => notificationsApi.markAllRead(),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: notificationKeys.all(userKey) })
      }
    }),
    updateSettings: useMutation({
      mutationFn: (notificationEnabled: boolean) =>
        notificationsApi.updateSettings(notificationEnabled),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: notificationKeys.settings(userKey) })
        qc.invalidateQueries({ queryKey: ['settings', userKey] })
      }
    })
  }
}
