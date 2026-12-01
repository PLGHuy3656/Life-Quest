import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bell,
  BellOff,
  CheckCheck,
  Flame,
  Hand,
  Heart,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  Users
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import {
  useNotificationMutations,
  useNotificationsQuery
} from '@/hooks/useNotificationsData'
import type { NotificationRecord } from '@/services/api/notificationsApi'
import { useAuthStore } from '@/stores/authStore'
import {
  formatNotificationTimestamp,
  getNotificationPresentation,
  isNotificationUnread,
  type NotificationIconKind
} from './notificationPresentation'
import styles from './NotificationInboxPanel.module.css'

interface NotificationInboxPanelProps {
  open: boolean
  onClose: () => void
}

function renderNotificationIcon(kind: NotificationIconKind) {
  switch (kind) {
    case 'friend':
      return <UserPlus size={16} aria-hidden="true" />
    case 'poke':
      return <Hand size={16} aria-hidden="true" />
    case 'social':
      return <Heart size={16} aria-hidden="true" />
    case 'duo':
      return <Users size={16} aria-hidden="true" />
    case 'streak_risk':
    case 'streak_lost':
      return <Flame size={16} aria-hidden="true" />
    case 'streak_freeze':
      return <ShieldCheck size={16} aria-hidden="true" />
    case 'streak_milestone':
      return <Sparkles size={16} aria-hidden="true" />
    case 'challenge':
      return <Trophy size={16} aria-hidden="true" />
    default:
      return <Bell size={16} aria-hidden="true" />
  }
}

