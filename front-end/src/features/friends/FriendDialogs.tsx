import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ShieldOff,
  Swords,
  User,
  UserMinus,
  X,
} from 'lucide-react'
import type { FriendDirectoryPerson } from '@/stores/friendsStore'
import styles from './FriendsPage.module.css'

export type FriendConfirmKind = 'unfriend' | 'block'

interface AccessibleDialogProps {
  open: boolean
  title: string
  onClose: () => void
  testId: string
  children: React.ReactNode
}

function AccessibleDialog({ open, title, onClose, testId, children }: AccessibleDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusTimer = window.setTimeout(() => {
      panelRef.current?.focus()
    }, 0)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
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
            className={styles.searchClearBtn}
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

export function RelationshipConfirmDialog({
  target,
  kind,
  onClose,
  onConfirm,
}: {
  target: FriendDirectoryPerson | null
  kind: FriendConfirmKind | null
  onClose: () => void
  onConfirm: () => void
}) {
  const open = Boolean(target && kind)
  const isBlock = kind === 'block'
  const title = isBlock
    ? `Chặn ${target?.displayName ?? 'người dùng'}?`
    : `Hủy kết bạn với ${target?.displayName ?? 'người dùng'}?`

  return (
    <AccessibleDialog
      open={open}
      title={title}
      onClose={onClose}
      testId={isBlock ? 'friends-block-confirm-dialog' : 'friends-unfriend-confirm-dialog'}
    >
      <p className={styles.dialogBody}>
        {isBlock
          ? `Mọi quan hệ bạn bè và lời mời với ${target?.displayName} sẽ bị gỡ ngay. Người này sẽ không thể tìm thấy hay xem hồ sơ của bạn (xem trước cục bộ, chưa lưu máy chủ).`
          : `Bạn và ${target?.displayName} sẽ không còn thấy Album, Moments và thống kê chỉ dành cho bạn bè của nhau (xem trước cục bộ).`}
      </p>
      <div className={styles.dialogFooter}>
        <button type="button" className={styles.btnSecondary} onClick={onClose}>
          Hủy
        </button>
        <button
          type="button"
          className={isBlock ? styles.btnDanger : styles.btnPrimary}
          onClick={onConfirm}
          data-testid={isBlock ? 'confirm-block-btn' : 'confirm-unfriend-btn'}
        >
          {isBlock ? 'Chặn người dùng' : 'Xác nhận hủy kết bạn'}
        </button>
      </div>
    </AccessibleDialog>
  )
}

export function BlockedUsersDialog({
  open,
  blockedPeople,
  onUnblock,
  onClose,
  isLoading,
  hasError,
  unblockPending,
  onRetry,
}: {
  open: boolean
  blockedPeople: FriendDirectoryPerson[]
  onUnblock: (userId: string) => void
  isLoading?: boolean
  hasError?: boolean
  unblockPending?: boolean
  onRetry?: () => void
  onClose: () => void
}) {
  return (
    <AccessibleDialog
      open={open}
      title={`Danh sách đã chặn (${blockedPeople.length})`}
      onClose={onClose}
      testId="friends-blocked-dialog"
    >
      <p className={styles.dialogBody}>
        Người bị chặn sẽ bị ẩn khỏi Bạn bè, Tìm kiếm và Gợi ý. Khi bỏ chặn, hai người trở về trạng
        thái chưa kết bạn và không tự động khôi phục quan hệ cũ.
      </p>
      {isLoading ? (
        <p role="status">Đang tải danh sách đã chặn…</p>
      ) : hasError ? (
        <div role="alert">
          <p>Không tải được danh sách đã chặn.</p>
          <button type="button" className={styles.btnSecondary} onClick={onRetry}>Thử lại</button>
        </div>
      ) : blockedPeople.length === 0 ? (
        <div className={styles.emptyCard}>
          <p className={styles.emptyTitle}>Chưa có ai trong danh sách chặn</p>
          <p className={styles.emptyDesc}>
            Những tài khoản bạn chặn sẽ xuất hiện tại đây để bạn có thể bỏ chặn bất cứ lúc nào.
          </p>
        </div>
      ) : (
        <div className={styles.blockedList}>
          {blockedPeople.map((person) => (
            <div
              key={person.id}
              className={styles.blockedRow}
              data-testid={`blocked-user-row-${person.slug}`}
            >
              <div className={styles.personLink}>
                <span className={`${styles.avatar} ${styles[`tone_${person.avatarTone}`]}`} aria-hidden="true">
                  {person.initials}
                </span>
                <div className={styles.personMeta}>
                  <span className={styles.personName}>{person.displayName}</span>
                  <span className={styles.personHandle}>@{person.username}</span>
                </div>
              </div>
              <button
                type="button"
                className={styles.btnSecondary}
                disabled={unblockPending}
                onClick={() => onUnblock(person.id)}
                data-testid={`unblock-btn-${person.slug}`}
              >
                Bỏ chặn
              </button>
            </div>
          ))}
        </div>
      )}
      <div className={styles.dialogFooter}>
        <button type="button" className={styles.btnPrimary} onClick={onClose}>
          Đóng
        </button>
      </div>
    </AccessibleDialog>
  )
}

export function ChallengeInvitePreviewDialog({
  target,
  onClose,
}: {
  target: FriendDirectoryPerson | null
  onClose: () => void
}) {
  return (
    <AccessibleDialog
      open={Boolean(target)}
      title={`Mời ${target?.displayName ?? ''} tham gia Thử thách`}
      onClose={onClose}
      testId="friends-challenge-preview-dialog"
    >
      <p className={styles.dialogBody}>
        Mời <strong>{target?.displayName}</strong> tham gia <strong>Duo Đồng hành</strong> hoặc{' '}
        <strong>Duo 1v1</strong> trong Trung tâm Thử thách (chế độ xem trước cục bộ FE-18C — không
        cược Xu).
      </p>
      <div className={styles.dialogFooter}>
        <button type="button" className={styles.btnSecondary} onClick={onClose}>
          Đóng
        </button>
        <Link
          to="/work/habits"
          className={styles.btnPrimary}
          onClick={onClose}
          data-testid="friends-open-challenge-wizard-btn"
        >
          <Swords size={14} aria-hidden="true" />
          <span>Thách đấu Habit / Đồng hành</span>
        </Link>
      </div>
    </AccessibleDialog>
  )
}

export function MobileFriendActionSheet({
  target,
  onClose,
  onChallengeInvite,
  onUnfriend,
  onBlock,
}: {
  target: FriendDirectoryPerson | null
  onClose: () => void
  onChallengeInvite: (person: FriendDirectoryPerson) => void
  onUnfriend: (person: FriendDirectoryPerson) => void
  onBlock: (person: FriendDirectoryPerson) => void
}) {
  return (
    <AccessibleDialog
      open={Boolean(target)}
      title={target?.displayName ?? 'Tùy chọn bạn bè'}
      onClose={onClose}
      testId="friends-mobile-action-sheet"
    >
      {target && (
        <div className={styles.sheetActionList}>
          <Link
            to={`/profile/${target.slug}`}
            className={styles.sheetActionBtn}
            onClick={onClose}
          >
            <User size={16} aria-hidden="true" />
            <span>Xem hồ sơ @{target.username}</span>
          </Link>
          <button
            type="button"
            className={styles.sheetActionBtn}
            onClick={() => {
              onClose()
              onChallengeInvite(target)
            }}
          >
            <Swords size={16} aria-hidden="true" />
            <span>Mời Duo / Group Challenge (FE-18)</span>
          </button>
          <button
            type="button"
            className={styles.sheetActionBtn}
            onClick={() => {
              onClose()
              onUnfriend(target)
            }}
          >
            <UserMinus size={16} aria-hidden="true" />
            <span>Hủy kết bạn</span>
          </button>
          <button
            type="button"
            className={`${styles.sheetActionBtn} ${styles.sheetActionBtnDanger}`}
            onClick={() => {
              onClose()
              onBlock(target)
            }}
          >
            <ShieldOff size={16} aria-hidden="true" />
            <span>Chặn người dùng</span>
          </button>
        </div>
      )}
    </AccessibleDialog>
  )
}
