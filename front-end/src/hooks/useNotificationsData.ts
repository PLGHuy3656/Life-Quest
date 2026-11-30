import { useMemo } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import {
  formatUnreadBadge,
  useNotificationsStore,
  type NotificationSource,
  type UiNotificationItem,
} from '@/stores/notificationsStore'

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
export function useNotificationsData(): NotificationsViewData {
  const accessToken = useAuthStore((s) => s.accessToken)
  const isMockSession = useMockProfileStore((s) => s.isMockSession)
  const items = useNotificationsStore((s) => s.items)
  const demoPreviewOptIn = useNotificationsStore((s) => s.demoPreviewOptIn)

  const isAuthenticated = shouldQueryLiveNotifications(accessToken)
  const isGuestIsolated = !isAuthenticated && !isMockSession && !demoPreviewOptIn

  return useMemo(() => {
    const visibleItems = isGuestIsolated ? [] : items
    const unreadCount = visibleItems.filter((n) => n.readAt === null).length
    return {
      items: visibleItems,
      unreadCount,
      unreadBadgeText: formatUnreadBadge(unreadCount),
      source: visibleItems.some((n) => n.source === 'LIVE') ? 'LIVE' : 'DEMO',
      isGuestIsolated,
      isAuthenticated,
    }
  }, [isGuestIsolated, items, isAuthenticated])
}
