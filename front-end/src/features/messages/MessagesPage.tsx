import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Info,
  Lock,
  MessageCircle,
  PanelRight,
  PictureInPicture2,
  Plus,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Trophy,
  Users,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import {
  SocialMediaLightbox,
  type LightboxMediaItem
} from '@/features/dashboard/media/SocialMediaLightbox'
import { mediaApi } from '@/services/api/mediaApi'
import {
  messagesApi,
  type ChatMessageDto,
  type ConversationDto
} from '@/services/api/messagesApi'
import { socialApi, type FriendItemDto } from '@/services/api/socialApi'
import { socketClient } from '@/services/socketClient'
import { useAuthStore } from '@/stores/authStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { ChatTimeline } from './ChatTimeline'
import { ChallengePickerModal, type ChallengeSelection } from './ChallengePickerModal'
import { ConversationDetailsPanel } from './ConversationDetailsPanel'
import { ConversationSidebar } from './ConversationSidebar'
import { ChatBubbleSettings } from './floating/ChatBubbleSettings'
import floatingStyles from './floating/FloatingChat.module.css'
import { MessageComposer } from './MessageComposer'
import type {
  AvatarTone,
  ChatImageItem,
  ChatMessage,
  Conversation,
  ConversationFilter,
  LocalAttachmentDraft,
  MessengerViewState
} from './messengerTypes'
import styles from './MessagesPage.module.css'

const EMPTY_MESSAGES: ChatMessage[] = []
const EMPTY_ATTACHMENTS: LocalAttachmentDraft[] = []
const TONES: AvatarTone[] = ['teal', 'coral', 'navy', 'gold', 'plum']

