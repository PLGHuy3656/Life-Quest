import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Compass,
  Info,
  Lock,
  MessageCircle,
  PanelRight,
  PictureInPicture2,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Users
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import {
  SocialMediaLightbox,
  type LightboxMediaItem
} from '@/features/dashboard/media/SocialMediaLightbox'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useAuthStore } from '@/stores/authStore'
import { friendsApi, type AcceptedFriendRecord } from '@/services/api/friendsApi'
import { messagesApi, type GroupInvitationDto } from '@/services/api/messagesApi'
import { hasOlderMessages, loadHistory, messengerLive, refreshConversations, sendText } from './liveMessenger'
import { sendTyping } from './messengerSocket'
import { ChatTimeline } from './ChatTimeline'
import { ConversationDetailsPanel } from './ConversationDetailsPanel'
import { ConversationSidebar } from './ConversationSidebar'
import { ChatBubbleSettings } from './floating/ChatBubbleSettings'
import floatingStyles from './floating/FloatingChat.module.css'
import { MessageComposer } from './MessageComposer'
import type {
  ChatImageItem,
  ConversationFilter,
  MessengerViewState
} from './messengerTypes'
import styles from './MessagesPage.module.css'

const EMPTY_MESSAGES: never[] = []
const EMPTY_ATTACHMENTS: never[] = []