export function NotificationInboxPanel({ open, onClose }: NotificationInboxPanelProps) {
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const inboxQuery = useNotificationsQuery(
    { page, limit: 20, unreadOnly },
    { enabled: open && isAuthenticated, enablePolling: false }
  )
  const mutations = useNotificationMutations()

  // Refetch authoritative list whenever the sheet opens while authenticated
  useEffect(() => {
    if (open && isAuthenticated) {
      setActionNotice(null)
      setActionError(null)
      void inboxQuery.refetch()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isAuthenticated])

  if (!isAuthenticated) {
    return (
      <div className={styles.emptyBox} data-testid="notifications-auth-required">
        <BellOff size={22} aria-hidden="true" />
        <strong>Đăng nhập để xem thông báo</strong>
        <span>
          Hộp thư thông báo kết nối trực tiếp với tài khoản LifeQuest của bạn. Không sử dụng dữ
          liệu giả.
        </span>
        <Link to="/login" onClick={onClose}>
          <Button variant="primary" size="sm">
            Đăng nhập ngay
          </Button>
        </Link>
      </div>
    )
  }

  const items = inboxQuery.data?.notifications ?? []
  const unreadCount = inboxQuery.data?.unreadCount ?? 0
  const pagination = inboxQuery.data?.pagination

  const handleSelectNotification = async (item: NotificationRecord) => {
    setActionNotice(null)
    setActionError(null)

    if (isNotificationUnread(item)) {
      try {
        await mutations.markRead.mutateAsync(item.id)
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Không thể đánh dấu đã đọc. Vui lòng thử lại.'
        )
        return
      }
    }

    const presentation = getNotificationPresentation(item.type, item.data)
    if (presentation.destination.supported && presentation.destination.to) {
      onClose()
      navigate(presentation.destination.to)
    } else if (presentation.destination.pendingNotice) {
      setActionNotice(presentation.destination.pendingNotice)
    }
  }

  const handleMarkAllRead = async () => {
    setActionNotice(null)
    setActionError(null)
    try {
      await mutations.markAllRead.mutateAsync()
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Không thể đánh dấu tất cả đã đọc.'
      )
    }
  }

  return (
    <div className={styles.wrap} data-testid="notifications-inbox">
      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist" aria-label="Bộ lọc thông báo">
          <button
            type="button"
            role="tab"
            aria-selected={!unreadOnly}
            className={`${styles.tabBtn} ${!unreadOnly ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => {
              setUnreadOnly(false)
              setPage(1)
            }}
            data-testid="notifications-filter-all"
          >
            Tất cả
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={unreadOnly}
            className={`${styles.tabBtn} ${unreadOnly ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => {
              setUnreadOnly(true)
              setPage(1)
            }}
            data-testid="notifications-filter-unread"
          >
            Chưa đọc ({unreadCount})
          </button>
        </div>

        <button
          type="button"
          className={styles.markAllBtn}
          disabled={unreadCount === 0 || mutations.markAllRead.isPending}
          onClick={handleMarkAllRead}
          data-testid="notifications-mark-all-read-btn"
        >
          <CheckCheck size={14} aria-hidden="true" />
          <span>Đánh dấu tất cả đã đọc</span>
        </button>
      </div>

      {actionNotice && (
        <div className={styles.noticeBanner} role="status" data-testid="notifications-action-notice">
          {actionNotice}
        </div>
      )}

      {actionError && (
        <div className={styles.errorBanner} role="alert" data-testid="notifications-action-error">
          <span>{actionError}</span>
          <Button variant="ghost" size="sm" onClick={() => setActionError(null)}>
            Đóng
          </Button>
        </div>
      )}

      {inboxQuery.isLoading ? (
        <div data-testid="notifications-loading">
          <LoadingSkeleton height={160} />
        </div>
      ) : inboxQuery.isError ? (
        <div data-testid="notifications-error">
          <ErrorBanner error={inboxQuery.error} onRetry={() => void inboxQuery.refetch()} />
        </div>
      ) : items.length === 0 ? (
        <div className={styles.emptyBox} data-testid="notifications-empty">
          <Bell size={22} aria-hidden="true" />
          <strong>{unreadOnly ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}</strong>
          <span>
            {unreadOnly
              ? 'Bạn đã đọc hết tất cả thông báo hiện tại.'
              : 'Khi có nhắc nhở Streak, Poke hoặc lời mời từ bạn bè, thông báo sẽ xuất hiện tại đây.'}
          </span>
        </div>
      ) : (
        <div className={styles.list} data-testid="notifications-list">
          {items.map((item) => {
            const unread = isNotificationUnread(item)
            const presentation = getNotificationPresentation(item.type, item.data)
            const toneClass =
              presentation.tone === 'accent'
                ? styles.toneAccent
                : presentation.tone === 'reward'
                  ? styles.toneReward
                  : presentation.tone === 'danger'
                    ? styles.toneDanger
                    : ''

            return (
              <button
                key={item.id}
                type="button"
                className={`${styles.card} ${unread ? styles.cardUnread : ''}`.trim()}
                onClick={() => void handleSelectNotification(item)}
                data-testid="notification-item"
                data-notification-id={item.id}
                data-notification-type={item.type}
                data-unread={unread ? 'true' : 'false'}
              >
                <span className={`${styles.iconBadge} ${toneClass}`.trim()}>
                  {renderNotificationIcon(presentation.icon)}
                </span>
                <span className={styles.bodyCol}>
                  <span className={styles.titleRow}>
                    <span className={styles.title}>{item.title}</span>
                    {unread && (
                      <span
                        className={styles.unreadDot}
                        aria-label="Chưa đọc"
                        data-testid="notification-unread-dot"
                      />
                    )}
                  </span>
                  <p className={styles.bodyText}>{item.body}</p>
                  <span className={styles.metaRow}>
                    <span className={styles.categoryTag}>{presentation.categoryLabel}</span>
                    <time dateTime={item.createdAt}>
                      {formatNotificationTimestamp(item.createdAt)}
                    </time>
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className={styles.pagination} data-testid="notifications-pagination">
          <Button
            variant="ghost"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Trang trước
          </Button>
          <span>
            Trang {pagination.page} / {pagination.totalPages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Trang sau
          </Button>
        </div>
      )}
    </div>
  )
}
