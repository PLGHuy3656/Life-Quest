import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Maximize2, Minus, Trophy, Users, X } from 'lucide-react'
import {
  SocialMediaLightbox,
  type LightboxMediaItem
} from '@/features/dashboard/media/SocialMediaLightbox'
import { mediaApi } from '@/services/api/mediaApi'
import { messagesApi, type ChatMessageDto } from '@/services/api/messagesApi'
import { socialApi } from '@/services/api/socialApi'
import { socketClient } from '@/services/socketClient'
import { useAuthStore } from '@/stores/authStore'
import { useMessengerStore, type DockSide } from '@/stores/messengerStore'
import { ChallengePickerModal, type ChallengeSelection } from '../ChallengePickerModal'
import { ChatTimeline } from '../ChatTimeline'
import { MessageComposer } from '../MessageComposer'
import { formatTimeLabel, getInitials, mapDtoToChatMessage } from '../messengerMappers'
import type { ChatImageItem, ChatMessage } from '../messengerTypes'
import styles from './FloatingChat.module.css'

export interface FloatingChatWindowProps {
  conversationId: string
  dockSide: DockSide
  isFoxVisible: boolean
  isMobile: boolean
  onMinimize: () => void
  onClose: (convId: string) => void
}

const EMPTY_MESSAGES: never[] = []
const EMPTY_ATTACHMENTS: never[] = []

