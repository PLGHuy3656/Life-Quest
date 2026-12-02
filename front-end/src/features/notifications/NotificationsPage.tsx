import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCheck,
  LogIn,
  RotateCcw,
  Settings,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react'
import { FoxStage } from '@/features/journal/JournalPrimitives'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationMutations, useNotificationsData } from '@/hooks/useNotificationsData'
import {
  NOTIFICATION_CATEGORIES,
  useNotificationsStore,
  type NotificationCategory,
  type NotificationTimeGroup,
  type UiNotificationItem,
} from '@/stores/notificationsStore'
import { NotificationCardRow } from './NotificationCardRow'
import {
  NotificationEdgeDialog,
  NotificationMobileActionSheet,
  type NotificationEdgeDialogState,
} from './NotificationDialogs'
import styles from './NotificationsPage.module.css'

const TIME_GROUP_ORDER: ReadonlyArray<{ id: NotificationTimeGroup; label: string }> = [
  { id: 'TODAY', label: 'Hôm nay' },
  { id: 'YESTERDAY', label: 'Hôm qua' },
  { id: 'EARLIER', label: 'Trước đó' },
]

export function NotificationsPage() {
  const generation = useAuthStore((s) => s.sessionGeneration)
  const restoring = useAuthStore((s) => s.isRestoringSession)
  if (restoring) return <p role="status">Đang khôi phục phiên đăng nhập…</p>
  return <NotificationsCenter key={generation} />
}

