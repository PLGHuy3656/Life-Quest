import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Check, Flame, MoreHorizontal, RotateCcw, Share2, Sparkles, Trophy, X } from 'lucide-react'
import { MessengerStreakCard } from '@/features/collaboration/MessengerStreakCard'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { shopApi } from '@/services/api/shopApi'
import { useAuthStore } from '@/stores/authStore'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import { LiveActivityCard } from './LiveActivityCard'
import type { ChatImageItem, ChatMessage, Conversation } from './messengerTypes'
import styles from './MessagesPage.module.css'

export interface ChatTimelineProps {
  conversation: Conversation
  messages: ChatMessage[]
  onOpenImage: (images: ChatImageItem[], index: number, author: string, timeLabel: string) => void
  onNavigateQuest: (route: string) => void
  onRecallMessage?: (messageId: string) => Promise<void> | void
  onActivityMutated?: () => Promise<void> | void
  highlightedMessageId?: string | null
}

function SharedPostCardPhoto({ url, mediaCount }: { url: string; mediaCount: number }) {
  const src = usePrivatePhoto(url)
  if (!src) return null
  return (
    <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', marginTop: 2 }}>
      <img
        src={src}
        alt="Ảnh bài viết được chia sẻ"
        data-testid="messenger-shared-post-image"
        style={{
          width: '100%',
          maxHeight: 170,
          objectFit: 'cover',
          display: 'block',
          borderRadius: 10,
        }}
      />
      {mediaCount > 1 && (
        <span
          style={{
            position: 'absolute',
            right: 6,
            bottom: 6,
            padding: '2px 7px',
            borderRadius: 999,
            background: 'rgba(22, 50, 74, 0.78)',
            color: '#ffffff',
            fontSize: 11,
            fontWeight: 700,
          }}
        >
          +{mediaCount - 1} ảnh
        </span>
      )}
    </div>
  )
}

