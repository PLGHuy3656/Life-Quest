import type { ChatMessageDto, ConversationDto } from '@/services/api/messagesApi'
import type { AvatarTone, ChatImageItem, ChatMessage, Conversation } from './messengerTypes'

const TONES: AvatarTone[] = ['teal', 'coral', 'navy', 'gold', 'plum']

export function pickTone(seed: string): AvatarTone {
  let sum = 0
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i)
  return TONES[sum % TONES.length]
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function formatTimeLabel(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

export function formatDateGroupLabel(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return 'Hôm nay'
  return d.toLocaleDateString('vi-VN')
}

export function mapDtoToChatMessage(dto: ChatMessageDto, currentUserId: string): ChatMessage {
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

export function mapDtoToConversation(dto: ConversationDto, currentUserId: string): Conversation {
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
