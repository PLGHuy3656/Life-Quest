import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Copy,
  Lock,
  MessageCircle,
  Search,
  Send,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import type { SocialFeedPost } from '@/services/api/socialContracts'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import styles from './SocialFeedSection.module.css'

export interface SocialShareDialogProps {
  post: SocialFeedPost | null
  onClose: () => void
}

type ShareRecipientFilter = 'all' | 'friends' | 'groups'

interface ShareRecipient {
  id: string
  slug: string
  kind: 'friend' | 'group'
  name: string
  subtitle: string
  initials: string
}

export function SocialShareDialog({ post, onClose }: SocialShareDialogProps) {
  const people = useFriendsStore((s) => s.people)
  const conversations = useMessengerStore((s) => s.conversations)
  const [recipientFilter, setRecipientFilter] = useState<ShareRecipientFilter>('all')
  const [search, setSearch] = useState('')
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({})
  const [copied, setCopied] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  const friendRecipients = useMemo<ShareRecipient[]>(
    () =>
      people
        .filter((p) => p.relation === 'FRIEND')
        .map((f) => ({
          id: f.id,
          slug: f.slug,
          kind: 'friend',
          name: f.displayName,
          subtitle: `@${f.username}`,
          initials: f.initials,
        })),
    [people]
  )

  const groupRecipients = useMemo<ShareRecipient[]>(
    () =>
      conversations
        .filter((c) => c.type === 'GROUP')
        .map((g) => ({
          id: g.id,
          slug: g.id,
          kind: 'group',
          name: g.title,
          subtitle: `Nhóm · ${g.members.length} thành viên`,
          initials: g.avatarInitials,
        })),
    [conversations]
  )

  const filteredRecipients = useMemo(() => {
    const base =
      recipientFilter === 'friends'
        ? friendRecipients
        : recipientFilter === 'groups'
          ? groupRecipients
          : [...friendRecipients, ...groupRecipients]
    const q = search.trim().toLowerCase()
    if (!q) return base
    return base.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q)
    )
  }, [recipientFilter, friendRecipients, groupRecipients, search])

  useEffect(() => {
    if (!post) return
    setRecipientFilter('all')
    setSearch('')
    setSentIds({})
    setCopied(false)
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
  }, [post, onClose])

  if (!post) return null

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?moment=${encodeURIComponent(post.id)}`
      : `https://lifequest.app/?moment=${encodeURIComponent(post.id)}`

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(shareUrl)
    } catch {
      // Fallback gracefully when clipboard API is blocked
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2200)
  }

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Khoảnh khắc của ${post.authorName} trên LifeQuest`,
          text: post.caption,
          url: shareUrl,
        })
        return
      } catch {
        // User cancelled or native share unavailable -> fall back to copy
      }
    }
    await handleCopyLink()
  }

  return (
    <div
      className={styles.shareBackdrop}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        className={styles.shareDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="social-share-dialog-title"
        tabIndex={-1}
        data-testid="social-share-dialog"
      >
        <span className={styles.shareSheetHandle} aria-hidden="true" />

        <div className={styles.shareHeader}>
          <div className={styles.shareTitleWrap}>
            <span className={styles.shareTitleIcon} aria-hidden="true">
              <Share2 size={15} />
            </span>
            <div>
              <h2 id="social-share-dialog-title" className={styles.shareTitle}>
                Chia sẻ khoảnh khắc
              </h2>
              <span className={styles.shareSub}>Gửi cho bạn đồng hành hoặc sao chép liên kết</span>
            </div>
          </div>
          <button
            type="button"
            className={styles.shareCloseBtn}
            onClick={onClose}
            aria-label="Đóng hộp thoại chia sẻ"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Post Preview Snippet */}
        <div className={styles.sharePostPreview}>
          <div className={styles.sharePostTop}>
            <strong>{post.authorName}</strong>
            <span className={styles.sharePostHandle}>{post.authorTag}</span>
            <span className={styles.sharePrivacyPill}>
              {post.visibility === 'FRIENDS' ? (
                <>
                  <Users size={10} aria-hidden="true" />
                  <span>Chỉ bạn bè</span>
                </>
              ) : (
                <>
                  <Lock size={10} aria-hidden="true" />
                  <span>Riêng tư</span>
                </>
              )}
            </span>
          </div>
          <p className={styles.sharePostCaption}>{post.caption}</p>
        </div>

        {post.visibility === 'PRIVATE' && (
          <div className={styles.sharePrivateWarning} role="note">
            <Lock size={14} aria-hidden="true" />
            <span>
              Bài viết đang ở chế độ <strong>Riêng tư</strong>. Người khác sẽ không thể xem nội
              dung cho tới khi chủ bài viết đổi quyền hiển thị.
            </span>
          </div>
        )}

        {/* Quick Send to Friends & Groups */}
        <div className={styles.shareSection}>
          <div className={styles.shareSectionHead}>
            <span className={styles.shareSectionLabel}>
              <MessageCircle size={13} aria-hidden="true" />
              <span>Gửi qua Tin nhắn cho bạn bè &amp; nhóm</span>
            </span>
            <span className={styles.sharePreviewTag}>
              <Sparkles size={11} aria-hidden="true" /> Xem trước
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Lọc người nhận chia sẻ"
            style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
          >
            {(
              [
                { id: 'all', label: `Tất cả (${friendRecipients.length + groupRecipients.length})` },
                { id: 'friends', label: `Bạn bè (${friendRecipients.length})` },
                { id: 'groups', label: `Nhóm (${groupRecipients.length})` },
              ] as const
            ).map((tab) => {
              const active = recipientFilter === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRecipientFilter(tab.id)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: active ? '1px solid #16324A' : '1px solid rgba(22, 50, 74, 0.14)',
                    background: active ? '#16324A' : '#FFFFFF',
                    color: active ? '#FBF7EF' : '#3F5568',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <div className={styles.shareSearchBox}>
            <Search size={14} color="#637381" aria-hidden="true" />
            <input
              type="search"
              className={styles.shareSearchInput}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm bạn bè hoặc nhóm để gửi..."
              aria-label="Tìm bạn bè hoặc nhóm để chia sẻ"
            />
          </div>

          {filteredRecipients.length === 0 ? (
            <div className={styles.shareEmpty}>Không tìm thấy bạn bè hoặc nhóm phù hợp.</div>
          ) : (
            <div className={styles.shareFriendList}>
              {filteredRecipients.map((recipient) => {
                const isSent = Boolean(sentIds[recipient.id])
                return (
                  <div
                    key={recipient.id}
                    className={styles.shareFriendRow}
                    data-testid={`share-recipient-row-${recipient.slug}`}
                  >
                    <div className={styles.shareFriendInfo}>
                      <span
                        className={styles.shareFriendAvatar}
                        style={
                          recipient.kind === 'group'
                            ? { background: 'linear-gradient(135deg, #214566, #16324A)' }
                            : undefined
                        }
                        aria-hidden="true"
                      >
                        {recipient.initials}
                      </span>
                      <div className={styles.shareFriendMeta}>
                        <span className={styles.shareFriendName}>{recipient.name}</span>
                        <span className={styles.shareFriendHandle}>{recipient.subtitle}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={isSent ? styles.shareSentBtn : styles.shareSendBtn}
                      disabled={isSent}
                      onClick={() => setSentIds((prev) => ({ ...prev, [recipient.id]: true }))}
                      data-testid={`share-send-recipient-${recipient.slug}`}
                    >
                      {isSent ? (
                        <>
                          <Check size={13} aria-hidden="true" />
                          <span>Đã gửi</span>
                        </>
                      ) : (
                        <>
                          <Send size={13} aria-hidden="true" />
                          <span>Gửi</span>
                        </>
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Copy Link & Native Share */}
        <div className={styles.shareSection}>
          <span className={styles.shareSectionLabel}>Sao chép liên kết</span>
          <div className={styles.shareLinkRow}>
            <input
              type="text"
              readOnly
              value={shareUrl}
              className={styles.shareLinkInput}
              aria-label="Liên kết khoảnh khắc"
              onFocus={(e) => e.currentTarget.select()}
            />
            <button
              type="button"
              className={styles.shareCopyBtn}
              onClick={() => void handleCopyLink()}
              data-testid="social-share-copy-btn"
            >
              {copied ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  <span>Đã chép</span>
                </>
              ) : (
                <>
                  <Copy size={14} aria-hidden="true" />
                  <span>Sao chép</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className={styles.shareFooter}>
          <span className={styles.shareFooterNote}>
            Gửi tin nhắn trực tiếp đang ở chế độ xem trước cục bộ (chờ Social/Messaging API).
          </span>
          <div className={styles.shareFooterActions}>
            <button
              type="button"
              className={styles.shareSecondaryBtn}
              onClick={() => void handleNativeShare()}
            >
              <Share2 size={13} aria-hidden="true" />
              <span>Chia sẻ khác</span>
            </button>
            <button type="button" className={styles.sharePrimaryBtn} onClick={onClose}>
              Xong
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