function pickTone(seed: string): AvatarTone {
  let sum = 0
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i)
  return TONES[sum % TONES.length]
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatTimeLabel(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

function formatDateGroupLabel(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return 'Hôm nay'
  return d.toLocaleDateString('vi-VN')
}

function mapDtoToChatMessage(dto: ChatMessageDto, currentUserId: string): ChatMessage {
  const senderName =
    dto.sender?.profile?.displayName?.trim() || dto.sender?.username || 'LifeQuest User'
  const meta = (dto.metadata ?? {}) as Record<string, unknown>

  const images: ChatImageItem[] = []
  if (Array.isArray(dto.attachments)) {
    for (const att of dto.attachments) {
      if (att.media?.url) {
        images.push({
          id: att.id || att.mediaId,
          src: att.media.url,
          alt: dto.content || 'Ảnh đính kèm'
        })
      }
    }
  }
  const metaMediaUrls = Array.isArray(meta.mediaUrls)
    ? meta.mediaUrls.filter((u): u is string => typeof u === 'string' && u.length > 0)
    : []
  for (let i = 0; i < metaMediaUrls.length; i += 1) {
    const url = metaMediaUrls[i]
    if (!images.some((img) => img.src === url)) {
      images.push({
        id: `proof-${dto.id}-${i}`,
        src: url,
        alt: (typeof meta.caption === 'string' && meta.caption) || dto.content || 'Ảnh minh chứng',
        caption: typeof meta.caption === 'string' ? meta.caption : undefined
      })
    }
  }
  if (dto.type === 'PROOF_SHARE' && typeof meta.mediaUrl === 'string' && meta.mediaUrl) {
    if (!images.some((img) => img.src === meta.mediaUrl)) {
      images.push({
        id: `proof-${dto.id}`,
        src: meta.mediaUrl,
        alt: (typeof meta.caption === 'string' && meta.caption) || dto.content || 'Ảnh minh chứng',
        caption: typeof meta.caption === 'string' ? meta.caption : undefined
      })
    }
  }

  let kind: ChatMessage['kind'] = 'TEXT'
  if (dto.type === 'SYSTEM') kind = 'SYSTEM'
  else if (
    dto.type === 'QUEST_INVITE' ||
    dto.type === 'HABIT_DUEL_INVITE' ||
    dto.type === 'TASK_COLLAB_INVITE'
  ) {
    kind = 'QUEST_INVITE'
  } else if (dto.type === 'CHALLENGE') kind = 'CHALLENGE'
  else if (dto.type === 'STREAK_NOTICE') kind = 'STREAK_NOTICE'
  else if (images.length > 0 && dto.content) kind = 'MIXED'
  else if (images.length > 0) kind = 'IMAGE'

  const isInviteCard =
    dto.type === 'QUEST_INVITE' ||
    dto.type === 'HABIT_DUEL_INVITE' ||
    dto.type === 'TASK_COLLAB_INVITE'

  return {
    id: dto.id,
    conversationId: dto.conversationId,
    senderId: dto.senderId,
    senderName,
    senderInitials: getInitials(senderName),
    senderTone: pickTone(dto.senderId),
    isSelf: dto.senderId === currentUserId,
    timeLabel: formatTimeLabel(dto.createdAt),
    dateGroupLabel: formatDateGroupLabel(dto.createdAt),
    kind,
    text: dto.content ?? undefined,
    images: images.length > 0 ? images : undefined,
    clientTempId: dto.clientTempId ?? null,
    metadata: dto.metadata ?? null,
    questInvite: isInviteCard
      ? {
          id: String(meta.duoId || meta.questId || dto.id),
          title: String(meta.title || dto.content || 'Lời mời đồng hành'),
          inviterName: String(meta.inviterName || senderName),
          participantCount: Number(meta.participantCount || 2),
          deadlineLabel: String(meta.deadlineLabel || 'Hôm nay'),
          status: 'PENDING',
          targetRoute: String(meta.targetRoute || '/work/quests')
        }
      : undefined,
    challenge:
      dto.type === 'CHALLENGE'
        ? {
            id: String(meta.challengeId || dto.id),
            mode: meta.mode === 'GROUP' ? 'GROUP' : 'DUO',
            title: String(meta.title || dto.content || 'Thử thách mới'),
            challengerName: String(meta.challengerName || senderName),
            goalLabel: String(meta.goalLabel || 'Giữ chuỗi mỗi ngày'),
            durationLabel: String(meta.durationLabel || '7 ngày'),
            progressLabel: String(meta.progressLabel || 'Đang mở tham gia'),
            status: 'ACTIVE'
          }
        : undefined
  }
}

function mapDtoToConversation(dto: ConversationDto, currentUserId: string): Conversation {
  const isGroup = dto.type === 'GROUP'
  const other = dto.members.find((m) => m.userId !== currentUserId)
  const title = isGroup
    ? dto.name || 'Nhóm chat'
    : other?.user?.profile?.displayName?.trim() || other?.user?.username || 'Cuộc trò chuyện'

  const lastMsg = dto.lastMessage
  const lastPreview = lastMsg
    ? lastMsg.content || (lastMsg.attachments?.length ? '📷 Đã gửi ảnh' : 'Tin nhắn mới')
    : 'Chưa có tin nhắn'

  return {
    id: dto.id,
    type: dto.type,
    title,
    subtitle: isGroup ? `${dto.members.length} thành viên` : `@${other?.user?.username || 'user'}`,
    avatarInitials: getInitials(title),
    avatarTone: pickTone(dto.id),
    unreadCount: dto.unreadCount ?? 0,
    muted: Boolean(dto.members.find((m) => m.userId === currentUserId)?.muted),
    lastMessagePreview: lastPreview,
    lastActivityLabel: dto.lastMessageAt ? formatTimeLabel(dto.lastMessageAt) : '',
    members: dto.members.map((m) => {
      const mName = m.user?.profile?.displayName?.trim() || m.user?.username || 'Thành viên'
      return {
        id: m.userId,
        name: mName,
        initials: getInitials(mName),
        tone: pickTone(m.userId),
        role: m.role === 'OWNER' ? 'OWNER' : 'MEMBER',
        tagline: `@${m.user?.username || 'user'}`
      }
    }),
    sharedQuests: [],
    streakLabel: isGroup ? 'Hoạt động nhóm' : 'Trò chuyện 1-1'
  }
}

export function MessagesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const currentUser = useAuthStore((s) => s.user)
  const currentUserId = currentUser?.id ?? ''

  const queryState = searchParams.get('state')
  const queryConvId = searchParams.get('conv')
  const viewState: MessengerViewState =
    queryState === 'empty'
      ? 'EMPTY'
      : queryState === 'pending'
        ? 'PENDING_API'
        : queryState === 'unauthorized'
          ? 'UNAUTHORIZED'
          : 'READY'

  // Fallback preview store for unauthenticated unit tests
  const previewConversations = useMessengerStore((s) => s.conversations)
  const previewMessagesByConv = useMessengerStore((s) => s.messagesByConv)
  const draftsByConv = useMessengerStore((s) => s.draftsByConv)
  const attachmentsByConv = useMessengerStore((s) => s.attachmentsByConv)
  const previewSelectedId = useMessengerStore((s) => s.selectedMessengerId)
  const selectPreviewConversation = useMessengerStore((s) => s.selectMessengerConversation)
  const toggleMuteConversation = useMessengerStore((s) => s.toggleMuteConversation)
  const setDraft = useMessengerStore((s) => s.setDraft)
  const addAttachments = useMessengerStore((s) => s.addAttachments)
  const removeAttachment = useMessengerStore((s) => s.removeAttachment)
  const sendLocalPreviewMessage = useMessengerStore((s) => s.sendLocalPreviewMessage)
  const openFloatingConversation = useMessengerStore((s) => s.openFloatingConversation)

  // Live API state
  const [liveConversations, setLiveConversations] = useState<Conversation[]>([])
  const [liveMessagesByConv, setLiveMessagesByConv] = useState<Record<string, ChatMessage[]>>({})
  const [liveSelectedId, setLiveSelectedId] = useState<string | null>(null)
  const [liveFilesByConv, setLiveFilesByConv] = useState<Record<string, Record<string, File>>>({})
  const [typingByConv, setTypingByConv] = useState<Record<string, string[]>>({})
  const [readReceiptByConv, setReadReceiptByConv] = useState<Record<string, string>>({})
  const [newChatModalOpen, setNewChatModalOpen] = useState(false)
  const [friendsList, setFriendsList] = useState<FriendItemDto[]>([])
  const [groupNameInput, setGroupNameInput] = useState('')
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([])
  const [acceptedInviteIds, setAcceptedInviteIds] = useState<Set<string>>(() => new Set())
  const [declinedInviteIds, setDeclinedInviteIds] = useState<Set<string>>(() => new Set())
  const [challengeModalOpen, setChallengeModalOpen] = useState(false)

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
  const typingTimerRef = useRef<number | null>(null)

  const conversations = isAuthenticated ? liveConversations : previewConversations
  const messagesByConv = isAuthenticated ? liveMessagesByConv : previewMessagesByConv
  const selectedId = isAuthenticated ? liveSelectedId : previewSelectedId

  // Fetch conversations on mount when authenticated
  const fetchLiveConversations = useCallback(async () => {
    if (!isAuthenticated) return
    try {
      const list = await messagesApi.getConversations()
      const mapped = list.map((c) => mapDtoToConversation(c, currentUserId))
      setLiveConversations(mapped)
      if (queryConvId && mapped.some((c) => c.id === queryConvId)) {
        setLiveSelectedId(queryConvId)
        setMobilePane('chat')
      } else if (!liveSelectedId && mapped.length > 0) {
        setLiveSelectedId(mapped[0].id)
      }
    } catch {
      // ignore
    }
  }, [isAuthenticated, currentUserId, queryConvId, liveSelectedId])

  useEffect(() => {
    if (!isAuthenticated) return
    void fetchLiveConversations()
  }, [isAuthenticated, fetchLiveConversations])

  // Fetch messages & mark read when active conversation changes
  useEffect(() => {
    if (!isAuthenticated || !liveSelectedId) return
    let active = true

    void socketClient.joinConversation(liveSelectedId)

    void messagesApi
      .getMessages(liveSelectedId, { limit: 30 })
      .then((rows) => {
        if (!active) return
        const ordered = [...rows].reverse().map((r) => mapDtoToChatMessage(r, currentUserId))
        setLiveMessagesByConv((prev) => ({ ...prev, [liveSelectedId]: ordered }))
        useMessengerStore.getState().selectMessengerConversation(liveSelectedId)
        useMessengerStore.getState().markConversationReadLocal(liveSelectedId)
        void messagesApi.markAsRead(liveSelectedId).catch(() => undefined)
        setLiveConversations((prev) =>
          prev.map((c) => (c.id === liveSelectedId ? { ...c, unreadCount: 0 } : c))
        )
      })
      .catch(() => undefined)

    return () => {
      active = false
    }
  }, [isAuthenticated, liveSelectedId, currentUserId])

  // Socket.IO realtime listeners (message:new, typing:updated, read_receipt:updated)
  useEffect(() => {
    if (!isAuthenticated) return

    const unsubMessage = socketClient.on<ChatMessageDto>('message:new', (incoming) => {
      const mapped = mapDtoToChatMessage(incoming, currentUserId)
      setLiveMessagesByConv((prev) => {
        const existing = prev[mapped.conversationId] ?? []
        if (existing.some((m) => m.id === mapped.id)) return prev
        if (mapped.clientTempId) {
          const idx = existing.findIndex(
            (m) => m.id === mapped.clientTempId || m.clientTempId === mapped.clientTempId
          )
          if (idx >= 0) {
            const copy = [...existing]
            copy[idx] = mapped
            return { ...prev, [mapped.conversationId]: copy }
          }
        }
        return { ...prev, [mapped.conversationId]: [...existing, mapped] }
      })

      setLiveConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === mapped.conversationId)
        if (idx < 0) return prev
        const target = prev[idx]
        const updated = {
          ...target,
          lastMessagePreview: mapped.text || '📷 Đã gửi ảnh',
          lastActivityLabel: mapped.timeLabel,
          unreadCount:
            mapped.conversationId === liveSelectedId || mapped.isSelf ? 0 : target.unreadCount + 1
        }
        return [updated, ...prev.filter((c) => c.id !== mapped.conversationId)]
      })

      if (mapped.conversationId === liveSelectedId && !mapped.isSelf) {
        useMessengerStore.getState().markConversationReadLocal(mapped.conversationId)
        void messagesApi.markAsRead(mapped.conversationId, mapped.id).catch(() => undefined)
      }
    })

    const unsubTyping = socketClient.on<{
      conversationId: string
      userId: string
      isTyping: boolean
    }>('typing:updated', ({ conversationId, userId, isTyping }) => {
      if (userId === currentUserId) return
      setTypingByConv((prev) => {
        const current = prev[conversationId] ?? []
        const next = isTyping
          ? current.includes(userId)
            ? current
            : [...current, userId]
          : current.filter((id) => id !== userId)
        return { ...prev, [conversationId]: next }
      })
    })

    const unsubRead = socketClient.on<{
      conversationId: string
      userId: string
      lastReadMessageId: string
    }>('read_receipt:updated', ({ conversationId, userId }) => {
      if (userId === currentUserId) return
      setReadReceiptByConv((prev) => ({ ...prev, [conversationId]: 'Đã xem' }))
    })

    const unsubConv = socketClient.on<ConversationDto>('conversation:new', (convDto) => {
      const mapped = mapDtoToConversation(convDto, currentUserId)
      setLiveConversations((prev) =>
        prev.some((c) => c.id === mapped.id) ? prev : [mapped, ...prev]
      )
    })

    const unsubConvDeleted = socketClient.on<{ conversationId: string }>(
      'conversation:deleted',
      ({ conversationId }) => {
        setLiveConversations((prev) => prev.filter((c) => c.id !== conversationId))
        setLiveSelectedId((prev) => (prev === conversationId ? null : prev))
        useMessengerStore.getState().removeLiveConversation(conversationId)
      }
    )

    const unsubDuo = socketClient.on<{ id: string; status: string }>('duo:updated', (duo) => {
      if (!duo?.id) return
      if (duo.status === 'ACTIVE') {
        setAcceptedInviteIds((prev) => new Set(prev).add(duo.id))
      } else if (duo.status === 'DISBANDED') {
        setDeclinedInviteIds((prev) => new Set(prev).add(duo.id))
      }
    })

    const unsubMessageUpdated = socketClient.on<ChatMessageDto>('message:updated', (updated) => {
      if (!updated?.id || !updated?.conversationId) return
      const mapped = mapDtoToChatMessage(updated, currentUserId)
      setLiveMessagesByConv((prev) => {
        const existing = prev[mapped.conversationId]
        if (!existing) return prev
        return {
          ...prev,
          [mapped.conversationId]: existing.map((m) => (m.id === mapped.id ? mapped : m))
        }
      })
    })

    return () => {
      unsubMessage()
      unsubMessageUpdated()
      unsubTyping()
      unsubRead()
      unsubConv()
      unsubConvDeleted()
      unsubDuo()
    }
  }, [isAuthenticated, currentUserId, liveSelectedId])

  // Deep-link support for preview mode
  useEffect(() => {
    if (isAuthenticated || !queryConvId) return
    const exists = useMessengerStore.getState().conversations.some((c) => c.id === queryConvId)
    if (exists) {
      selectPreviewConversation(queryConvId)
      setMobilePane('chat')
    }
  }, [isAuthenticated, queryConvId, selectPreviewConversation])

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
      if (isAuthenticated) {
        setLiveSelectedId(id)
      } else {
        selectPreviewConversation(id)
      }
      setMobilePane('chat')
    },
    [isAuthenticated, selectPreviewConversation]
  )

  const handleDraftChange = useCallback(
    (next: string) => {
      if (!selectedId) return
      setDraft(selectedId, next)
      if (isAuthenticated) {
        socketClient.emitTypingStart(selectedId)
        if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
        typingTimerRef.current = window.setTimeout(() => {
          socketClient.emitTypingStop(selectedId)
        }, 1600)
      }
    },
    [selectedId, setDraft, isAuthenticated]
  )

  const handleAddFiles = useCallback(
    (files: FileList) => {
      if (!selectedId) return
      if (isAuthenticated) {
        const nextFiles: Record<string, File> = {}
        Array.from(files).forEach((f, idx) => {
          nextFiles[`att-${Date.now()}-${idx}-${f.name}`] = f
        })
        setLiveFilesByConv((prev) => ({
          ...prev,
          [selectedId]: { ...(prev[selectedId] ?? {}), ...nextFiles }
        }))
      }
      addAttachments(selectedId, files)
    },
    [selectedId, addAttachments, isAuthenticated]
  )

  const handleRemoveAttachment = useCallback(
    (attId: string) => {
      if (!selectedId) return
      removeAttachment(selectedId, attId)
    },
    [selectedId, removeAttachment]
  )

  const handleSendMessage = useCallback(async () => {
    if (!activeConversation) return
    if (!isAuthenticated) {
      sendLocalPreviewMessage(activeConversation.id)
      return
    }

    const text = (draftsByConv[activeConversation.id] ?? '').trim()
    const attachments = attachmentsByConv[activeConversation.id] ?? []
    if (!text && attachments.length === 0) return

    const convId = activeConversation.id
    const clientTempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const nowIso = new Date().toISOString()

    // Upload attached images first via POST /api/v1/media/upload
    const fileMap = liveFilesByConv[convId] ?? {}
    const mediaIds: string[] = []
    const uploadedImages: ChatImageItem[] = []
    const filesToUpload = Object.values(fileMap).slice(0, attachments.length)

    for (const file of filesToUpload) {
      try {
        const uploaded = await mediaApi.uploadImage(file, 'chat')
        mediaIds.push(uploaded.mediaId)
        uploadedImages.push({
          id: uploaded.mediaId,
          src: uploaded.url,
          alt: text || file.name
        })
      } catch (err) {
        setPendingToast(err instanceof Error ? err.message : 'Không thể tải ảnh lên máy chủ.')
        return
      }
    }

    // Clear draft & attachments immediately for snappy UX
    setDraft(convId, '')
    for (const att of attachments) {
      removeAttachment(convId, att.id)
    }
    setLiveFilesByConv((prev) => ({ ...prev, [convId]: {} }))
    socketClient.emitTypingStop(convId)

    // Optimistic UI message
    const optimisticMsg: ChatMessage = {
      id: clientTempId,
      clientTempId,
      conversationId: convId,
      senderId: currentUserId,
      senderName: currentUser?.username || 'Bạn',
      senderInitials: getInitials(currentUser?.username || 'B'),
      senderTone: 'teal',
      isSelf: true,
      timeLabel: formatTimeLabel(nowIso),
      dateGroupLabel: 'Hôm nay',
      kind: uploadedImages.length > 0 && text ? 'MIXED' : uploadedImages.length > 0 ? 'IMAGE' : 'TEXT',
      text: text || undefined,
      images: uploadedImages.length > 0 ? uploadedImages : undefined
    }

    setLiveMessagesByConv((prev) => ({
      ...prev,
      [convId]: [...(prev[convId] ?? []), optimisticMsg]
    }))
    setLiveConversations((prev) => {
      const target = prev.find((c) => c.id === convId)
      if (!target) return prev
      const updated = {
        ...target,
        lastMessagePreview: optimisticMsg.text || '📷 Đã gửi ảnh',
        lastActivityLabel: optimisticMsg.timeLabel
      }
      return [updated, ...prev.filter((c) => c.id !== convId)]
    })

    const msgType = uploadedImages.length > 0 && !text ? 'IMAGE' : 'TEXT'
    const socketAck = await socketClient.sendMessage<ChatMessageDto>({
      conversationId: convId,
      type: msgType,
      content: text || null,
      clientTempId,
      mediaIds
    })

    if (!socketAck.ok) {
      // REST fallback if socket is disconnected
      try {
        const saved = await messagesApi.sendMessage(convId, {
          type: msgType,
          content: text || null,
          clientTempId,
          mediaIds
        })
        const mapped = mapDtoToChatMessage(saved, currentUserId)
        setLiveMessagesByConv((prev) => ({
          ...prev,
          [convId]: (prev[convId] ?? []).map((m) => (m.id === clientTempId ? mapped : m))
        }))
      } catch (err) {
        setPendingToast(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.')
      }
    }
  }, [
    activeConversation,
    isAuthenticated,
    sendLocalPreviewMessage,
    draftsByConv,
    attachmentsByConv,
    liveFilesByConv,
    setDraft,
    removeAttachment,
    currentUserId,
    currentUser?.username
  ])

  const handleConfirmChallengeInvite = async (selection: ChallengeSelection) => {
    if (!activeConversation || !isAuthenticated) return
    const convId = activeConversation.id
    const clientTempId = `temp-card-${Date.now()}`

    if (activeConversation.type === 'DIRECT') {
      const partner = activeConversation.members.find((m) => m.id !== currentUserId)
      if (!partner) {
        throw new Error('Không tìm thấy người nhận để tạo thử thách Duo.')
      }
      const targetDuo =
        selection.existingDuo ??
        (await socialApi.createDuo(partner.id, selection.title, selection.durationDays))
      const invitedMember = targetDuo.members?.find((m) => m.userId === partner.id)
      const inviteStatus =
        targetDuo.status === 'ACTIVE' ? 'ACCEPTED' : undefined
      const payload = {
        conversationId: convId,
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
          ...(inviteStatus ? { inviteStatus } : {}),
          inviterName: currentUser?.username || 'Bạn',
          participantCount: 2,
          deadlineLabel: `${selection.durationDays} ngày`,
          targetRoute: `/work/quests/duo/${targetDuo.id}`
        }
      }
      const ack = await socketClient.sendMessage(payload)
      if (!ack.ok) {
        await messagesApi.sendMessage(convId, payload)
      }
      setPendingToast(
        selection.existingDuo
          ? 'Đã gửi thẻ Thử thách Duo hiện có vào phòng chat!'
          : 'Đã gửi lời mời Thử thách Duo!'
      )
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
    const otherMembers = activeConversation.members.filter((m) => m.id !== currentUserId)
    await Promise.allSettled(
      otherMembers.map((m) => socialApi.inviteToChallenge(createdChallenge.id, m.id))
    )
    const payload = {
      conversationId: convId,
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
    if (!ack.ok) {
      await messagesApi.sendMessage(convId, payload)
    }
    setPendingToast('Đã gửi lời mời Thử thách nhóm!')
  }

  const handleJoinInvite = async (msg: ChatMessage) => {
    if (msg.isSelf) return
    try {
      const meta = msg.metadata ?? {}
      if (meta.isGroupOpenDuo && !meta.duoId) {
        const claimedDuo = await socialApi.claimGroupInvite({
          messageId: msg.id,
          conversationId: msg.conversationId
        })
        const claimerUsername = useAuthStore.getState().user?.username || 'bạn'
        setLiveMessagesByConv((prev) => {
          const existing = prev[msg.conversationId] ?? []
          return {
            ...prev,
            [msg.conversationId]: existing.map((m) =>
              m.id === msg.id
                ? {
                    ...m,
                    metadata: {
                      ...(m.metadata ?? {}),
                      inviteStatus: 'ACCEPTED',
                      duoId: claimedDuo.id,
                      claimedByUserId: currentUserId,
                      claimedByUsername: claimerUsername
                    }
                  }
                : m
            )
          }
        })
        setAcceptedInviteIds((prev) => new Set(prev).add(claimedDuo.id))
        setPendingToast('Đã nhận kèo & đồng ý cược Duo thành công!')
        return
      }
      if (typeof meta.duoId === 'string') {
        let memberId = typeof meta.memberId === 'string' ? meta.memberId : ''
        if (!memberId) {
          const duos = await socialApi.getDuos()
          const targetDuo = duos.find((d) => d.id === meta.duoId)
          memberId = targetDuo?.members?.find((m) => m.userId === currentUserId)?.id ?? ''
        }
        if (!memberId) {
          setPendingToast('Không tìm thấy lời mời Duo dành cho bạn.')
          return
        }
        await socialApi.acceptDuo(meta.duoId, memberId)
        setAcceptedInviteIds((prev) => new Set(prev).add(meta.duoId as string))
        setPendingToast('Đã đồng ý tham gia Duo!')
        return
      }
      if (typeof meta.challengeId === 'string') {
        try {
          await socialApi.acceptChallenge(meta.challengeId)
        } catch {
          await socialApi.joinChallenge(meta.challengeId)
        }
        setAcceptedInviteIds((prev) => new Set(prev).add(meta.challengeId as string))
        setPendingToast('Đã tham gia thử thách!')
        return
      }
      navigate('/work/quests')
    } catch (err) {
      setPendingToast(err instanceof Error ? err.message : 'Không thể tham gia lời mời.')
    }
  }

  const handleDeclineInvite = async (msg: ChatMessage) => {
    if (msg.isSelf) return
    try {
      const meta = msg.metadata ?? {}
      if (typeof meta.duoId === 'string') {
        let memberId = typeof meta.memberId === 'string' ? meta.memberId : ''
        if (!memberId) {
          const duos = await socialApi.getDuos()
          const targetDuo = duos.find((d) => d.id === meta.duoId)
          memberId = targetDuo?.members?.find((m) => m.userId === currentUserId)?.id ?? ''
        }
        if (!memberId) return
        await socialApi.declineDuo(meta.duoId, memberId)
        setDeclinedInviteIds((prev) => new Set(prev).add(meta.duoId as string))
        setPendingToast('Đã từ chối lời mời Duo.')
        return
      }
      if (typeof meta.challengeId === 'string') {
        await socialApi.declineChallenge(meta.challengeId)
        setDeclinedInviteIds((prev) => new Set(prev).add(meta.challengeId as string))
        setPendingToast('Đã từ chối lời mời thử thách.')
      }
    } catch (err) {
      setPendingToast(err instanceof Error ? err.message : 'Không thể từ chối lời mời.')
    }
  }

  const handleOpenImage = useCallback(
    (images: ChatImageItem[], index: number, author?: string, timeLabel?: string) => {
      const items: LightboxMediaItem[] = images.map((img) => ({
        id: img.id,
        src: img.src,
        alt: img.alt,
        source: img.isLocalObjectUrl ? 'UPLOAD_PREVIEW' : 'MOCK_ILLUSTRATION',
        author,
        capturedAt: timeLabel
      }))
      setLightboxState({ items, activeIndex: index })
    },
    []
  )

  const handleOpenNewChatModal = useCallback(async () => {
    if (!isAuthenticated) {
      setPendingToast('Vui lòng đăng nhập để tạo cuộc trò chuyện mới.')
      return
    }
    setNewChatModalOpen(true)
    try {
      const list = await socialApi.getFriends()
      setFriendsList(list)
    } catch {
      setFriendsList([])
    }
  }, [isAuthenticated])

  const handleCreateDirect = async (targetUserId: string) => {
    try {
      const conv = await messagesApi.createDirectConversation(targetUserId)
      const mapped = mapDtoToConversation(conv, currentUserId)
      setLiveConversations((prev) =>
        prev.some((c) => c.id === mapped.id) ? prev : [mapped, ...prev]
      )
      setLiveSelectedId(mapped.id)
      setNewChatModalOpen(false)
      setMobilePane('chat')
    } catch (err) {
      setPendingToast(err instanceof Error ? err.message : 'Không thể tạo hội thoại 1-1.')
    }
  }

  const handleCreateGroup = async () => {
    const name = groupNameInput.trim()
    const validMemberIds = selectedFriendIds.filter(
      (id) => typeof id === 'string' && id.trim().length > 0
    )
    if (!name || validMemberIds.length === 0) {
      setPendingToast('Vui lòng nhập tên nhóm và chọn ít nhất 1 thành viên hợp lệ.')
      return
    }
    try {
      const conv = await messagesApi.createGroupConversation({
        name,
        memberIds: validMemberIds
      })
      const mapped = mapDtoToConversation(conv, currentUserId)
      setLiveConversations((prev) =>
        prev.some((c) => c.id === mapped.id) ? prev : [mapped, ...prev]
      )
      useMessengerStore.getState().upsertLiveConversation(mapped)
      setLiveSelectedId(mapped.id)
      setGroupNameInput('')
      setSelectedFriendIds([])
      setNewChatModalOpen(false)
      setMobilePane('chat')
    } catch (err) {
      setPendingToast(err instanceof Error ? err.message : 'Không thể tạo nhóm chat.')
    }
  }

  const handlePopOutBubble = useCallback(() => {
    if (!activeConversation) return
    openFloatingConversation(activeConversation.id, { expand: false, forceEnable: true })
    setPendingToast(
      `Đã ghim "${activeConversation.title}" vào Bong bóng chat nổi (hiển thị xuyên suốt các trang).`
    )
  }, [activeConversation, openFloatingConversation])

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
              : 'Chưa có cuộc trò chuyện nào'}
          </h1>
          <div className={styles.stateActions}>
            <Button variant="primary" size="sm" onClick={() => setSearchParams({})}>
              <RefreshCw size={14} aria-hidden="true" />
              <span>Tải lại Tin nhắn</span>
            </Button>
          </div>
        </div>
      </section>
    )
  }

  const activeTypingUsers = activeConversation ? (typingByConv[activeConversation.id] ?? []) : []
  const typingLabel = activeTypingUsers.length > 0 ? 'Đang nhập tin nhắn...' : null
  const readReceiptLabel = activeConversation ? (readReceiptByConv[activeConversation.id] ?? null) : null

  return (
    <div
      className={styles.messengerShell}
      data-testid="messenger-workspace"
      data-mobile-pane={mobilePane}
      data-details-open={detailsOpen ? 'true' : 'false'}
    >
      <div className={`${styles.sidebarCol} ${mobilePane !== 'list' ? styles.mobileHidden : ''}`.trim()}>
        <ConversationSidebar
          conversations={filteredConversations}
          selectedId={selectedId}
          searchQuery={searchQuery}
          filter={filter}
          isLive={isAuthenticated}
          onSearchChange={setSearchQuery}
          onFilterChange={setFilter}
          onSelectConversation={handleSelectConversation}
          onNewConversationHint={() => void handleOpenNewChatModal()}
        />
      </div>

      <section
        className={`${styles.chatCol} ${mobilePane !== 'chat' ? styles.mobileHidden : ''}`.trim()}
        aria-label="Khung trò chuyện"
        data-testid="messenger-chat-panel"
      >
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

                <span
                  className={`${styles.avatarCircle} ${styles[`tone_${activeConversation.avatarTone}`]}`}
                  aria-hidden="true"
                >
                  {activeConversation.avatarInitials}
                </span>

                <div className={styles.chatHeaderInfo}>
                  <h2 className={styles.chatTitle}>{activeConversation.title}</h2>
                  <span className={styles.chatSubtitle}>
                    {activeConversation.type === 'GROUP' ? (
                      <>
                        <Users size={11} aria-hidden="true" />
                        <span>{activeConversation.members.length} thành viên</span>
                      </>
                    ) : (
                      <span>{activeConversation.subtitle}</span>
                    )}
                  </span>
                </div>
              </div>

              <div className={styles.chatHeaderActions}>
                {isAuthenticated && (
                  <>
                    <button
                      type="button"
                      className={styles.headerPillBtn}
                      onClick={() => setChallengeModalOpen(true)}
                      title="Chọn hoặc tạo Thử thách Duo"
                    >
                      <Trophy size={14} aria-hidden="true" />
                      <span className={styles.headerPillLabel}>Thử thách</span>
                    </button>
                    {activeConversation.type === 'GROUP' &&
                      (activeConversation.members.some(
                        (m) => m.id === currentUserId && m.role === 'OWNER'
                      ) ? (
                        <button
                          type="button"
                          className={styles.headerPillBtn}
                          style={{ color: '#b91c1c', borderColor: 'rgba(185,28,28,0.35)' }}
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `Xóa vĩnh viễn nhóm "${activeConversation.title}"? Toàn bộ tin nhắn sẽ bị xóa cho tất cả thành viên.`
                              )
                            ) {
                              return
                            }
                            try {
                              await messagesApi.deleteGroupConversation(activeConversation.id)
                              setLiveConversations((prev) =>
                                prev.filter((c) => c.id !== activeConversation.id)
                              )
                              setLiveSelectedId(null)
                              useMessengerStore
                                .getState()
                                .removeLiveConversation(activeConversation.id)
                              setPendingToast('Đã xóa nhóm chat.')
                            } catch (err) {
                              setPendingToast(
                                err instanceof Error ? err.message : 'Không thể xóa nhóm chat.'
                              )
                            }
                          }}
                          title="Xóa nhóm chat (chỉ chủ nhóm)"
                        >
                          <span className={styles.headerPillLabel}>Xóa nhóm</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={styles.headerPillBtn}
                          onClick={async () => {
                            if (
                              !window.confirm(`Rời khỏi nhóm "${activeConversation.title}"?`)
                            ) {
                              return
                            }
                            try {
                              await messagesApi.leaveGroupConversation(activeConversation.id)
                              setLiveConversations((prev) =>
                                prev.filter((c) => c.id !== activeConversation.id)
                              )
                              setLiveSelectedId(null)
                              useMessengerStore
                                .getState()
                                .removeLiveConversation(activeConversation.id)
                              setPendingToast('Đã rời khỏi nhóm chat.')
                            } catch (err) {
                              setPendingToast(
                                err instanceof Error ? err.message : 'Không thể rời nhóm chat.'
                              )
                            }
                          }}
                          title="Rời nhóm chat"
                        >
                          <span className={styles.headerPillLabel}>Rời nhóm</span>
                        </button>
                      ))}
                  </>
                )}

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

            <ChatTimeline
              conversation={activeConversation}
              messages={activeMessages}
              isLive={isAuthenticated}
              currentUserId={currentUserId}
              typingLabel={typingLabel}
              readReceiptLabel={readReceiptLabel}
              acceptedInviteIds={acceptedInviteIds}
              declinedInviteIds={declinedInviteIds}
              onOpenImage={(imgs, idx, author, time) => handleOpenImage(imgs, idx, author, time)}
              onNavigateQuest={(route) => navigate(route)}
              onJoinInvite={(msg) => void handleJoinInvite(msg)}
              onDeclineInvite={(msg) => void handleDeclineInvite(msg)}
            />

            <MessageComposer
              conversationTitle={activeConversation.title}
              draft={activeDraft}
              attachments={activeAttachments}
              isLive={isAuthenticated}
              onDraftChange={handleDraftChange}
              onAddFiles={handleAddFiles}
              onRemoveAttachment={handleRemoveAttachment}
              onSend={() => void handleSendMessage()}
            />

            <ChallengePickerModal
              open={challengeModalOpen}
              partnerId={
                activeConversation.type === 'DIRECT'
                  ? activeConversation.members.find((m) => m.id !== currentUserId)?.id ?? null
                  : null
              }
              partnerName={activeConversation.title}
              isGroup={activeConversation.type === 'GROUP'}
              onClose={() => setChallengeModalOpen(false)}
              onConfirm={handleConfirmChallengeInvite}
            />
          </>
        ) : (
          <div className={styles.noSelectionState}>
            <Info size={24} aria-hidden="true" />
            <p>Chọn một cuộc trò chuyện hoặc nhấn nút tạo mới để bắt đầu.</p>
            {isAuthenticated && (
              <Button variant="primary" size="sm" onClick={() => void handleOpenNewChatModal()}>
                <Plus size={14} /> Tạo cuộc trò chuyện
              </Button>
            )}
          </div>
        )}
      </section>

      {detailsOpen && activeConversation && (
        <div
          className={`${styles.detailsCol} ${mobilePane !== 'details' ? styles.mobileDetailsOverlay : ''}`.trim()}
        >
          <ConversationDetailsPanel
            conversation={activeConversation}
            sharedImages={activeSharedImages}
            onClose={() => {
              setDetailsOpen(false)
              setMobilePane('chat')
            }}
            onToggleMute={toggleMuteConversation}
            onOpenImage={(imgs, idx) => handleOpenImage(imgs, idx, activeConversation.title)}
            onNavigate={(route) => navigate(route)}
          />
        </div>
      )}

      {newChatModalOpen && (
        <div
          role="dialog"
          aria-label="Tạo cuộc trò chuyện mới"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            background: 'rgba(15, 23, 42, 0.48)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setNewChatModalOpen(false)}
        >
          <div
            style={{
              width: 'min(440px, 100%)',
              background: '#fff',
              borderRadius: 18,
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 15 }}>Tạo cuộc trò chuyện mới</strong>
              <button
                type="button"
                onClick={() => setNewChatModalOpen(false)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Nhắn tin 1-1 với bạn bè:</div>
              {friendsList.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b' }}>Chưa có bạn bè. Hãy kết bạn trong Fox AI Studio.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
                  {friendsList.map((f) => (
                    <div
                      key={f.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 10px',
                        borderRadius: 10,
                        border: '1px solid #e2e8f0'
                      }}
                    >
                      <span style={{ fontSize: 13 }}>{f.profile?.displayName || f.username}</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedFriendIds((prev) =>
                              prev.includes(f.id) ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                            )
                          }
                          style={{
                            padding: '4px 8px',
                            borderRadius: 8,
                            border: '1px solid #cbd5e1',
                            background: selectedFriendIds.includes(f.id) ? '#ecfdf5' : '#fff',
                            fontSize: 11.5,
                            cursor: 'pointer'
                          }}
                        >
                          {selectedFriendIds.includes(f.id) ? '✓ Chọn nhóm' : '+ Nhóm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCreateDirect(f.id)}
                          style={{
                            padding: '4px 8px',
                            borderRadius: 8,
                            border: 'none',
                            background: '#0f766e',
                            color: '#fff',
                            fontSize: 11.5,
                            cursor: 'pointer'
                          }}
                        >
                          Chat 1-1
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 10 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Hoặc tạo Nhóm chat mới:</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  value={groupNameInput}
                  onChange={(e) => setGroupNameInput(e.target.value)}
                  placeholder="Tên nhóm..."
                  style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                />
                <Button variant="primary" size="sm" onClick={() => void handleCreateGroup()}>
                  Tạo nhóm
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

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