export function FloatingChatWindow({
  conversationId,
  dockSide,
  isFoxVisible,
  isMobile,
  onMinimize,
  onClose
}: FloatingChatWindowProps) {
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const currentUser = useAuthStore((s) => s.user)
  const currentUserId = currentUser?.id ?? ''
  const [liveFiles, setLiveFiles] = useState<File[]>([])
  const [acceptedInviteIds, setAcceptedInviteIds] = useState<Set<string>>(() => new Set())
  const [declinedInviteIds, setDeclinedInviteIds] = useState<Set<string>>(() => new Set())
  const [challengeModalOpen, setChallengeModalOpen] = useState(false)

  // Targeted selectors prevent unrelated store updates from rerendering the window or bubbles
  const conversation = useMessengerStore((s) =>
    s.conversations.find((c) => c.id === conversationId) ?? null
  )
  const messages = useMessengerStore((s) => s.messagesByConv[conversationId] ?? EMPTY_MESSAGES)
  const draft = useMessengerStore((s) => s.draftsByConv[conversationId] ?? '')
  const attachments = useMessengerStore(
    (s) => s.attachmentsByConv[conversationId] ?? EMPTY_ATTACHMENTS
  )
  const setDraft = useMessengerStore((s) => s.setDraft)
  const addAttachments = useMessengerStore((s) => s.addAttachments)
  const removeAttachment = useMessengerStore((s) => s.removeAttachment)
  const sendLocalPreviewMessage = useMessengerStore((s) => s.sendLocalPreviewMessage)
  const selectMessengerConversation = useMessengerStore((s) => s.selectMessengerConversation)
  const setLiveMessages = useMessengerStore((s) => s.setLiveMessages)
  const appendLiveMessage = useMessengerStore((s) => s.appendLiveMessage)

  useEffect(() => {
    if (!isAuthenticated || !conversationId) return
    let active = true
    void socketClient.joinConversation(conversationId)
    void messagesApi
      .getMessages(conversationId, { limit: 30 })
      .then((rows) => {
        if (!active) return
        const ordered = [...rows].reverse().map((r) => mapDtoToChatMessage(r, currentUserId))
        setLiveMessages(conversationId, ordered)
        useMessengerStore.getState().markConversationReadLocal(conversationId)
        void messagesApi.markAsRead(conversationId).catch(() => undefined)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [isAuthenticated, conversationId, currentUserId, setLiveMessages])

  const handleSendFloatingMessage = useCallback(async () => {
    if (!isAuthenticated) {
      sendLocalPreviewMessage(conversationId)
      return
    }
    const text = draft.trim()
    if (!text && liveFiles.length === 0) return

    const clientTempId = `temp-float-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const mediaIds: string[] = []
    const uploadedImages: ChatImageItem[] = []

    for (const file of liveFiles) {
      const uploaded = await mediaApi.uploadImage(file, 'chat')
      mediaIds.push(uploaded.mediaId)
      uploadedImages.push({ id: uploaded.mediaId, src: uploaded.url, alt: text || file.name })
    }

    setDraft(conversationId, '')
    for (const att of attachments) {
      removeAttachment(conversationId, att.id)
    }
    setLiveFiles([])

    const optimistic: ChatMessage = {
      id: clientTempId,
      clientTempId,
      conversationId,
      senderId: currentUserId,
      senderName: currentUser?.username || 'Bạn',
      senderInitials: getInitials(currentUser?.username || 'B'),
      senderTone: 'teal',
      isSelf: true,
      timeLabel: formatTimeLabel(new Date().toISOString()),
      dateGroupLabel: 'Hôm nay',
      kind: uploadedImages.length > 0 && text ? 'MIXED' : uploadedImages.length > 0 ? 'IMAGE' : 'TEXT',
      text: text || undefined,
      images: uploadedImages.length > 0 ? uploadedImages : undefined
    }
    appendLiveMessage(optimistic)

    const msgType = uploadedImages.length > 0 && !text ? 'IMAGE' : 'TEXT'
    const ack = await socketClient.sendMessage<ChatMessageDto>({
      conversationId,
      type: msgType,
      content: text || null,
      clientTempId,
      mediaIds
    })
    if (!ack.ok) {
      const saved = await messagesApi.sendMessage(conversationId, {
        type: msgType,
        content: text || null,
        clientTempId,
        mediaIds
      })
      appendLiveMessage(mapDtoToChatMessage(saved, currentUserId))
    }
  }, [
    isAuthenticated,
    conversationId,
    draft,
    liveFiles,
    attachments,
    currentUserId,
    currentUser?.username,
    sendLocalPreviewMessage,
    setDraft,
    removeAttachment,
    appendLiveMessage
  ])

  const [lightboxState, setLightboxState] = useState<{
    items: LightboxMediaItem[]
    activeIndex: number
  } | null>(null)

  // Escape minimizes floating chat window cleanly (unless lightbox is open)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !lightboxState) {
        e.preventDefault()
        onMinimize()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxState, onMinimize])

  const handleOpenImage = useCallback(
    (images: ChatImageItem[], index: number, author: string, timeLabel: string) => {
      const items: LightboxMediaItem[] = images.map((img) => ({
        id: img.id,
        src: img.src,
        alt: img.alt,
        source: img.isLocalObjectUrl ? 'UPLOAD_PREVIEW' : 'MOCK_ILLUSTRATION',
        author,
        capturedAt: timeLabel,
        isDemo: true
      }))
      setLightboxState({ items, activeIndex: index })
    },
    []
  )

  const handleOpenFullMessenger = () => {
    selectMessengerConversation(conversationId)
    navigate(`/messages?conv=${encodeURIComponent(conversationId)}`)
  }

  if (!conversation) return null

  // Collision-aware placement:
  // - When docked left: opens at left: 84px (clears dock + never touches right-side Fox rail).
  // - When docked right on a Fox-visible desktop route: offsets left of FoxCompanionRail (332px)
  //   so it never covers Fox's face, speech bubble, or Fox controls.
  const desktopStyle: CSSProperties = isMobile
    ? {}
    : dockSide === 'left'
      ? { left: 74, bottom: 18 }
      : { right: isFoxVisible ? 332 : 74, bottom: 18 }

  return (
    <>
      {isMobile && (
        <div
          className={styles.mobileBackdrop}
          onClick={onMinimize}
          aria-hidden="true"
          data-testid="floating-chat-mobile-backdrop"
        />
      )}

      <section
        className={`${styles.chatWindow} ${isMobile ? styles.chatWindowMobile : ''}`.trim()}
        style={desktopStyle}
        role="dialog"
        aria-label={`Cửa sổ trò chuyện nổi với ${conversation.title}`}
        aria-modal={isMobile ? 'true' : 'false'}
        data-testid="floating-chat-window"
        data-conversation-id={conversation.id}
        data-dock-side={dockSide}
        data-fox-safe="true"
      >
        <header className={styles.windowHeader} data-testid="floating-chat-window-header">
          <div className={styles.windowHeaderLeft}>
            <span
              className={`${styles.windowAvatar} ${styles[`tone_${conversation.avatarTone}`]}`}
              aria-hidden="true"
            >
              {conversation.type === 'GROUP' && conversation.groupBadges
                ? conversation.groupBadges[0]
                : conversation.avatarInitials}
            </span>

            <div className={styles.windowMeta}>
              <h2 className={styles.windowTitle}>{conversation.title}</h2>
              <span className={styles.windowSub}>
                {conversation.type === 'GROUP' ? (
                  <>
                    <Users size={11} aria-hidden="true" />
                    <span>{conversation.members.length} thành viên</span>
                  </>
                ) : (
                  <span>{conversation.subtitle}</span>
                )}
                {!isAuthenticated && <span className={styles.previewPill}>PREVIEW</span>}
              </span>
            </div>
          </div>

          <div className={styles.windowActions}>
            {isAuthenticated && (
              <button
                type="button"
                className={styles.windowIconBtn}
                onClick={() => setChallengeModalOpen(true)}
                aria-label="Chọn hoặc tạo Thử thách Duo"
                title="Thử thách"
              >
                <Trophy size={15} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className={styles.windowIconBtn}
              onClick={handleOpenFullMessenger}
              aria-label="Mở trong Tin nhắn đầy đủ"
              title="Mở toàn màn hình"
              data-testid="floating-chat-open-full-btn"
            >
              <Maximize2 size={15} aria-hidden="true" />
            </button>

            <button
              type="button"
              className={styles.windowIconBtn}
              onClick={onMinimize}
              aria-label={`Thu nhỏ trò chuyện ${conversation.title}`}
              title="Thu nhỏ thành bong bóng (Esc)"
              data-testid="floating-chat-minimize-btn"
            >
              <Minus size={16} aria-hidden="true" />
            </button>

            <button
              type="button"
              className={styles.windowIconBtn}
              onClick={() => onClose(conversation.id)}
              aria-label={`Đóng bong bóng ${conversation.title}`}
              title="Đóng bong bóng này"
              data-testid="floating-chat-close-btn"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className={styles.windowBody}>
          <ChatTimeline
            conversation={conversation}
            messages={messages}
            isLive={isAuthenticated}
            acceptedInviteIds={acceptedInviteIds}
            declinedInviteIds={declinedInviteIds}
            onOpenImage={handleOpenImage}
            onNavigateQuest={(route) => {
              onMinimize()
              navigate(route)
            }}
            onJoinInvite={async (msg) => {
              if (msg.isSelf) return
              const meta = msg.metadata ?? {}
              if (typeof meta.duoId === 'string') {
                let memberId = typeof meta.memberId === 'string' ? meta.memberId : ''
                if (!memberId) {
                  const duos = await socialApi.getDuos()
                  const target = duos.find((d) => d.id === meta.duoId)
                  memberId = target?.members?.find((m) => m.userId === currentUserId)?.id ?? ''
                }
                if (memberId) {
                  await socialApi.acceptDuo(meta.duoId, memberId)
                  setAcceptedInviteIds((prev) => new Set(prev).add(meta.duoId as string))
                }
              } else if (typeof meta.challengeId === 'string') {
                try {
                  await socialApi.acceptChallenge(meta.challengeId)
                } catch {
                  await socialApi.joinChallenge(meta.challengeId)
                }
                setAcceptedInviteIds((prev) => new Set(prev).add(meta.challengeId as string))
              }
            }}
            onDeclineInvite={async (msg) => {
              if (msg.isSelf) return
              const meta = msg.metadata ?? {}
              if (typeof meta.duoId === 'string') {
                let memberId = typeof meta.memberId === 'string' ? meta.memberId : ''
                if (!memberId) {
                  const duos = await socialApi.getDuos()
                  const target = duos.find((d) => d.id === meta.duoId)
                  memberId = target?.members?.find((m) => m.userId === currentUserId)?.id ?? ''
                }
                if (memberId) {
                  await socialApi.declineDuo(meta.duoId, memberId)
                  setDeclinedInviteIds((prev) => new Set(prev).add(meta.duoId as string))
                }
              } else if (typeof meta.challengeId === 'string') {
                await socialApi.declineChallenge(meta.challengeId)
                setDeclinedInviteIds((prev) => new Set(prev).add(meta.challengeId as string))
              }
            }}
          />

          <MessageComposer
            conversationTitle={conversation.title}
            draft={draft}
            attachments={attachments}
            isLive={isAuthenticated}
            onDraftChange={(next) => setDraft(conversation.id, next)}
            onAddFiles={(files) => {
              if (isAuthenticated) {
                setLiveFiles((prev) => [...prev, ...Array.from(files)])
              }
              addAttachments(conversation.id, files)
            }}
            onRemoveAttachment={(attId) => removeAttachment(conversation.id, attId)}
            onSend={() => void handleSendFloatingMessage()}
          />
        </div>
      </section>

      {lightboxState && (
        <SocialMediaLightbox
          items={lightboxState.items}
          activeIndex={lightboxState.activeIndex}
          onSelectIndex={(idx) =>
            setLightboxState((prev) => (prev ? { ...prev, activeIndex: idx } : null))
          }
          onClose={() => setLightboxState(null)}
          onNavigate={(route) => {
            setLightboxState(null)
            onMinimize()
            navigate(route)
          }}
        />
      )}

      <ChallengePickerModal
        open={challengeModalOpen}
        partnerId={
          conversation.type === 'DIRECT'
            ? conversation.members.find((m) => m.id !== currentUserId)?.id ?? null
            : null
        }
        partnerName={conversation.title}
        isGroup={conversation.type === 'GROUP'}
        onClose={() => setChallengeModalOpen(false)}
        onConfirm={async (selection: ChallengeSelection) => {
          if (!isAuthenticated) return
          const clientTempId = `temp-float-card-${Date.now()}`
          if (conversation.type === 'DIRECT') {
            const partner = conversation.members.find((m) => m.id !== currentUserId)
            if (!partner) throw new Error('Không tìm thấy người nhận để tạo thử thách Duo.')
            const targetDuo =
              selection.existingDuo ??
              (await socialApi.createDuo(partner.id, selection.title, selection.durationDays))
            const invitedMember = targetDuo.members?.find((m) => m.userId === partner.id)
            const payload = {
              conversationId,
              type: 'QUEST_INVITE' as const,
              content: `Mời bạn cùng tham gia "${selection.title}" (${selection.durationDays} ngày)!`,
              clientTempId,
              metadata: {
                duoId: targetDuo.id,
                memberId: invitedMember?.id ?? null,
                inviterId: currentUserId,
                partnerId: partner.id,
                title: selection.title,
                durationDays: selection.durationDays,
                ...(targetDuo.status === 'ACTIVE' ? { inviteStatus: 'ACCEPTED' } : {}),
                inviterName: currentUser?.username || 'Bạn',
                participantCount: 2,
                deadlineLabel: `${selection.durationDays} ngày`,
                targetRoute: `/work/quests/duo/${targetDuo.id}`
              }
            }
            const ack = await socketClient.sendMessage(payload)
            if (!ack.ok) await messagesApi.sendMessage(conversationId, payload)
            return
          }
          const createdChallenge = await socialApi.createChallenge({
            name: selection.title,
            description: `Thử thách giữ chuỗi ${selection.durationDays} ngày cùng nhóm`,
            conditionType: 'DAILY_PROOF',
            conditionConfig: { targetDays: selection.durationDays },
            startAt: new Date().toISOString(),
            endAt: new Date(Date.now() + selection.durationDays * 24 * 60 * 60 * 1000).toISOString()
          })
          const otherMembers = conversation.members.filter((m) => m.id !== currentUserId)
          await Promise.allSettled(
            otherMembers.map((m) => socialApi.inviteToChallenge(createdChallenge.id, m.id))
          )
          const payload = {
            conversationId,
            type: 'CHALLENGE' as const,
            content: `Mời nhóm tham gia "${selection.title}" (${selection.durationDays} ngày)!`,
            clientTempId,
            metadata: {
              challengeId: createdChallenge.id,
              mode: 'GROUP',
              title: selection.title,
              goalLabel: 'Hoàn thành 1 Quest/ngày',
              durationLabel: `${selection.durationDays} ngày`,
              progressLabel: 'Đang mở tham gia'
            }
          }
          const ack = await socketClient.sendMessage(payload)
          if (!ack.ok) await messagesApi.sendMessage(conversationId, payload)
        }}
      />
    </>
  )
}