function NotificationsCenter() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { items, unreadCount, source, isGuestIsolated, isLoading, isError, refetch } = useNotificationsData()
  const live = source === 'LIVE'
  const mutations = useNotificationMutations()
  const [liveActionError, setLiveActionError] = useState<string | null>(null)

  const networkMode = useNotificationsStore((s) => s.networkMode)
  const actionError = useNotificationsStore((s) => s.actionError)
  const visibleLimit = useNotificationsStore((s) => s.visibleLimit)
  const lastFeedback = useNotificationsStore((s) => s.lastFeedback)
  const markAsRead = useNotificationsStore((s) => s.markAsRead)
  const toggleRead = useNotificationsStore((s) => s.toggleRead)
  const markAllAsRead = useNotificationsStore((s) => s.markAllAsRead)
  const dismissItem = useNotificationsStore((s) => s.dismissItem)
  const loadMore = useNotificationsStore((s) => s.loadMore)
  const setNetworkMode = useNotificationsStore((s) => s.setNetworkMode)
  const setDemoPreviewOptIn = useNotificationsStore((s) => s.setDemoPreviewOptIn)
  const clearActionError = useNotificationsStore((s) => s.clearActionError)
  const clearFeedback = useNotificationsStore((s) => s.clearFeedback)

  const [readFilter, setReadFilter] = useState<'all' | 'unread'>('all')
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | NotificationCategory>('ALL')
  const [edgeDialog, setEdgeDialog] = useState<NotificationEdgeDialogState | null>(null)
  const [mobileSheetItem, setMobileSheetItem] = useState<UiNotificationItem | null>(null)
  const [isBrowserOffline, setIsBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  )

  useEffect(() => {
    if (searchParams.get('preview') === 'demo') {
      setDemoPreviewOptIn(true)
    }
  }, [searchParams, setDemoPreviewOptIn])

  useEffect(() => {
    const onOnline = () => setIsBrowserOffline(false)
    const onOffline = () => setIsBrowserOffline(true)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (readFilter === 'unread' && item.readAt !== null) return false
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false
      return true
    })
  }, [items, readFilter, categoryFilter])

  const paginatedItems = useMemo(
    () => filteredItems.slice(0, visibleLimit),
    [filteredItems, visibleLimit]
  )

  const groupedItems = useMemo(() => {
    return TIME_GROUP_ORDER.map((group) => ({
      ...group,
      items: paginatedItems.filter((n) => n.timeGroup === group.id),
    })).filter((g) => g.items.length > 0)
  }, [paginatedItems])

  const hasMore = filteredItems.length > paginatedItems.length

  const markLiveRead = async (id: string) => {
    setLiveActionError(null)
    try {
      await mutations.markRead.mutateAsync(id)
      return true
    } catch {
      setLiveActionError('Không thể đánh dấu đã đọc. Vui lòng thử lại.')
      return false
    }
  }

  const handleMarkAll = async () => {
    if (!live) {
      markAllAsRead()
      return
    }
    setLiveActionError(null)
    try {
      await mutations.markAllRead.mutateAsync()
    } catch {
      setLiveActionError('Không thể đánh dấu tất cả đã đọc. Vui lòng thử lại.')
    }
  }

  const handleOpenDestination = async (item: UiNotificationItem) => {
    if (live) {
      if (item.readAt === null && !(await markLiveRead(item.id))) return
    } else {
      markAsRead(item.id)
    }
    if (
      item.destination.status === 'MISSING_DELETED' ||
      item.destination.status === 'PERMISSION_REVOKED' ||
      item.destination.status === 'FE18_PENDING' || (live && !item.destination.route)
    ) {
      setEdgeDialog({ kind: item.destination.status === 'SUPPORTED' || item.destination.status === 'PREVIEW_ONLY' ? 'FE18_PENDING' : item.destination.status, item })
      return
    }
    if (item.destination.route) {
      navigate(item.destination.route)
    }
  }

  const showOffline = isBrowserOffline || (!live && networkMode === 'offline')
  const showError = live ? isError : networkMode === 'error'
  const showLoading = live ? isLoading : networkMode === 'loading'
  const visibleActionError = live ? liveActionError : actionError

  return (
    <div
      className={styles.page}
      data-testid="notifications-center-page"
      data-source={source}
    >
      {/* Row 1: Header */}
      <header className={styles.headerRow}>
        <div className={styles.titleGroup}>
          <div className={styles.titleLine}>
            <h1 className={styles.pageTitle}>Trung tâm Thông báo</h1>
            <span
              className={source === 'LIVE' ? styles.sourcePillLive : styles.sourcePillDemo}
              data-testid="notifications-source-badge"
            >
              <Sparkles size={11} aria-hidden="true" />
              <span>{source === 'LIVE' ? 'LIVE' : 'DEMO · Xem trước cục bộ'}</span>
            </span>
          </div>
          <p className={styles.subtitle}>
            {isGuestIsolated
              ? 'Đăng nhập để đồng bộ thông báo cá nhân từ máy chủ LifeQuest.'
              : `Bạn có ${unreadCount} thông báo chưa đọc trong tổng số ${items.length} thông báo gần đây.`}
          </p>
        </div>

        <div className={styles.headerActions}>
          {!isGuestIsolated && unreadCount > 0 && (
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => void handleMarkAll()}
              disabled={live && mutations.markAllRead.isPending}
              data-testid="notifications-mark-all-read-btn"
            >
              <CheckCheck size={14} aria-hidden="true" />
              <span>Đánh dấu tất cả đã đọc</span>
            </button>
          )}
          <Link to="/settings" className={styles.btnSecondary} data-testid="notifications-settings-link">
            <Settings size={14} aria-hidden="true" />
            <span>Cài đặt thông báo</span>
          </Link>
        </div>
      </header>

      {/* Guest Protection Card (Strict Guest Query Isolation) */}
      {isGuestIsolated ? (
        <section className={styles.emptyCard} data-testid="notifications-guest-guard">
          <FoxStage mood="camp" compact caption="Thông báo riêng tư được bảo vệ" />
          <h2 className={styles.emptyTitle}>Đăng nhập để xem thông báo của bạn</h2>
          <p className={styles.emptyDesc}>
            Khách chưa đăng nhập sẽ không gửi truy vấn thông báo cá nhân tới máy chủ. Bạn có thể
            đăng nhập hoặc bật chế độ xem trước dữ liệu mẫu (DEMO) để kiểm thử giao diện.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            <Link to="/login" className={styles.btnPrimary}>
              <LogIn size={14} aria-hidden="true" />
              <span>Đăng nhập</span>
            </Link>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => setDemoPreviewOptIn(true)}
              data-testid="notifications-enable-demo-btn"
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Xem trước giao diện DEMO</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Row 2: Unified #FBF7EF Toolbar */}
          <div className={styles.toolbar} role="region" aria-label="Bộ lọc thông báo">
            <div className={styles.toolbarTop}>
              <div className={styles.modeCapsule} role="tablist" aria-label="Trạng thái đọc">
                <button
                  type="button"
                  role="tab"
                  aria-selected={readFilter === 'all'}
                  className={`${styles.modeBtn} ${readFilter === 'all' ? styles.modeBtnActive : ''}`.trim()}
                  onClick={() => setReadFilter('all')}
                  data-testid="notifications-tab-all"
                >
                  <span>Tất cả</span>
                  <span className={styles.countPill}>{items.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={readFilter === 'unread'}
                  className={`${styles.modeBtn} ${readFilter === 'unread' ? styles.modeBtnActive : ''}`.trim()}
                  onClick={() => setReadFilter('unread')}
                  data-testid="notifications-tab-unread"
                >
                  <span>Chưa đọc</span>
                  <span className={styles.countPill} data-testid="notifications-unread-tab-count">
                    {unreadCount}
                  </span>
                </button>
              </div>
            </div>

            <div className={styles.categoryRail} role="tablist" aria-label="Lọc theo danh mục">
              {NOTIFICATION_CATEGORIES.map((cat) => {
                const active = categoryFilter === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`${styles.catChip} ${active ? styles.catChipActive : ''}`.trim()}
                    onClick={() => setCategoryFilter(cat.id)}
                    data-testid={`notifications-cat-${cat.id.toLowerCase()}`}
                  >
                    {cat.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Offline / Error / Action Failed / Feedback Banners */}
          {showOffline && (
            <div
              className={`${styles.statusBanner} ${styles.bannerOffline}`}
              role="status"
              aria-live="polite"
              data-testid="notifications-offline-banner"
            >
              <span className={styles.bannerLeft}>
                <WifiOff size={15} aria-hidden="true" />
                <span>Bạn đang ngoại tuyến. Danh sách đang hiển thị bản xem trước cục bộ.</span>
              </span>
              {networkMode === 'offline' && (
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => live ? refetch() : setNetworkMode('ready')}
                >
                  Thử lại
                </button>
              )}
            </div>
          )}

          {showError && (
            <div
              className={`${styles.statusBanner} ${styles.bannerError}`}
              role="alert"
              data-testid="notifications-error-banner"
            >
              <span className={styles.bannerLeft}>
                <AlertTriangle size={15} aria-hidden="true" />
                <span>Không thể tải thông báo lúc này. Vui lòng thử lại.</span>
              </span>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => live ? refetch() : setNetworkMode('ready')}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          )}

          {visibleActionError && (
            <div
              className={`${styles.statusBanner} ${styles.bannerError}`}
              role="alert"
              data-testid="notifications-action-failed-banner"
            >
              <span className={styles.bannerLeft}>
                <AlertTriangle size={15} aria-hidden="true" />
                <span>{visibleActionError}</span>
              </span>
              <button
                type="button"
                className={styles.btnIconGhost}
                onClick={() => {
                  if (live) setLiveActionError(null)
                  else {
                    clearActionError()
                    setNetworkMode('ready')
                  }
                }}
                aria-label="Đóng lỗi"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          {!live && lastFeedback && (
            <div
              className={`${styles.statusBanner} ${styles.bannerSuccess}`}
              role="status"
              aria-live="polite"
              data-testid="notifications-feedback-banner"
            >
              <span className={styles.bannerLeft}>{lastFeedback}</span>
              <button
                type="button"
                className={styles.btnIconGhost}
                onClick={clearFeedback}
                aria-label="Đóng thông báo"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Main Content */}
          {live && showError ? null : showLoading ? (
            <section
              className={styles.cardList}
              aria-busy="true"
              aria-label="Đang tải thông báo"
              data-testid="notifications-loading-skeletons"
            >
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className={styles.skeletonRow} />
              ))}
            </section>
          ) : groupedItems.length === 0 ? (
            <section className={styles.emptyCard} data-testid="notifications-empty-state">
              <FoxStage mood="camp" compact caption="Không có thông báo mới trong mục này" />
              <h2 className={styles.emptyTitle}>
                {readFilter === 'unread'
                  ? 'Bạn đã đọc hết mọi thông báo!'
                  : 'Chưa có thông báo nào phù hợp'}
              </h2>
              <p className={styles.emptyDesc}>
                {readFilter === 'unread'
                  ? 'Tuyệt vời! Quay lại tab Tất cả để xem lịch sử hoạt động hoặc trở về Trang chủ.'
                  : 'Thử chọn danh mục khác để xem các thông báo gần đây của bạn.'}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                {(readFilter !== 'all' || categoryFilter !== 'ALL') && (
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={() => {
                      setReadFilter('all')
                      setCategoryFilter('ALL')
                    }}
                  >
                    Xem tất cả thông báo
                  </button>
                )}
                <Link to="/" className={styles.btnPrimary}>
                  Về Trang chủ
                </Link>
              </div>
            </section>
          ) : (
            <>
              {groupedItems.map((group) => (
                <section
                  key={group.id}
                  className={styles.groupSection}
                  aria-label={group.label}
                  data-testid={`notifications-group-${group.id.toLowerCase()}`}
                >
                  <h2 className={styles.groupHeading}>{group.label}</h2>
                  <div className={styles.cardList}>
                    {group.items.map((item) => (
                      <NotificationCardRow
                        key={item.id}
                        item={item}
                        onOpenDestination={(target) => void handleOpenDestination(target)}
                        onMarkRead={live ? (id) => void markLiveRead(id) : markAsRead}
                        onToggleRead={live ? undefined : toggleRead}
                        onOpenMobileSheet={live ? undefined : (target) => setMobileSheetItem(target)}
                      />
                    ))}
                  </div>
                </section>
              ))}

              {hasMore && (
                <div className={styles.loadMoreWrap}>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={loadMore}
                    data-testid="notifications-load-more-btn"
                  >
                    Xem thêm thông báo ({filteredItems.length - paginatedItems.length} còn lại)
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      <NotificationEdgeDialog state={edgeDialog} onClose={() => setEdgeDialog(null)} />

      <NotificationMobileActionSheet
        item={mobileSheetItem}
        onClose={() => setMobileSheetItem(null)}
        onOpenDestination={handleOpenDestination}
        onToggleRead={toggleRead}
        onDismiss={dismissItem}
      />
    </div>
  )
}