export const ChatTimeline = memo(function ChatTimeline({
  conversation,
  messages,
  onOpenImage,
  onNavigateQuest,
  onRecallMessage,
  onActivityMutated,
  highlightedMessageId = null
}: ChatTimelineProps) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<HTMLDivElement>(null)
  const [menuMsgId, setMenuMsgId] = useState<string | null>(null)
  const [confirmRecallId, setConfirmRecallId] = useState<string | null>(null)
  const [recallingId, setRecallingId] = useState<string | null>(null)
  const collabInvitations = useSocialCollaborationStore((s) => s.invitations)
  const habitDuels = useSocialCollaborationStore((s) => s.habitDuels)
  const acceptCollabInvite = useSocialCollaborationStore((s) => s.acceptInvitation)
  const declineCollabInvite = useSocialCollaborationStore((s) => s.declineInvitation)
  const cancelCollabInvite = useSocialCollaborationStore((s) => s.cancelInvitation)
  const replayFoxEvent = useFoxEventOverlayStore((s) => s.replayEvent)
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const [equippedChatBg, setEquippedChatBg] = useState<string | null>(null)
  const [equippedChatFrame, setEquippedChatFrame] = useState<string | null>(null)

  useEffect(() => {
    if (!isAuthenticated || conversation.isPreviewFixture) {
      setEquippedChatBg(null)
      setEquippedChatFrame(null)
      return
    }
    let active = true
    void shopApi
      .getInventory({ isEquipped: true })
      .then((items) => {
        if (!active || !Array.isArray(items)) return
        const bg = items.find((x) => x.equipSlot === 'CHAT_BACKGROUND')?.rewardItem?.code ?? null
        const frame = items.find((x) => x.equipSlot === 'CHAT_FRAME')?.rewardItem?.code ?? null
        setEquippedChatBg(bg)
        setEquippedChatFrame(frame)
      })
      .catch(() => {
        // Non-blocking: Messenger falls back cleanly to default styling
      })
    return () => {
      active = false
    }
  }, [isAuthenticated, conversation.isPreviewFixture])
  const chatSurfaceStyle = useMemo(() => {
    if (equippedChatBg === 'p2-chat-bg-meadow') {
      return {
        background: 'linear-gradient(155deg, rgba(226,246,238,0.52) 0%, rgba(251,247,239,0.92) 100%)',
      }
    }
    if (equippedChatBg === 'p2-chat-bg-starlight') {
      return {
        background: 'linear-gradient(155deg, rgba(22,50,74,0.08) 0%, rgba(238,242,255,0.58) 100%)',
      }
    }
    return undefined
  }, [equippedChatBg])
  const chatFrameOutlineStyle = useMemo(() => {
    if (equippedChatFrame === 'p2-chat-bubble-paper') {
      return { boxShadow: 'inset 0 0 0 2px rgba(217, 155, 30, 0.32)' }
    }
    if (equippedChatFrame === 'p2-chat-bubble-teal') {
      return { boxShadow: 'inset 0 0 0 2px rgba(22, 140, 120, 0.34)' }
    }
    return undefined
  }, [equippedChatFrame])

  useEffect(() => {
    if (highlightedMessageId) return
    bottomRef.current?.scrollIntoView?.({ behavior: 'auto', block: 'end' })
  }, [conversation.id, messages.length, highlightedMessageId])

  useEffect(() => {
    if (!highlightedMessageId || !timelineRef.current) return
    const target = timelineRef.current.querySelector<HTMLElement>(
      `[data-message-id="${CSS.escape(highlightedMessageId)}"]`
    )
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [highlightedMessageId])

  useEffect(() => {
    setMenuMsgId(null)
    setConfirmRecallId(null)
  }, [conversation.id])

  if (messages.length === 0) {
    return (
      <div
        className={styles.timelineEmpty}
        style={{ ...chatSurfaceStyle, ...chatFrameOutlineStyle }}
        role="log"
        aria-live="polite"
        data-testid="messenger-empty-timeline"
        data-chat-bg={equippedChatBg ?? 'default'}
        data-chat-frame={equippedChatFrame ?? 'default'}
      >
        <div className={`${styles.emptyAvatar} ${styles[`tone_${conversation.avatarTone}`]}`}>
          {conversation.avatarInitials}
        </div>
        <h3 className={styles.emptyTitle}>Bắt đầu trò chuyện với {conversation.title}</h3>
        <p className={styles.emptySub}>
          Gửi lời chào, chia sẻ khoảnh khắc học tập hoặc mời bạn cùng hoàn thành Quest.
          <br />
          {conversation.isPreviewFixture && <em>(FE-06A đang chạy mô phỏng cục bộ — chưa gửi lên máy chủ.)</em>}
        </p>
      </div>
    )
  }

  return (
    <div
      ref={timelineRef}
      className={styles.timeline}
      style={{ ...chatSurfaceStyle, ...chatFrameOutlineStyle }}
      role="log"
      aria-live="polite"
      aria-label={`Lịch sử tin nhắn với ${conversation.title}`}
      data-testid="messenger-timeline"
      data-chat-bg={equippedChatBg ?? 'default'}
      data-chat-frame={equippedChatFrame ?? 'default'}
    >
      {/* FE-18I Conversation Social Streak Card (tap to replay Fox; never auto-triggers on open) */}
      {conversation.isPreviewFixture && <MessengerStreakCard conversationId={conversation.id} />}
      {messages.map((msg, idx) => {
        const prev = idx > 0 ? messages[idx - 1] : null
        const next = idx < messages.length - 1 ? messages[idx + 1] : null
        const showDateSep = !prev || prev.dateGroupLabel !== msg.dateGroupLabel

        if (msg.kind === 'SYSTEM') {
          return (
            <div key={msg.id} className={styles.messageBlock}>
              {showDateSep && (
                <div className={styles.dateSeparator} role="separator">
                  <span>{msg.dateGroupLabel}</span>
                </div>
              )}
              <div className={styles.systemNotice} data-testid="messenger-system-notice">
                <Sparkles size={13} aria-hidden="true" />
                <span>{msg.text}</span>
              </div>
            </div>
          )
        }

        const isGroupedWithPrev =
          !showDateSep &&
          prev !== null &&
          prev.kind !== 'SYSTEM' &&
          prev.senderId === msg.senderId

        const isGroupedWithNext =
          next !== null &&
          next.kind !== 'SYSTEM' &&
          next.dateGroupLabel === msg.dateGroupLabel &&
          next.senderId === msg.senderId

        const showSenderHeader =
          !msg.isSelf && conversation.type === 'GROUP' && !isGroupedWithPrev

        const isHighlighted = highlightedMessageId === msg.id
        const canRecall = Boolean(
          !conversation.isPreviewFixture && msg.isSelf && !msg.recalled && onRecallMessage
        )
        const isMenuOpen = menuMsgId === msg.id
        const isConfirmingRecall = confirmRecallId === msg.id

        return (
          <div
            key={msg.id}
            className={`${styles.messageBlock} ${isGroupedWithPrev ? styles.messageGrouped : ''}`.trim()}
            data-testid="messenger-message-row"
            data-message-id={msg.id}
            data-grouped={isGroupedWithPrev ? 'true' : 'false'}
            data-self={msg.isSelf ? 'true' : 'false'}
            data-highlighted={isHighlighted ? 'true' : 'false'}
            style={
              isHighlighted
                ? {
                    background: 'rgba(242, 107, 58, 0.12)',
                    borderRadius: 14,
                    padding: '4px 6px',
                    transition: 'background 0.3s ease',
                  }
                : undefined
            }
          >
            {showDateSep && (
              <div className={styles.dateSeparator} role="separator">
                <span>{msg.dateGroupLabel}</span>
              </div>
            )}

            <div className={`${styles.bubbleRow} ${msg.isSelf ? styles.bubbleRowSelf : ''}`.trim()}>
              {!msg.isSelf && (
                <div className={styles.rowAvatarSlot} aria-hidden="true">
                  {!isGroupedWithNext && (
                    <span className={`${styles.miniAvatar} ${styles[`tone_${msg.senderTone}`]}`}>
                      {msg.senderInitials}
                    </span>
                  )}
                </div>
              )}

              {canRecall && (
                <div style={{ position: 'relative', alignSelf: 'center', marginRight: 4 }}>
                  <button
                    type="button"
                    aria-label="Tùy chọn tin nhắn"
                    aria-expanded={isMenuOpen}
                    data-testid="message-action-btn"
                    onClick={() => {
                      setMenuMsgId((prevId) => (prevId === msg.id ? null : msg.id))
                      setConfirmRecallId(null)
                    }}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      border: '1px solid #eadfce',
                      background: isMenuOpen ? '#fff3ea' : '#ffffff',
                      color: '#667085',
                      display: 'grid',
                      placeItems: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <MoreHorizontal size={14} aria-hidden="true" />
                  </button>
                  {isMenuOpen && (
                    <div
                      role="menu"
                      data-testid="message-action-menu"
                      style={{
                        position: 'absolute',
                        right: 0,
                        bottom: 'calc(100% + 4px)',
                        zIndex: 25,
                        minWidth: 168,
                        background: '#fffdf9',
                        border: '1px solid #eadfce',
                        borderRadius: 12,
                        boxShadow: '0 10px 24px rgba(22, 50, 74, 0.16)',
                        padding: 6,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      {!isConfirmingRecall ? (
                        <button
                          type="button"
                          role="menuitem"
                          data-testid="message-recall-btn"
                          onClick={() => setConfirmRecallId(msg.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 7,
                            padding: '7px 10px',
                            borderRadius: 8,
                            border: 'none',
                            background: 'transparent',
                            color: '#b42318',
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <RotateCcw size={13} aria-hidden="true" />
                          <span>Thu hồi tin nhắn</span>
                        </button>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 4 }}>
                          <span style={{ fontSize: 11.5, color: '#475467', lineHeight: 1.35 }}>
                            Thu hồi tin nhắn này với mọi người?
                          </span>
                          <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmRecallId(null)
                                setMenuMsgId(null)
                              }}
                              style={{
                                padding: '4px 9px',
                                borderRadius: 8,
                                border: '1px solid #dfd3c0',
                                background: '#ffffff',
                                color: '#475467',
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={recallingId === msg.id}
                              data-testid="message-recall-confirm-btn"
                              onClick={async () => {
                                setRecallingId(msg.id)
                                try {
                                  await onRecallMessage?.(msg.id)
                                  setConfirmRecallId(null)
                                  setMenuMsgId(null)
                                } finally {
                                  setRecallingId(null)
                                }
                              }}
                              style={{
                                padding: '4px 9px',
                                borderRadius: 8,
                                border: 'none',
                                background: '#b42318',
                                color: '#ffffff',
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              {recallingId === msg.id ? 'Đang thu hồi...' : 'Thu hồi'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className={`${styles.bubbleStack} ${msg.isSelf ? styles.bubbleStackSelf : ''}`.trim()}>
                {showSenderHeader && (
                  <span className={styles.senderName}>{msg.senderName}</span>
                )}

                {/* Recalled Tombstone */}
                {msg.recalled ? (
                  <div
                    data-testid="messenger-recalled-message"
                    style={{
                      padding: '8px 13px',
                      borderRadius: 16,
                      border: '1px dashed #d5cab8',
                      background: '#f8f5ef',
                      color: '#667085',
                      fontSize: 12.5,
                      fontStyle: 'italic',
                    }}
                  >
                    Tin nhắn đã được thu hồi
                  </div>
                ) : (
                  <>
                {/* Text / Mixed Text Bubble */}
                {msg.text && (
                  <div
                    className={`${styles.bubble} ${msg.isSelf ? styles.bubbleSelf : styles.bubbleIncoming} ${isGroupedWithPrev ? styles.bubbleContTop : ''} ${isGroupedWithNext ? styles.bubbleContBottom : ''}`.trim()}
                  >
                    <p className={styles.bubbleText}>{msg.text}</p>
                  </div>
                )}

                {/* Structured POST_SHARE Card (dynamically viewer-authorized) */}
                {msg.kind === 'POST_SHARE' && (
                  msg.sharedPost && !msg.sharedPostUnavailable ? (
                    <div
                      data-testid="messenger-shared-post-card"
                      style={{
                        width: '100%',
                        maxWidth: 270,
                        boxSizing: 'border-box',
                        padding: '11px 13px',
                        borderRadius: 14,
                        border: '1px solid #eadfce',
                        background: '#fffdf9',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        boxShadow: '0 4px 12px rgba(22, 50, 74, 0.06)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, color: '#168c78' }}>
                        <Share2 size={12} aria-hidden="true" />
                        <span>Bài viết được chia sẻ</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: '#475467' }}>
                        <strong style={{ color: '#16324a' }}>
                          {msg.sharedPost.author.displayName || msg.sharedPost.author.username}
                        </strong>{' '}
                        <span>@{msg.sharedPost.author.username}</span>
                      </div>
                      {msg.sharedPost.caption && (
                        <p
                          style={{
                            margin: 0,
                            fontSize: 13,
                            color: '#16324a',
                            lineHeight: 1.4,
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {msg.sharedPost.caption}
                        </p>
                      )}
                      {msg.sharedPost.firstMediaUrl && (
                        <SharedPostCardPhoto
                          url={msg.sharedPost.firstMediaUrl}
                          mediaCount={msg.sharedPost.mediaCount}
                        />
                      )}
                      <Link
                        to={`/posts/${msg.sharedPost.id}`}
                        data-testid="messenger-shared-post-link"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 12,
                          fontWeight: 700,
                          color: '#f26b3a',
                          textDecoration: 'none',
                          marginTop: 2,
                        }}
                      >
                        <span>Xem bài viết</span>
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  ) : (
                    <div
                      data-testid="messenger-shared-post-unavailable"
                      style={{
                        width: '100%',
                        maxWidth: 270,
                        boxSizing: 'border-box',
                        padding: '10px 12px',
                        borderRadius: 12,
                        border: '1px dashed #d5cab8',
                        background: '#faf6ef',
                        color: '#667085',
                        fontSize: 12.5,
                      }}
                    >
                      Bài viết không còn khả dụng hoặc bạn không có quyền xem.
                    </div>
                  )
                )}

                {/* Structured Live Activity / Collaboration / Challenge / Group Quest Card (INT-01I) */}
                {msg.activityCard && (
                  <LiveActivityCard card={msg.activityCard} onMutated={onActivityMutated} />
                )}

                {/* Image / Multi-Image Locket-Style Grid */}
                {msg.images && msg.images.length > 0 && (
                  <div
                    className={`${styles.mediaGrid} ${msg.images.length > 1 ? styles.mediaGridMulti : ''}`.trim()}
                    data-testid="messenger-media-grid"
                  >
                    {msg.images.map((img, imgIdx) => (
                      <button
                        key={img.id}
                        type="button"
                        className={styles.mediaThumbBtn}
                        onClick={() =>
                          onOpenImage(msg.images!, imgIdx, msg.senderName, msg.timeLabel)
                        }
                        aria-label={`Xem ảnh: ${img.alt}`}
                        data-testid={`messenger-image-${img.id}`}
                      >
                        <img src={img.src} alt={img.alt} className={styles.mediaThumbImg} />
                        {img.isLocalObjectUrl && (
                          <span className={styles.localImgTag}>Cục bộ</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {/* FE-18H/18J/19B Distinct Social Collaboration / Habit Duel / Verified Task Cards */}
                {msg.kind === 'SOCIAL_CARD' && msg.socialCard && (() => {
                  const card = msg.socialCard
                  const linkedInv = card.invitationId
                    ? collabInvitations.find((i) => i.id === card.invitationId)
                    : undefined
                  const linkedDuel =
                    card.cardKind === 'HABIT_DUEL_INVITE' || card.cardKind === 'DUEL_RESULT'
                      ? habitDuels.find((d) => d.id === card.entityId)
                      : undefined
                  const isPendingInv = linkedInv?.status === 'PENDING'
                  const isAcceptedInv = linkedInv?.status === 'ACCEPTED'
                  const isDeclinedInv = linkedInv?.status === 'DECLINED'
                  const isCancelledInv = linkedInv?.status === 'CANCELLED'
                  const isExpiredInv = linkedInv?.status === 'EXPIRED'
                  // F-01 Ownership: ONLY an eligible invitee (inviterId !== 'user-self' && inviteeIds includes 'user-self') sees Accept/Decline
                  const canRespondToInv = Boolean(
                    isPendingInv &&
                      linkedInv &&
                      linkedInv.inviterId !== 'user-self' &&
                      linkedInv.inviteeIds.includes('user-self')
                  )
                  const isOwnPendingInv = Boolean(
                    isPendingInv && linkedInv && linkedInv.inviterId === 'user-self'
                  )

                  return (
                    <div
                      className={styles.embeddedCard}
                      data-testid={`messenger-social-card-${card.cardKind.toLowerCase()}`}
                      data-entity-id={card.entityId}
                      data-duel-status={linkedDuel?.status}
                    >
                      <div className={styles.embeddedHead}>
                        <span className={styles.embeddedIconPeach} aria-hidden="true">
                          <Sparkles size={14} />
                        </span>
                        <span className={styles.embeddedType}>
                          {linkedDuel
                            ? `Habit Duel 1v1 · ${linkedDuel.durationDays} ngày · ${linkedDuel.status}`
                            : card.badge}
                        </span>
                      </div>
                      <div className={styles.embeddedTitle}>
                        {linkedDuel ? linkedDuel.habitTitle : card.title}
                      </div>
                      <div className={styles.embeddedMeta}>
                        {linkedDuel
                          ? `${linkedDuel.commonStartDate} → ${linkedDuel.endDate} · ${linkedDuel.participants[0].displayName}: hiện ${linkedDuel.participants[0].currentConsecutiveDays} / kỷ lục ${linkedDuel.participants[0].longestConsecutiveDays} ngày · ${linkedDuel.participants[1].displayName}: hiện ${linkedDuel.participants[1].currentConsecutiveDays} / kỷ lục ${linkedDuel.participants[1].longestConsecutiveDays} ngày`
                          : card.subtitle}
                      </div>
                      {linkedDuel?.status === 'COMPLETED' && linkedDuel.outcome && (
                        <div className={styles.embeddedStatusRow}>
                          <Trophy size={12} aria-hidden="true" />
                          <span>
                            Kết quả: {linkedDuel.outcome === 'DRAW' ? 'Hòa (DRAW)' : linkedDuel.outcome}
                          </span>
                        </div>
                      )}
                      {!linkedDuel &&
                        (isAcceptedInv || isDeclinedInv || isCancelledInv || isExpiredInv || isOwnPendingInv) && (
                          <div className={styles.embeddedStatusRow} data-testid={linkedInv ? `messenger-inv-status-${linkedInv.id}` : undefined}>
                            <span>
                              {isAcceptedInv
                                ? '✓ Đã chấp nhận'
                                : isDeclinedInv
                                  ? 'Đã từ chối lời mời'
                                  : isCancelledInv
                                    ? 'Đã hủy lời mời'
                                    : isExpiredInv
                                      ? 'Lời mời đã hết hạn'
                                      : 'Đã gửi · Đang chờ phản hồi'}
                            </span>
                          </div>
                        )}
                      <div className={styles.embeddedActions}>
                        {canRespondToInv && linkedInv && (
                          <>
                            <button
                              type="button"
                              className={styles.embeddedBtnPrimary}
                              onClick={() => acceptCollabInvite(linkedInv.id)}
                              data-testid={`messenger-inv-accept-${linkedInv.id}`}
                            >
                              <Check size={13} aria-hidden="true" />
                              <span>Chấp nhận</span>
                            </button>
                            <button
                              type="button"
                              className={styles.embeddedBtnDisabled}
                              style={{ cursor: 'pointer', opacity: 1 }}
                              onClick={() => declineCollabInvite(linkedInv.id)}
                              data-testid={`messenger-inv-decline-${linkedInv.id}`}
                            >
                              <X size={13} aria-hidden="true" />
                              <span>Từ chối</span>
                            </button>
                          </>
                        )}
                        {isOwnPendingInv && linkedInv && (
                          <button
                            type="button"
                            className={styles.embeddedBtnDisabled}
                            style={{ cursor: 'pointer', opacity: 1 }}
                            onClick={() => cancelCollabInvite(linkedInv.id)}
                            data-testid={`messenger-inv-cancel-${linkedInv.id}`}
                          >
                            <X size={13} aria-hidden="true" />
                            <span>Hủy lời mời</span>
                          </button>
                        )}
                        {linkedDuel && (
                          <button
                            type="button"
                            className={styles.embeddedBtnPrimary}
                            onClick={() => {
                              const isDone = linkedDuel.status === 'COMPLETED'
                              const outcome = linkedDuel.outcome
                              replayFoxEvent({
                                eventId: `replay-duel-card-${linkedDuel.id}-${Date.now()}`,
                                kind: isDone ? 'DUEL_RESULT' : 'DUEL_STARTED',
                                foxEventName: isDone
                                  ? outcome === 'WIN'
                                    ? 'CHALLENGE_WON'
                                    : outcome === 'DRAW'
                                      ? 'CHALLENGE_DRAW'
                                      : 'CHALLENGE_LOST'
                                  : linkedDuel.status === 'INVITED'
                                    ? 'CHALLENGE_ACCEPTED'
                                    : 'CHALLENGE_STARTED',
                                clipId: isDone
                                  ? outcome === 'WIN'
                                    ? 'challenge_win'
                                    : outcome === 'DRAW'
                                      ? 'challenge_draw'
                                      : 'challenge_lose'
                                  : linkedDuel.status === 'INVITED'
                                    ? 'challenge_accept'
                                    : 'challenge_start',
                                dialogueVi: `${linkedDuel.participants[0].displayName}: kỷ lục ${linkedDuel.participants[0].longestConsecutiveDays} ngày vs ${linkedDuel.participants[1].displayName}: kỷ lục ${linkedDuel.participants[1].longestConsecutiveDays} ngày (${linkedDuel.durationDays} ngày · ${linkedDuel.status}).`,
                                contextTitle: `Habit Duel: ${linkedDuel.habitTitle}`,
                                durationMs: 1800,
                              })
                            }}
                            data-testid={`messenger-duel-preview-${linkedDuel.id}`}
                          >
                            <span>{linkedDuel.status === 'COMPLETED' ? 'Xem tổng kết' : 'Xem chi tiết'}</span>
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </button>
                        )}
                        {card.cardKind === 'SHARED_COMPLETED_ACTIVITY' && (
                          <button
                            type="button"
                            className={styles.embeddedBtnPrimary}
                            onClick={() => {
                              const isGroupConv = conversation.type === 'GROUP'
                              replayFoxEvent({
                                eventId: `replay-shared-card-${card.id}-${Date.now()}`,
                                kind: 'STREAK_MAINTAINED',
                                foxEventName: isGroupConv ? 'GROUP_STREAK_ACTIVE' : 'STREAK_UPDATED',
                                clipId: isGroupConv ? 'group_streak_active' : 'streak_active',
                                dialogueVi: card.subtitle,
                                contextTitle: card.title,
                                durationMs: 1800,
                              })
                            }}
                            data-testid={`messenger-shared-streak-preview-${card.id}`}
                          >
                            <Flame size={13} aria-hidden="true" />
                            <span>Xem chuỗi</span>
                          </button>
                        )}
                        {card.targetRoute && !linkedDuel && (
                          <button
                            type="button"
                            className={styles.embeddedBtnPrimary}
                            onClick={() => onNavigateQuest(card.targetRoute!)}
                          >
                            <span>Mở chi tiết</span>
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })()}
                  </>
                )}

                {/* Timestamp & Honest Local Simulation Label (no fabricated read receipts) */}
                {!isGroupedWithNext && (
                  <div className={styles.msgFooter}>
                    <span className={styles.msgTime}>{msg.timeLabel}</span>
                    {!conversation.isPreviewFixture && msg.isSelf && conversation.members.some((member) =>
                      member.id !== msg.senderId && member.lastReadMessageId === msg.id) && <span>Đã xem</span>}
                    {msg.isLocalPreviewSimulation && (
                      <span
                        className={styles.localSimBadge}
                        data-testid="messenger-local-sim-badge"
                      >
                        Mô phỏng cục bộ (chưa gửi máy chủ)
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      })}
      <div ref={bottomRef} />
    </div>
  )
})
