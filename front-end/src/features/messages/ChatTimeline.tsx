import { memo, useEffect, useRef } from 'react'
import { ArrowUpRight, Check, Flame, Sparkles, Trophy, X } from 'lucide-react'
import { MessengerStreakCard } from '@/features/collaboration/MessengerStreakCard'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import type { ChatImageItem, ChatMessage, Conversation } from './messengerTypes'
import styles from './MessagesPage.module.css'

export interface ChatTimelineProps {
  conversation: Conversation
  messages: ChatMessage[]
  onOpenImage: (images: ChatImageItem[], index: number, author: string, timeLabel: string) => void
  onNavigateQuest: (route: string) => void
}

export const ChatTimeline = memo(function ChatTimeline({
  conversation,
  messages,
  onOpenImage,
  onNavigateQuest
}: ChatTimelineProps) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const collabInvitations = useSocialCollaborationStore((s) => s.invitations)
  const habitDuels = useSocialCollaborationStore((s) => s.habitDuels)
  const acceptCollabInvite = useSocialCollaborationStore((s) => s.acceptInvitation)
  const declineCollabInvite = useSocialCollaborationStore((s) => s.declineInvitation)
  const cancelCollabInvite = useSocialCollaborationStore((s) => s.cancelInvitation)
  const replayFoxEvent = useFoxEventOverlayStore((s) => s.replayEvent)

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'auto', block: 'end' })
  }, [conversation.id, messages.length])

  if (messages.length === 0) {
    return (
      <div
        className={styles.timelineEmpty}
        role="log"
        aria-live="polite"
        data-testid="messenger-empty-timeline"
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
      className={styles.timeline}
      role="log"
      aria-live="polite"
      aria-label={`Lịch sử tin nhắn với ${conversation.title}`}
      data-testid="messenger-timeline"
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

        return (
          <div
            key={msg.id}
            className={`${styles.messageBlock} ${isGroupedWithPrev ? styles.messageGrouped : ''}`.trim()}
            data-testid="messenger-message-row"
            data-grouped={isGroupedWithPrev ? 'true' : 'false'}
            data-self={msg.isSelf ? 'true' : 'false'}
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

              <div className={`${styles.bubbleStack} ${msg.isSelf ? styles.bubbleStackSelf : ''}`.trim()}>
                {showSenderHeader && (
                  <span className={styles.senderName}>{msg.senderName}</span>
                )}

                {/* Text / Mixed Text Bubble */}
                {msg.text && (
                  <div
                    className={`${styles.bubble} ${msg.isSelf ? styles.bubbleSelf : styles.bubbleIncoming} ${isGroupedWithPrev ? styles.bubbleContTop : ''} ${isGroupedWithNext ? styles.bubbleContBottom : ''}`.trim()}
                  >
                    <p className={styles.bubbleText}>{msg.text}</p>
                  </div>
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
