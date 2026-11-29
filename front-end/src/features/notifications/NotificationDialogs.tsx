import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCheck,
  ExternalLink,
  EyeOff,
  Lock,
  Settings,
  Swords,
  Trash2,
  X,
} from 'lucide-react'
import type { UiNotificationItem } from '@/stores/notificationsStore'
import styles from './NotificationsPage.module.css'

export type NotificationEdgeDialogState =
  | { kind: 'MISSING_DELETED'; item: UiNotificationItem }
  | { kind: 'PERMISSION_REVOKED'; item: UiNotificationItem }
  | { kind: 'FE18_PENDING'; item: UiNotificationItem }

function AccessibleNotifDialog({
  open,
  title,
  testId,
  onClose,
  children,
}: {
  open: boolean
  title: string
  testId: string
  onClose: () => void
  children: React.ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const timer = window.setTimeout(() => panelRef.current?.focus(), 0)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('keydown', onKey)
      triggerRef.current?.focus()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className={styles.dialogBackdrop}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        className={styles.dialogPanel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        data-testid={testId}
      >
        <span className={styles.sheetHandle} aria-hidden="true" />
        <div className={styles.dialogHeader}>
          <h2 className={styles.dialogTitle}>{title}</h2>
          <button
            type="button"
            className={styles.btnIconGhost}
            onClick={onClose}
            aria-label="Đóng hộp thoại"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function NotificationEdgeDialog({
  state,
  onClose,
}: {
  state: NotificationEdgeDialogState | null
  onClose: () => void
}) {
  const kind = state?.kind
  const title =
    kind === 'MISSING_DELETED'
      ? 'Nội dung không còn tồn tại'
      : kind === 'PERMISSION_REVOKED'
        ? 'Không thể truy cập nội dung'
        : 'Tính năng Thử thách đang chuẩn bị (FE-18)'

  const testId =
    kind === 'MISSING_DELETED'
      ? 'notif-missing-deleted-dialog'
      : kind === 'PERMISSION_REVOKED'
        ? 'notif-permission-revoked-dialog'
        : 'notif-fe18-pending-dialog'

  return (
    <AccessibleNotifDialog open={Boolean(state)} title={title} testId={testId} onClose={onClose}>
      <p className={styles.dialogBody}>
        {state?.item.destination.fallbackMessage ??
          (kind === 'MISSING_DELETED'
            ? 'Mục liên kết với thông báo này đã bị xóa khỏi hệ thống.'
            : kind === 'PERMISSION_REVOKED'
              ? 'Quyền riêng tư đã thay đổi hoặc bạn không còn quyền xem nội dung này.'
              : 'Chi tiết Duo / Group Challenge sẽ được triển khai ở FE-18. Chưa có thay đổi nào được thực hiện.')}
      </p>
      <div className={styles.dialogFooter}>
        {kind === 'FE18_PENDING' && (
          <Link to="/work/quests" className={styles.btnSecondary} onClick={onClose}>
            <Swords size={14} aria-hidden="true" />
            <span>Xem Quest hiện có</span>
          </Link>
        )}
        <button type="button" className={styles.btnPrimary} onClick={onClose}>
          {kind === 'MISSING_DELETED' ? (
            <>
              <Trash2 size={14} aria-hidden="true" />
              <span>Đã hiểu</span>
            </>
          ) : kind === 'PERMISSION_REVOKED' ? (
            <>
              <Lock size={14} aria-hidden="true" />
              <span>Đóng</span>
            </>
          ) : (
            <span>Đóng</span>
          )}
        </button>
      </div>
    </AccessibleNotifDialog>
  )
}

export function NotificationMobileActionSheet({
  item,
  onClose,
  onOpenDestination,
  onToggleRead,
  onDismiss,
}: {
  item: UiNotificationItem | null
  onClose: () => void
  onOpenDestination: (item: UiNotificationItem) => void
  onToggleRead: (id: string) => void
  onDismiss: (id: string) => void
}) {
  return (
    <AccessibleNotifDialog
      open={Boolean(item)}
      title="Tùy chọn thông báo"
      testId="notif-mobile-action-sheet"
      onClose={onClose}
    >
      {item && (
        <div className={styles.sheetActionList}>
          <button
            type="button"
            className={styles.sheetActionBtn}
            onClick={() => {
              onClose()
              onOpenDestination(item)
            }}
          >
            <ExternalLink size={16} aria-hidden="true" />
            <span>{item.destination.label ?? 'Mở trang đích'}</span>
          </button>
          <button
            type="button"
            className={styles.sheetActionBtn}
            onClick={() => {
              onToggleRead(item.id)
              onClose()
            }}
          >
            <CheckCheck size={16} aria-hidden="true" />
            <span>{item.readAt ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}</span>
          </button>
          <button
            type="button"
            className={styles.sheetActionBtn}
            onClick={() => {
              onDismiss(item.id)
              onClose()
            }}
          >
            <EyeOff size={16} aria-hidden="true" />
            <span>Ẩn thông báo này</span>
          </button>
          <Link to="/settings" className={styles.sheetActionBtn} onClick={onClose}>
            <Settings size={16} aria-hidden="true" />
            <span>Cài đặt thông báo</span>
          </Link>
        </div>
      )}
    </AccessibleNotifDialog>
  )
}