export function MessagesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const userId = useAuthStore((state) => state.user?.id)
  const sessionGeneration = useAuthStore((state) => state.sessionGeneration)
  const [liveFriends, setLiveFriends] = useState<AcceptedFriendRecord[]>([])
  const [friendPicker, setFriendPicker] = useState(false)
  const [liveBusy, setLiveBusy] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [invitees, setInvitees] = useState<string[]>([])
  const [invitations, setInvitations] = useState<GroupInvitationDto[]>([])
  const [outgoingInvitations, setOutgoingInvitations] = useState<GroupInvitationDto[]>([])
  const [typingUser, setTypingUser] = useState('')
  const typingSentAt = useRef(0)

  const queryState = searchParams.get('state')
  const queryConvId = searchParams.get('conv')
  const queryPeerSlug = searchParams.get('peer')
  const viewState: MessengerViewState =
    queryState === 'empty'
      ? 'EMPTY'
      : queryState === 'pending'
        ? 'PENDING_API'
        : queryState === 'unauthorized'
          ? 'UNAUTHORIZED'
          : 'READY'

  // Shared messaging state (single source of truth with FloatingChatHost)
  const conversations = useMessengerStore((s) => s.conversations)
  const messagesByConv = useMessengerStore((s) => s.messagesByConv)
  const draftsByConv = useMessengerStore((s) => s.draftsByConv)
  const attachmentsByConv = useMessengerStore((s) => s.attachmentsByConv)
  const selectedId = useMessengerStore((s) => s.selectedMessengerId)
  const selectMessengerConversation = useMessengerStore((s) => s.selectMessengerConversation)
  const toggleMuteConversation = useMessengerStore((s) => s.toggleMuteConversation)
  const setDraft = useMessengerStore((s) => s.setDraft)
  const addAttachments = useMessengerStore((s) => s.addAttachments)
  const removeAttachment = useMessengerStore((s) => s.removeAttachment)
  const sendLocalPreviewMessage = useMessengerStore((s) => s.sendLocalPreviewMessage)
  const openFloatingConversation = useMessengerStore((s) => s.openFloatingConversation)

  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState<ConversationFilter>('ALL')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [bubbleMenuOpen, setBubbleMenuOpen] = useState(false)
  const [mobilePane, setMobilePane] = useState<'list' | 'chat' | 'details'>('list')
  const [pendingToast, setPendingToast] = useState<string | null>(null)
  const [lightboxState, setLightboxState] = useState<{
    items: LightboxMediaItem[]
    activeIndex: number
  } | null>(null)

  const bubbleMenuWrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!messengerLive || !userId) return
    const onInvitations = () => { messagesApi.getInvitations().then(setInvitations).catch(() => undefined) }
    window.addEventListener('messenger:invitations', onInvitations)
    return () => window.removeEventListener('messenger:invitations', onInvitations)
  }, [userId])

  useEffect(() => {
    if (!messengerLive || !selectedId) return
    let timeout: ReturnType<typeof setTimeout> | undefined
    const onTyping = (event: Event) => {
      const data = (event as CustomEvent<{ conversationId: string; userId: string; typing: boolean }>).detail
      if (data.conversationId !== selectedId || data.userId === userId) return
      setTypingUser(data.typing ? data.userId : '')
      if (timeout) clearTimeout(timeout)
      timeout = setTimeout(() => setTypingUser(''), 3000)
    }
    window.addEventListener('messenger:typing', onTyping)
    return () => { window.removeEventListener('messenger:typing', onTyping); if (timeout) clearTimeout(timeout); setTypingUser('') }
  }, [selectedId, userId])

  useEffect(() => {
    if (!messengerLive) return
    useMessengerStore.setState({ conversations: [], messagesByConv: {}, selectedMessengerId: null, openBubbleIds: [], activeFloatingConvId: null })
    if (!userId) return
    refreshConversations().catch(() => setPendingToast('Không thể tải hội thoại. Hãy thử lại.'))
    messagesApi.getInvitations().then(setInvitations).catch(() => setPendingToast('Không thể tải lời mời nhóm.'))
  }, [userId, sessionGeneration])

  useEffect(() => {
    if (!messengerLive || !selectedId || !userId || !useMessengerStore.getState().conversations.some((item) => item.id === selectedId)) return
    loadHistory(selectedId).catch(() => setPendingToast('Không thể tải lịch sử hoặc cập nhật trạng thái đã đọc.'))
  }, [selectedId, userId])

  useEffect(() => {
    const friendId = searchParams.get('friend')
    if (!messengerLive || !friendId || !userId) return
    let current = true
    messagesApi.createDirectConversation(friendId).then(async (conversation) => {
      await refreshConversations()
      if (!current) return
      selectMessengerConversation(conversation.id)
      setMobilePane('chat')
      setSearchParams({ conv: conversation.id }, { replace: true })
    }).catch(() => { if (current) setPendingToast('Không thể mở hội thoại với người bạn này.') })
    return () => { current = false }
  }, [searchParams, selectMessengerConversation, setSearchParams, userId])

  // Support deep-link /messages?conv=<id> or /messages?peer=<slug> from FloatingChatWindow & Friends Hub
  useEffect(() => {
    if (messengerLive) return
    const resolvedConvId =
      queryConvId ??
      (queryPeerSlug
        ? useFriendsStore.getState().people.find((p) => p.slug === queryPeerSlug)?.conversationId
        : undefined)
    if (!resolvedConvId) return
    const exists = useMessengerStore.getState().conversations.some((c) => c.id === resolvedConvId)
    if (exists) {
      selectMessengerConversation(resolvedConvId)
      setMobilePane('chat')
    }
  }, [queryConvId, queryPeerSlug, selectMessengerConversation])

  // Dismiss details drawer on Escape for narrow viewports
  useEffect(() => {
    if (!detailsOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && window.innerWidth < 1280) {
        setDetailsOpen(false)
        setMobilePane('chat')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [detailsOpen])

  // Close floating-bubble settings popover on Escape or outside click
  useEffect(() => {
    if (!bubbleMenuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBubbleMenuOpen(false)
    }
    const onPointerDown = (e: MouseEvent) => {
      if (bubbleMenuWrapRef.current && !bubbleMenuWrapRef.current.contains(e.target as Node)) {
        setBubbleMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [bubbleMenuOpen])

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return conversations.filter((conv) => {
      if (filter !== 'ALL' && conv.type !== filter) return false
      if (!q) return true
      return (
        conv.title.toLowerCase().includes(q) ||
        conv.lastMessagePreview.toLowerCase().includes(q) ||
        conv.members.some((m) => m.name.toLowerCase().includes(q))
      )
    })
  }, [conversations, filter, searchQuery])

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId]
  )

  useEffect(() => {
    if (!messengerLive || !detailsOpen || activeConversation?.type !== 'GROUP') return
    messagesApi.getGroupInvitations(activeConversation.id).then(setOutgoingInvitations)
      .catch(() => setPendingToast('Không thể tải lời mời của nhóm.'))
    friendsApi.listFriends().then(setLiveFriends).catch(() => setPendingToast('Không thể tải danh sách bạn bè.'))
  }, [detailsOpen, activeConversation?.id, activeConversation?.type])

  const activeMessages = useMemo(
    () => (activeConversation ? (messagesByConv[activeConversation.id] ?? EMPTY_MESSAGES) : EMPTY_MESSAGES),
    [activeConversation, messagesByConv]
  )

  const activeSharedImages = useMemo<ChatImageItem[]>(() => {
    const list: ChatImageItem[] = []
    for (const msg of activeMessages) {
      if (msg.images) list.push(...msg.images)
    }
    return list
  }, [activeMessages])

  const activeDraft = activeConversation ? (draftsByConv[activeConversation.id] ?? '') : ''
  const activeAttachments = activeConversation
    ? (attachmentsByConv[activeConversation.id] ?? EMPTY_ATTACHMENTS)
    : EMPTY_ATTACHMENTS

  const handleSelectConversation = useCallback(
    (id: string) => {
      selectMessengerConversation(id)
      setMobilePane('chat')
    },
    [selectMessengerConversation]
  )

  const handleDraftChange = useCallback(
    (next: string) => {
      if (!selectedId) return
      setDraft(selectedId, next)
      if (messengerLive && Date.now() - typingSentAt.current > 1000) {
        typingSentAt.current = Date.now()
        sendTyping(selectedId, Boolean(next.trim()))
      }
    },
    [selectedId, setDraft]
  )

  const handleAddFiles = useCallback(
    (files: FileList) => {
      if (!selectedId) return
      addAttachments(selectedId, files)
    },
    [selectedId, addAttachments]
  )

  const handleRemoveAttachment = useCallback(
    (attId: string) => {
      if (!selectedId) return
      removeAttachment(selectedId, attId)
    },
    [selectedId, removeAttachment]
  )

  const handleSendLocalPreview = useCallback(() => {
    if (!activeConversation) return
    if (messengerLive) {
      setLiveBusy(true)
      sendText(activeConversation.id).catch(() => setPendingToast('Không gửi được tin nhắn. Nội dung vẫn được giữ để thử lại.'))
        .finally(() => setLiveBusy(false))
      return
    }
    sendLocalPreviewMessage(activeConversation.id)
  }, [activeConversation, sendLocalPreviewMessage])

  const handleOpenImage = useCallback(
    (images: ChatImageItem[], index: number, author?: string, timeLabel?: string) => {
      const items: LightboxMediaItem[] = images.map((img) => ({
        id: img.id,
        src: img.src,
        alt: img.alt,
        source: img.isLocalObjectUrl ? 'UPLOAD_PREVIEW' : 'MOCK_ILLUSTRATION',
        author,
        capturedAt: timeLabel,
        isDemo: !messengerLive
      }))
      setLightboxState({ items, activeIndex: index })
    },
    []
  )

  const handleNewConversationHint = useCallback(() => {
    if (messengerLive) {
      setFriendPicker(true)
      friendsApi.listFriends().then(setLiveFriends).catch(() => setPendingToast('Không thể tải danh sách bạn bè.'))
      return
    }
    setPendingToast(
      'Tạo nhóm mới & mời bạn bè thuộc FE-06B và đang chờ Backend Messaging API.'
    )
  }, [])

  const handlePopOutBubble = useCallback(() => {
    if (!activeConversation) return
    openFloatingConversation(activeConversation.id, { expand: false, forceEnable: true })
    setPendingToast(
      `Đã ghim "${activeConversation.title}" vào Bong bóng chat nổi (hiển thị xuyên suốt các trang).`
    )
  }, [activeConversation, openFloatingConversation])

  const handleClearStateParam = () => {
    setSearchParams({})
  }

  // Dedicated honest states (Empty / Pending API / Unauthorized)
  if (viewState !== 'READY') {
    return (
      <section
        className={styles.stateShell}
        aria-label="Trạng thái hộp thư Tin nhắn"
        data-testid={`messenger-state-${viewState.toLowerCase()}`}
      >
        <div className={styles.stateCard}>
          <div className={styles.stateIconWrap} aria-hidden="true">
            {viewState === 'UNAUTHORIZED' ? (
              <ShieldAlert size={28} color="#c84b1e" />
            ) : viewState === 'PENDING_API' ? (
              <AlertTriangle size={28} color="#c78a00" />
            ) : (
              <MessageCircle size={28} color="#16324a" />
            )}
          </div>
          <h1 className={styles.stateTitle}>
            {viewState === 'UNAUTHORIZED'
              ? 'Không có quyền truy cập cuộc trò chuyện'
              : viewState === 'PENDING_API'
                ? 'Messaging Backend API đang chờ tích hợp'
                : 'Chưa có cuộc trò chuyện nào'}
          </h1>
          <p className={styles.stateDesc}>
            {viewState === 'UNAUTHORIZED'
              ? 'Bạn không nằm trong danh sách thành viên được ủy quyền của hội thoại này hoặc phiên đăng nhập đã hết hạn.'
              : viewState === 'PENDING_API'
                ? 'Hạ tầng nhắn tin thời gian thực (REST + Socket.IO + Redis) và tải ảnh media đang chờ hoàn thiện ở Backend. Bạn vẫn có thể xem trước giao diện cục bộ.'
                : 'Kết nối bạn bè để trò chuyện riêng tư, chia sẻ khoảnh khắc và cùng nhau giữ chuỗi Quest.'}
          </p>
          <div className={styles.stateActions}>
            <Button variant="primary" size="sm" onClick={handleClearStateParam}>
              <RefreshCw size={14} aria-hidden="true" />
              <span>Quay lại chế độ Xem trước</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate('/work/quests')}>
              <span>Mở danh sách Quest</span>
            </Button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <div
      className={styles.messengerShell}
      data-testid="messenger-workspace"
      data-mobile-pane={mobilePane}
      data-details-open={detailsOpen ? 'true' : 'false'}
    >
      {/* LEFT: Conversation Sidebar */}
      <div className={`${styles.sidebarCol} ${mobilePane !== 'list' ? styles.mobileHidden : ''}`.trim()}>
        <ConversationSidebar
          live={messengerLive}
          conversations={filteredConversations}
          selectedId={selectedId}
          searchQuery={searchQuery}
          filter={filter}
          onSearchChange={setSearchQuery}
          onFilterChange={setFilter}
          onSelectConversation={handleSelectConversation}
          onNewConversationHint={handleNewConversationHint}
        />
      </div>

      {/* CENTER: Active Chat Workspace */}
      <section
        className={`${styles.chatCol} ${mobilePane !== 'chat' ? styles.mobileHidden : ''}`.trim()}
        aria-label="Khung trò chuyện"
        data-testid="messenger-chat-panel"
      >
        {messengerLive && friendPicker && (
          <div className={styles.pendingBanner} role="dialog" aria-label="Chọn bạn để trò chuyện">
            <strong>Chọn bạn để trò chuyện</strong>
            {liveFriends.map((friend) => <button key={friend.friendId} type="button" onClick={() => {
              setLiveBusy(true)
              messagesApi.createDirectConversation(friend.friendId).then(async (conversation) => {
                await refreshConversations()
                selectMessengerConversation(conversation.id)
                setMobilePane('chat')
                setFriendPicker(false)
              }).catch(() => setPendingToast('Không thể mở hội thoại với người bạn này.')).finally(() => setLiveBusy(false))
            }} disabled={liveBusy}>{friend.profile?.displayName || friend.username}</button>)}
            {!liveFriends.length && <span>Không có bạn bè để chọn.</span>}
            <label>Tên nhóm <input value={groupName} onChange={(event) => setGroupName(event.target.value)} /></label>
            {liveFriends.map((friend) => <label key={`group-${friend.friendId}`}>
              <input type="checkbox" checked={invitees.includes(friend.friendId)} onChange={(event) =>
                setInvitees((items) => event.target.checked ? [...items, friend.friendId] : items.filter((id) => id !== friend.friendId))} />
              {friend.profile?.displayName || friend.username}
            </label>)}
            <button type="button" disabled={liveBusy || !groupName.trim() || !invitees.length} onClick={() => {
              setLiveBusy(true)
              messagesApi.createGroupConversation({ name: groupName.trim(), memberIds: invitees }).then(async ({ conversation }) => {
                await refreshConversations(); selectMessengerConversation(conversation.id); setMobilePane('chat')
                setFriendPicker(false); setGroupName(''); setInvitees([])
              }).catch(() => setPendingToast('Không thể tạo nhóm hoặc gửi lời mời.')).finally(() => setLiveBusy(false))
            }}>Tạo nhóm và gửi lời mời</button>
            <button type="button" onClick={() => setFriendPicker(false)}>Đóng</button>
          </div>
        )}
        {messengerLive && invitations.map((invitation) => <div className={styles.pendingBanner} key={invitation.id}>
          <span>Lời mời vào {invitation.conversation?.name || 'nhóm'} từ {invitation.inviter?.username || 'thành viên'}</span>
          {[true, false].map((accept) => <button type="button" key={String(accept)} disabled={liveBusy} onClick={() => {
            setLiveBusy(true)
            messagesApi.respondToInvitation(invitation.id, accept).then(async () => {
              setInvitations(await messagesApi.getInvitations()); await refreshConversations()
            }).catch(() => setPendingToast('Không thể xử lý lời mời.')).finally(() => setLiveBusy(false))
          }}>{accept ? 'Chấp nhận' : 'Từ chối'}</button>)}
        </div>)}
        {pendingToast && (
          <div className={styles.pendingBanner} role="status" data-testid="messenger-pending-toast">
            <Lock size={13} aria-hidden="true" />
            <span>{pendingToast}</span>
            <button
              type="button"
              className={styles.pendingDismissBtn}
              onClick={() => setPendingToast(null)}
              aria-label="Đóng thông báo"
            >
              Đóng
            </button>
          </div>
        )}

        {activeConversation ? (
          <>
            {/* Conversation Header */}
            <header className={styles.chatHeader} data-testid="messenger-chat-header">
              <div className={styles.chatHeaderLeft}>
                <button
                  type="button"
                  className={styles.mobileBackBtn}
                  onClick={() => setMobilePane('list')}
                  aria-label="Quay lại danh sách hội thoại"
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                </button>

                {activeConversation.type === 'GROUP' && activeConversation.groupBadges ? (
                  <span className={styles.groupAvatar} aria-hidden="true">
                    <span
                      className={`${styles.groupAvatarPrimary} ${styles[`tone_${activeConversation.avatarTone}`]}`}
                    >
                      {activeConversation.groupBadges[0]}
                    </span>
                    <span className={styles.groupAvatarSecondary}>
                      {activeConversation.groupBadges[1]}
                    </span>
                  </span>
                ) : (
                  <span
                    className={`${styles.avatarCircle} ${styles[`tone_${activeConversation.avatarTone}`]}`}
                    aria-hidden="true"
                  >
                    {activeConversation.avatarInitials}
                  </span>
                )}

                <div className={styles.chatHeaderInfo}>
                  <h2 className={styles.chatTitle}>{activeConversation.title}</h2>
                  <span className={styles.chatSubtitle}>
                    {activeConversation.type === 'GROUP' ? (
                      <>
                        <Users size={11} aria-hidden="true" />
                        <span>{activeConversation.members.length} thành viên{messengerLive ? '' : ' • Xem trước cục bộ'}</span>
                      </>
                    ) : (
                      <span>{activeConversation.subtitle}</span>
                    )}
                  </span>
                </div>
              </div>

              <div className={styles.chatHeaderActions}>
                <button
                  type="button"
                  className={styles.headerPillBtn}
                  onClick={() => navigate('/work/quests')}
                  title="Mở danh sách Quest"
                >
                  <Compass size={14} aria-hidden="true" />
                  <span className={styles.headerPillLabel}>Quest</span>
                </button>

                <button
                  type="button"
                  className={styles.iconActionBtn}
                  onClick={handlePopOutBubble}
                  aria-label={`Mở bong bóng chat cho ${activeConversation.title}`}
                  title="Ghim vào Bong bóng chat nổi"
                  data-testid="messenger-popout-bubble-btn"
                >
                  <PictureInPicture2 size={16} aria-hidden="true" />
                </button>

                <div ref={bubbleMenuWrapRef} className={floatingStyles.messengerPopoverWrap}>
                  <button
                    type="button"
                    className={`${styles.iconActionBtn} ${bubbleMenuOpen ? styles.iconActionBtnActive : ''}`.trim()}
                    onClick={() => setBubbleMenuOpen((v) => !v)}
                    aria-label="Tùy chọn Bong bóng chat"
                    aria-expanded={bubbleMenuOpen}
                    title="Tùy chọn Bong bóng chat"
                    data-testid="messenger-bubble-settings-btn"
                  >
                    <SlidersHorizontal size={16} aria-hidden="true" />
                  </button>

                  {bubbleMenuOpen && (
                    <div
                      className={floatingStyles.messengerPopover}
                      role="dialog"
                      aria-label="Cài đặt Bong bóng chat"
                      data-testid="messenger-bubble-settings-popover"
                    >
                      <ChatBubbleSettings compact />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className={`${styles.iconActionBtn} ${detailsOpen ? styles.iconActionBtnActive : ''}`.trim()}
                  onClick={() => {
                    const next = !detailsOpen
                    setDetailsOpen(next)
                    if (next) setMobilePane('details')
                  }}
                  aria-label={detailsOpen ? 'Ẩn chi tiết cuộc trò chuyện' : 'Xem chi tiết cuộc trò chuyện'}
                  aria-expanded={detailsOpen}
                  title="Thông tin hội thoại"
                  data-testid="messenger-toggle-details-btn"
                >
                  <PanelRight size={17} aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Scrollable Message Timeline */}
            {messengerLive && hasOlderMessages(activeConversation.id) && <button type="button" disabled={liveBusy} onClick={() => {
              setLiveBusy(true)
              loadHistory(activeConversation.id, true).catch(() => setPendingToast('Không thể tải tin nhắn cũ.'))
                .finally(() => setLiveBusy(false))
            }}>Tải tin nhắn cũ hơn</button>}
            <ChatTimeline
              conversation={activeConversation}
              messages={activeMessages}
              onOpenImage={(imgs, idx, author, time) => handleOpenImage(imgs, idx, author, time)}
              onNavigateQuest={(route) => navigate(route)}
            />

            {/* Sticky Bottom Composer */}
            {messengerLive && typingUser && <span role="status">Đang soạn tin nhắn…</span>}
            {messengerLive && activeConversation.canSend === false && <p role="status">Lịch sử chỉ được xem vì hai bạn không còn là bạn bè.</p>}
            <MessageComposer
              live={messengerLive}
              disabled={liveBusy || (messengerLive && activeConversation.canSend === false)}
              conversationTitle={activeConversation.title}
              draft={activeDraft}
              attachments={activeAttachments}
              onDraftChange={handleDraftChange}
              onAddFiles={handleAddFiles}
              onRemoveAttachment={handleRemoveAttachment}
              onSend={handleSendLocalPreview}
            />
          </>
        ) : (
          <div className={styles.noSelectionState}>
            <Info size={24} aria-hidden="true" />
            <p>Chọn một cuộc trò chuyện ở danh sách bên trái để bắt đầu.</p>
          </div>
        )}
      </section>

      {/* RIGHT: Collapsible Conversation Details Panel */}
      {detailsOpen && activeConversation && (
        <div
          className={`${styles.detailsCol} ${mobilePane !== 'details' ? styles.mobileDetailsOverlay : ''}`.trim()}
        >
          {messengerLive && activeConversation.type === 'GROUP' ? <aside className={styles.detailsPanel} aria-label="Quản lý nhóm">
            <h2>Quản lý nhóm</h2>
            <button type="button" onClick={() => setDetailsOpen(false)}>Đóng</button>
            <label>Tên nhóm <input value={groupName} onChange={(event) => setGroupName(event.target.value)} /></label>
            {['OWNER', 'ADMIN'].includes(activeConversation.members.find((member) => member.id === userId)?.role || '') &&
              <button type="button" disabled={!groupName.trim()} onClick={() => {
                messagesApi.manageGroup(activeConversation.id, { type: 'rename', name: groupName.trim() })
                  .then(refreshConversations).then(() => setGroupName('')).catch(() => setPendingToast('Không thể đổi tên nhóm.'))
              }}>Đổi tên</button>}
            <h3>Thành viên</h3>
            {activeConversation.members.map((member) => <div key={member.id}>
              <span>{member.name} · {member.role}</span>
              {member.id !== userId && activeConversation.members.find((item) => item.id === userId)?.role === 'OWNER' && <>
                <button type="button" onClick={() => messagesApi.manageGroup(activeConversation.id,
                  { type: 'set-role', targetUserId: member.id, role: member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN' })
                  .then(refreshConversations).catch(() => setPendingToast('Không thể thay đổi vai trò.'))}>
                  {member.role === 'ADMIN' ? 'Hạ quyền' : 'Chọn làm quản trị viên'}</button>
                <button type="button" onClick={() => {
                  if (!window.confirm(`Chuyển quyền chủ nhóm cho ${member.name}?`)) return
                  messagesApi.manageGroup(activeConversation.id, { type: 'transfer', targetUserId: member.id })
                    .then(refreshConversations).catch(() => setPendingToast('Không thể chuyển quyền.'))
                }}>Chuyển quyền chủ nhóm</button>
              </>}
              {member.id !== userId && (activeConversation.members.find((item) => item.id === userId)?.role === 'OWNER' ||
                (activeConversation.members.find((item) => item.id === userId)?.role === 'ADMIN' && member.role === 'MEMBER')) &&
                <button type="button" onClick={() => {
                  if (!window.confirm(`Xóa ${member.name} khỏi nhóm?`)) return
                  messagesApi.manageGroup(activeConversation.id, { type: 'remove', targetUserId: member.id })
                    .then(refreshConversations).catch(() => setPendingToast('Không thể xóa thành viên.'))
                }}>Xóa khỏi nhóm</button>}
            </div>)}
            <h3>Mời bạn bè</h3>
            {liveFriends.filter((friend) => !activeConversation.members.some((member) => member.id === friend.friendId)).map((friend) =>
              <button type="button" key={friend.friendId} onClick={() => messagesApi.invite(activeConversation.id, friend.friendId)
                .then(() => messagesApi.getGroupInvitations(activeConversation.id)).then(setOutgoingInvitations)
                .catch(() => setPendingToast('Không thể gửi lời mời.'))}>Mời {friend.profile?.displayName || friend.username}</button>)}
            {outgoingInvitations.map((invitation) => <div key={invitation.id}>Đang chờ: {liveFriends.find((friend) => friend.friendId === invitation.recipientId)?.username || invitation.recipientId}
              <button type="button" onClick={() => messagesApi.cancelInvitation(invitation.id)
                .then(() => messagesApi.getGroupInvitations(activeConversation.id)).then(setOutgoingInvitations)
                .catch(() => setPendingToast('Không thể hủy lời mời.'))}>Hủy lời mời</button></div>)}
            {activeConversation.members.find((member) => member.id === userId)?.role === 'OWNER'
              ? <button type="button" onClick={() => {
                if (!window.confirm('Giải tán nhóm này?')) return
                messagesApi.manageGroup(activeConversation.id, { type: 'dissolve' }).then(refreshConversations)
                  .then(() => setDetailsOpen(false)).catch(() => setPendingToast('Không thể giải tán nhóm.'))
              }}>Giải tán nhóm</button>
              : <button type="button" onClick={() => {
                if (!window.confirm('Rời nhóm này?')) return
                messagesApi.leaveGroupConversation(activeConversation.id).then(refreshConversations)
                  .then(() => setDetailsOpen(false)).catch(() => setPendingToast('Không thể rời nhóm.'))
              }}>Rời nhóm</button>}
          </aside> : messengerLive ? <aside className={styles.detailsPanel} aria-label="Chi tiết cuộc trò chuyện">
            <h2>{activeConversation.title}</h2>
            <p>Hội thoại cá nhân</p>
            <button type="button" onClick={() => setDetailsOpen(false)}>Đóng</button>
          </aside> : <ConversationDetailsPanel
            conversation={activeConversation}
            sharedImages={activeSharedImages}
            onClose={() => {
              setDetailsOpen(false)
              setMobilePane('chat')
            }}
            onToggleMute={toggleMuteConversation}
            onOpenImage={(imgs, idx) => handleOpenImage(imgs, idx, activeConversation.title)}
            onNavigate={(route) => navigate(route)}
          />}
        </div>
      )}

      {/* Reused Accessible Image Lightbox */}
      {lightboxState && (
        <SocialMediaLightbox
          items={lightboxState.items}
          activeIndex={lightboxState.activeIndex}
          onSelectIndex={(idx) =>
            setLightboxState((prev) => (prev ? { ...prev, activeIndex: idx } : null))
          }
          onClose={() => setLightboxState(null)}
          onNavigate={(route) => navigate(route)}
        />
      )}
    </div>
  )
}
