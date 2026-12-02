import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bell,
  CheckCheck,
  LogIn,
  Settings,
  Sparkles,
} from 'lucide-react'
import { useNotificationMutations, useNotificationsData } from '@/hooks/useNotificationsData'
import {
  useNotificationsStore,
  type UiNotificationItem,
} from '@/stores/notificationsStore'
import { NotificationCardRow } from './NotificationCardRow'
import {
  NotificationEdgeDialog,
  type NotificationEdgeDialogState,
} from './NotificationDialogs'
import styles from './NotificationsPage.module.css'

export interface NotificationBellDropdownProps {
  /** Mobile header navigates directly to full-screen /notifications instead of opening a narrow popover */
  mobileDirectRoute?: boolean
  testId?: string
}

export function NotificationBellDropdown({
  mobileDirectRoute = false,
  testId = 'header-notifications-bell-btn',
}: NotificationBellDropdownProps) {
  const navigate = useNavigate()
  const { items, unreadCount, unreadBadgeText, isGuestIsolated, source } = useNotificationsData()
  const storeMarkAsRead = useNotificationsStore((s) => s.markAsRead)
  const storeMarkAllAsRead = useNotificationsStore((s) => s.markAllAsRead)
  const liveMutations = useNotificationMutations()
  const markAsRead = (id: string) => {
    if (source === 'LIVE') liveMutations.markRead.mutate(id)
    else storeMarkAsRead(id)
  }
  const markAllAsRead = () => {
    if (source === 'LIVE') liveMutations.markAllRead.mutate()
    else storeMarkAllAsRead()
  }
  const setDemoPreviewOptIn = useNotificationsStore((s) => s.setDemoPreviewOptIn)

  const [open, setOpen] = useState(false)
  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all')
  const [edgeDialog, setEdgeDialog] = useState<NotificationEdgeDialogState | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const dropdownItems = useMemo(() => {
    const filtered = filterTab === 'unread' ? items.filter((n) => n.readAt === null) : items
    return filtered.slice(0, 7)
  }, [items, filterTab])

  const handleBellClick = () => {
    const isNarrowViewport = typeof window !== 'undefined' && window.innerWidth <= 767
    if (mobileDirectRoute || isNarrowViewport) {
      setOpen(false)
      navigate('/notifications')
      return
    }
    setOpen((prev) => !prev)
  }

  const handleOpenDestination = (item: UiNotificationItem) => {
    markAsRead(item.id)
    if (
      item.destination.status === 'MISSING_DELETED' ||
      item.destination.status === 'PERMISSION_REVOKED' ||
      item.destination.status === 'FE18_PENDING'
    ) {
      setOpen(false)
      setEdgeDialog({ kind: item.destination.status, item })
      return
    }
    if (item.destination.route) {
      setOpen(false)
      navigate(item.destination.route)
    }
  }

  const bellAriaLabel =
    unreadCount > 0 ? `Thông báo (${unreadBadgeText} chưa đọc)` : 'Thông báo'

  return (
    <>
      <div className={styles.bellWrap} ref={wrapRef}>
        <button
          ref={triggerRef}
          type="button"
          className={`${styles.bellBtn} ${open ? styles.bellBtnActive : ''}`.trim()}
          onClick={handleBellClick}
          aria-label={bellAriaLabel}
          aria-expanded={!mobileDirectRoute ? open : undefined}
          aria-haspopup={!mobileDirectRoute ? 'dialog' : undefined}
          data-testid={testId}
        >
          <Bell size={18} aria-hidden="true" />
          {unreadBadgeText && (
            <span className={styles.bellBadge} data-testid="header-notifications-badge">
              {unreadBadgeText}
            </span>
          )}
        </button>

        {open && (
          <div
            className={styles.dropdown}
            role="dialog"
            aria-label="Thông báo gần đây"
            data-testid="header-notifications-dropdown"
          >
            <div className={styles.dropdownHead}>
              <div className={styles.dropdownTitleRow}>
                <h2 className={styles.dropdownTitle}>Thông báo</h2>
                {!isGuestIsolated && (
                  <span className={styles.sourcePillDemo}>{source === 'LIVE' ? 'LIVE' : 'DEMO'}</span>
                )}
              </div>
              <div className={styles.dropdownHeadActions}>
                {!isGuestIsolated && unreadCount > 0 && (
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    style={{ minHeight: 30, padding: '3px 9px', fontSize: 11.5 }}
                    onClick={markAllAsRead}
                    data-testid="dropdown-mark-all-read-btn"
                  >
                    <CheckCheck size={13} aria-hidden="true" />
                    <span>Đọc hết</span>
                  </button>
                )}
                <Link
                  to="/settings"
                  className={styles.btnIconGhost}
                  style={{ width: 30, height: 30 }}
                  aria-label="Cài đặt thông báo"
                  title="Cài đặt thông báo"
                  onClick={() => setOpen(false)}
                >
                  <Settings size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>

            {isGuestIsolated ? (
              <div style={{ padding: 14 }}>
                <div className={styles.emptyCard} data-testid="dropdown-guest-guard">
                  <p className={styles.emptyTitle}>Thông báo được bảo vệ cho tài khoản</p>
                  <p className={styles.emptyDesc}>
                    Khách chưa đăng nhập không truy vấn thông báo cá nhân. Bạn có thể đăng nhập
                    hoặc bật xem trước dữ liệu mẫu DEMO.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                    <Link
                      to="/login"
                      className={styles.btnPrimary}
                      onClick={() => setOpen(false)}
                    >
                      <LogIn size={14} aria-hidden="true" />
                      <span>Đăng nhập</span>
                    </Link>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() => setDemoPreviewOptIn(true)}
                      data-testid="dropdown-enable-demo-btn"
                    >
                      <Sparkles size={14} aria-hidden="true" />
                      <span>Xem trước DEMO</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className={styles.dropdownSubBar}>
                  <div className={styles.modeCapsule} role="tablist" aria-label="Lọc nhanh">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={filterTab === 'all'}
                      className={`${styles.modeBtn} ${filterTab === 'all' ? styles.modeBtnActive : ''}`.trim()}
                      onClick={() => setFilterTab('all')}
                    >
                      Tất cả
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={filterTab === 'unread'}
                      className={`${styles.modeBtn} ${filterTab === 'unread' ? styles.modeBtnActive : ''}`.trim()}
                      onClick={() => setFilterTab('unread')}
                    >
                      Chưa đọc ({unreadCount})
                    </button>
                  </div>
                </div>

                <div className={styles.dropdownList}>
                  {dropdownItems.length === 0 ? (
                    <div className={styles.emptyCard} style={{ padding: '18px 12px' }}>
                      <p className={styles.emptyTitle}>Không có thông báo chưa đọc</p>
                      <p className={styles.emptyDesc}>Bạn đã xem hết các thông báo mới nhất.</p>
                    </div>
                  ) : (
                    dropdownItems.map((item) => (
                      <NotificationCardRow
                        key={item.id}
                        item={item}
                        compact
                        onOpenDestination={handleOpenDestination}
                        onMarkRead={markAsRead}
                      />
                    ))
                  )}
                </div>
              </>
            )}

            <div className={styles.dropdownFooter}>
              <Link
                to="/notifications"
                className={styles.dropdownViewAll}
                onClick={() => setOpen(false)}
                data-testid="dropdown-view-all-link"
              >
                <span>Xem tất cả thông báo</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </div>

      <NotificationEdgeDialog state={edgeDialog} onClose={() => setEdgeDialog(null)} />
    </>
  )
}
