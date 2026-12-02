import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Crown,
  Image as ImageIcon,
  LogOut,
  Pencil,
  Search,
  Share2,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import type { AcceptedFriendRecord } from '@/services/api/friendsApi'
import {
  messagesApi,
  type ChatMessageDto,
  type ConversationSharedMediaDto,
  type GroupInvitationDto,
} from '@/services/api/messagesApi'
import { loadMessageImageUrl, refreshConversations } from './liveMessenger'
import { LiveSocialStreakPanel } from './LiveSocialStreakBadge'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import type { ChatImageItem, Conversation } from './messengerTypes'
import styles from './MessagesPage.module.css'

export interface LiveConversationDetailsPanelProps {
  conversation: Conversation
  currentUserId: string
  friends: AcceptedFriendRecord[]
  outgoingInvitations: GroupInvitationDto[]
  onClose: () => void
  onOpenImage: (images: ChatImageItem[], index: number) => void
  onNavigate: (route: string) => void
  onJumpToMessage: (messageId: string) => void
  onRefreshInvitations: () => Promise<void> | void
  onFeedback: (msg: string) => void
  onOpenShareActivity?: () => void
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function HighlightedSnippet({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  if (!q) return <>{text}</>
  const parts = text.split(new RegExp(`(${escapeRegExp(q)})`, 'gi'))
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={idx}
            style={{
              background: '#ffe6c7',
              color: '#16324a',
              borderRadius: 4,
              padding: '0 2px',
              fontWeight: 800,
            }}
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  )
}

function SharedPostThumb({ url }: { url: string }) {
  const src = usePrivatePhoto(url)
  if (!src) return null
  return (
    <img
      src={src}
      alt="Ảnh bài viết chia sẻ"
      style={{
        width: 40,
        height: 40,
        borderRadius: 8,
        objectFit: 'cover',
        flexShrink: 0,
        border: '1px solid #e5dac7',
      }}
    />
  )
}

export function LiveConversationDetailsPanel({
  conversation,
  currentUserId,
  friends,
  outgoingInvitations,
  onClose,
  onOpenImage,
  onNavigate,
  onJumpToMessage,
  onRefreshInvitations,
  onFeedback,
  onOpenShareActivity,
}: LiveConversationDetailsPanelProps) {
  const isGroup = conversation.type === 'GROUP'
  const myMember = conversation.members.find((m) => m.id === currentUserId)
  const myRole = myMember?.role ?? 'MEMBER'
  const peerMember = !isGroup ? conversation.members.find((m) => m.id !== currentUserId) : undefined

  // Rename state
  const [editingName, setEditingName] = useState(false)
  const [groupNameInput, setGroupNameInput] = useState(conversation.title)
  const [busyAction, setBusyAction] = useState<string | null>(null)

  // Invite search state
  const [inviteSearch, setInviteSearch] = useState('')

  // Confirm destructive action inline (no raw browser confirm dialogs)
  const [confirmAction, setConfirmAction] = useState<{
    key: string
    label: string
    run: () => Promise<void>
  } | null>(null)

  // Server-backed Message Search (UAT-10)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchSubmittedQuery, setSearchSubmittedQuery] = useState('')
  const [searchResults, setSearchResults] = useState<ChatMessageDto[]>([])
  const [searchTotal, setSearchTotal] = useState(0)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  // Server-backed Shared Media & Shared Posts (UAT-07)
  const [sharedMedia, setSharedMedia] = useState<ConversationSharedMediaDto | null>(null)
  const [resolvedImages, setResolvedImages] = useState<ChatImageItem[]>([])
  const [loadingMedia, setLoadingMedia] = useState(false)

  useEffect(() => {
    setGroupNameInput(conversation.title)
    setEditingName(false)
    setConfirmAction(null)
    setSearchTerm('')
    setSearchSubmittedQuery('')
    setSearchResults([])
    setSearchTotal(0)
    setSearchError(null)
  }, [conversation.id, conversation.title])

  // Load authorized shared media & shared posts
  useEffect(() => {
    let active = true
    const createdUrls: string[] = []
    setLoadingMedia(true)
    messagesApi
      .getSharedMedia(conversation.id)
      .then(async (data) => {
        if (!active) return
        setSharedMedia(data)
        const imgs: ChatImageItem[] = []
        for (const item of data.images) {
          try {
            const src = await loadMessageImageUrl(item.mediaId)
            if (!active) {
              URL.revokeObjectURL(src)
              return
            }
            createdUrls.push(src)
            imgs.push({ id: item.id, src, alt: 'Ảnh đã chia sẻ' })
          } catch {
            // Skip revoked or unavailable attachments cleanly
          }
        }
        if (active) setResolvedImages(imgs)
      })
      .catch(() => {
        if (active) {
          setSharedMedia({ images: [], sharedPosts: [] })
          setResolvedImages([])
        }
      })
      .finally(() => {
        if (active) setLoadingMedia(false)
      })

    return () => {
      active = false
      createdUrls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [conversation.id])

  const invitableFriends = useMemo(() => {
    const memberIds = new Set(conversation.members.map((m) => m.id))
    const pendingIds = new Set(outgoingInvitations.map((inv) => inv.recipientId))
    const q = inviteSearch.trim().toLowerCase()
    return friends.filter((f) => {
      if (memberIds.has(f.friendId) || pendingIds.has(f.friendId)) return false
      if (!q) return true
      const display = (f.profile?.displayName || '').toLowerCase()
      return display.includes(q) || f.username.toLowerCase().includes(q)
    })
  }, [conversation.members, friends, inviteSearch, outgoingInvitations])

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const q = searchTerm.trim()
    if (!q) {
      setSearchSubmittedQuery('')
      setSearchResults([])
      setSearchTotal(0)
      return
    }
    setSearching(true)
    setSearchError(null)
    setSearchSubmittedQuery(q)
    try {
      const res = await messagesApi.searchMessages(conversation.id, { q, limit: 20 })
      setSearchResults(res.data)
      setSearchTotal(res.data.length)
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Không thể tìm kiếm tin nhắn.')
    } finally {
      setSearching(false)
    }
  }

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = groupNameInput.trim()
    if (trimmed.length < 2) {
      onFeedback('Tên nhóm phải có ít nhất 2 ký tự.')
      return
    }
    setBusyAction('rename')
    try {
      await messagesApi.manageGroup(conversation.id, { type: 'rename', name: trimmed })
      await refreshConversations()
      setEditingName(false)
      onFeedback('Đã đổi tên nhóm thành công.')
    } catch {
      onFeedback('Không thể đổi tên nhóm.')
    } finally {
      setBusyAction(null)
    }
  }

  const getMemberName = (senderId: string) =>
    conversation.members.find((m) => m.id === senderId)?.name || 'Thành viên'

  return (
    <aside
      className={styles.detailsPanel}
      aria-label="Chi tiết cuộc trò chuyện"
      data-testid="messenger-details-panel"
      data-details-mode={isGroup ? 'group' : 'direct'}
    >
      <div className={styles.detailsTopBar}>
        <h2 className={styles.detailsHeading}>
          {isGroup ? 'Thông tin nhóm' : 'Chi tiết hội thoại'}
        </h2>
        <button
          type="button"
          className={styles.iconActionBtn}
          onClick={onClose}
          aria-label="Đóng bảng chi tiết"
          data-testid="messenger-close-details-btn"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.detailsScroll}>
        {/* 0. Automatic Social Streak Panel (INT-01I) */}
        {conversation.socialStreak && (
          <div style={{ padding: '0 14px' }}>
            <LiveSocialStreakPanel
              streak={conversation.socialStreak}
              onOpenShareActivity={onOpenShareActivity}
            />
          </div>
        )}

        {/* 1. Identity Summary */}
        <div className={styles.detailsIdentity}>
          <span
            className={`${styles.avatarCircleLg} ${styles[`tone_${conversation.avatarTone}`]}`}
            aria-hidden="true"
          >
            {conversation.avatarInitials}
          </span>

          {isGroup && editingName ? (
            <form
              onSubmit={handleRenameSubmit}
              style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}
            >
              <input
                type="text"
                value={groupNameInput}
                onChange={(e) => setGroupNameInput(e.target.value)}
                maxLength={80}
                data-testid="details-group-rename-input"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '7px 10px',
                  borderRadius: 10,
                  border: '1px solid #dfd3c0',
                  fontSize: 13,
                  color: '#16324a',
                }}
              />
              <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                <button
                  type="button"
                  className={styles.detailsQuickBtn}
                  onClick={() => {
                    setEditingName(false)
                    setGroupNameInput(conversation.title)
                  }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busyAction === 'rename' || groupNameInput.trim().length < 2}
                  data-testid="details-group-rename-save-btn"
                  style={{
                    padding: '6px 12px',
                    borderRadius: 10,
                    border: 'none',
                    background: '#f26b3a',
                    color: '#fff',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Lưu tên
                </button>
              </div>
            </form>
          ) : (
            <>
              <h3 className={styles.detailsTitle} data-testid="details-conversation-title">
                {conversation.title}
              </h3>
              <p className={styles.detailsSub}>{conversation.subtitle}</p>
            </>
          )}

          <div className={styles.detailsQuickRow}>
            {!isGroup && peerMember && (
              <button
                type="button"
                className={styles.detailsQuickBtn}
                onClick={() => onNavigate(`/profile/${peerMember.id}`)}
                data-testid="details-friend-profile-btn"
              >
                <ArrowUpRight size={15} aria-hidden="true" />
                <span>Xem hồ sơ</span>
              </button>
            )}
            {isGroup && (myRole === 'OWNER' || myRole === 'ADMIN') && !editingName && (
              <button
                type="button"
                className={styles.detailsQuickBtn}
                onClick={() => setEditingName(true)}
                data-testid="details-group-rename-btn"
              >
                <Pencil size={14} aria-hidden="true" />
                <span>Đổi tên nhóm</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. Server-Backed Message Search (UAT-10) */}
        <section
          className={styles.detailsSection}
          aria-label="Tìm kiếm tin nhắn trong hội thoại"
          data-testid="details-message-search-section"
        >
          <div className={styles.detailsSecHead}>
            <Search size={14} className={styles.accentIcon} aria-hidden="true" />
            <span>Tìm kiếm tin nhắn</span>
          </div>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 6 }}>
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Nhập từ khóa..."
              aria-label="Tìm kiếm trong hội thoại"
              data-testid="details-message-search-input"
              style={{
                flex: 1,
                minWidth: 0,
                padding: '7px 10px',
                borderRadius: 10,
                border: '1px solid #dfd3c0',
                background: '#faf7f2',
                fontSize: 12.5,
                color: '#16324a',
              }}
            />
            <button
              type="submit"
              disabled={searching || !searchTerm.trim()}
              data-testid="details-message-search-submit"
              style={{
                padding: '7px 11px',
                borderRadius: 10,
                border: 'none',
                background: '#16324a',
                color: '#ffffff',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Tìm
            </button>
          </form>

          {searching && (
            <p className={styles.detailsNote} style={{ marginTop: 6 }}>
              Đang tìm kiếm...
            </p>
          )}
          {searchError && (
            <p role="alert" style={{ margin: '6px 0 0', fontSize: 12, color: '#b42318' }}>
              {searchError}
            </p>
          )}
          {!searching && searchSubmittedQuery && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }} data-testid="details-message-search-results">
              <span style={{ fontSize: 11.5, color: '#667085', fontWeight: 600 }}>
                {searchTotal > 0
                  ? `Tìm thấy ${searchTotal} tin nhắn cho "${searchSubmittedQuery}"`
                  : `Không tìm thấy tin nhắn nào khớp "${searchSubmittedQuery}"`}
              </span>
              {searchResults.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => onJumpToMessage(hit.id)}
                  data-testid={`details-search-hit-${hit.id}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    padding: '8px 10px',
                    borderRadius: 10,
                    border: '1px solid #eadfce',
                    background: '#fffdf9',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#667085' }}>
                    <strong style={{ color: '#16324a' }}>{getMemberName(hit.senderId)}</strong>
                    <span>
                      {new Date(hit.createdAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <span style={{ fontSize: 12.5, color: '#16324a', lineHeight: 1.35 }}>
                    <HighlightedSnippet text={hit.content || ''} query={searchSubmittedQuery} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 3. Group Members & Role-Gated Management */}
        {isGroup && (
          <section
            className={styles.detailsSection}
            aria-label="Thành viên nhóm"
            data-testid="details-group-members-section"
          >
            <div className={styles.detailsSecHead}>
              <Users size={14} className={styles.accentIcon} aria-hidden="true" />
              <span>Thành viên ({conversation.members.length})</span>
            </div>
            <ul className={styles.memberList}>
              {conversation.members.map((m) => {
                const isSelf = m.id === currentUserId
                const canPromoteOrTransfer = !isSelf && myRole === 'OWNER'
                const canRemove =
                  !isSelf && (myRole === 'OWNER' || (myRole === 'ADMIN' && m.role === 'MEMBER'))
                return (
                  <li
                    key={m.id}
                    className={styles.memberRow}
                    style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
                    data-testid={`details-member-${m.id}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span
                        className={`${styles.miniAvatar} ${styles[`tone_${m.tone}`]}`}
                        aria-hidden="true"
                      >
                        {m.initials}
                      </span>
                      <div className={styles.memberInfo}>
                        <span className={styles.memberName}>
                          {m.name} {isSelf ? '(Bạn)' : ''}
                        </span>
                        <span className={styles.memberTag}>{m.tagline}</span>
                      </div>
                      {m.role === 'OWNER' ? (
                        <span className={styles.ownerBadge}>Chủ nhóm</span>
                      ) : m.role === 'ADMIN' ? (
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: '#e6f6f2',
                            color: '#0f6b5b',
                          }}
                        >
                          Quản trị
                        </span>
                      ) : null}
                    </div>

                    {(canPromoteOrTransfer || canRemove) && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, paddingLeft: 36 }}>
                        {canPromoteOrTransfer && (
                          <>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={async () => {
                                setBusyAction(`role-${m.id}`)
                                try {
                                  await messagesApi.manageGroup(conversation.id, {
                                    type: 'set-role',
                                    targetUserId: m.id,
                                    role: m.role === 'ADMIN' ? 'MEMBER' : 'ADMIN',
                                  })
                                  await refreshConversations()
                                  onFeedback('Đã cập nhật vai trò thành viên.')
                                } catch {
                                  onFeedback('Không thể thay đổi vai trò.')
                                } finally {
                                  setBusyAction(null)
                                }
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: '3px 8px',
                                borderRadius: 8,
                                border: '1px solid #dfd3c0',
                                background: '#faf7f2',
                                color: '#16324a',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <Shield size={11} aria-hidden="true" />
                              <span>{m.role === 'ADMIN' ? 'Hạ quyền' : 'Quản trị viên'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() =>
                                setConfirmAction({
                                  key: `transfer-${m.id}`,
                                  label: `Chuyển quyền chủ nhóm cho ${m.name}?`,
                                  run: async () => {
                                    await messagesApi.manageGroup(conversation.id, {
                                      type: 'transfer',
                                      targetUserId: m.id,
                                    })
                                    await refreshConversations()
                                    onFeedback(`Đã chuyển quyền chủ nhóm cho ${m.name}.`)
                                  },
                                })
                              }
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: '3px 8px',
                                borderRadius: 8,
                                border: '1px solid #f0d7a7',
                                background: '#fef6e4',
                                color: '#9a6510',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <Crown size={11} aria-hidden="true" />
                              <span>Chuyển quyền</span>
                            </button>
                          </>
                        )}
                        {canRemove && (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              setConfirmAction({
                                key: `remove-${m.id}`,
                                label: `Xóa ${m.name} khỏi nhóm?`,
                                run: async () => {
                                  await messagesApi.manageGroup(conversation.id, {
                                    type: 'remove',
                                    targetUserId: m.id,
                                  })
                                  await refreshConversations()
                                  onFeedback(`Đã xóa ${m.name} khỏi nhóm.`)
                                },
                              })
                            }
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '3px 8px',
                              borderRadius: 8,
                              border: '1px solid #f4c1b3',
                              background: '#fff1ed',
                              color: '#b42318',
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <UserMinus size={11} aria-hidden="true" />
                            <span>Xóa</span>
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {/* 4. Group Invite & Pending Invitations */}
        {isGroup && (
          <section
            className={styles.detailsSection}
            aria-label="Mời bạn bè vào nhóm"
            data-testid="details-group-invite-section"
          >
            <div className={styles.detailsSecHead}>
              <UserPlus size={14} className={styles.accentIcon} aria-hidden="true" />
              <span>Mời thêm bạn bè</span>
            </div>
            <input
              type="search"
              value={inviteSearch}
              onChange={(e) => setInviteSearch(e.target.value)}
              placeholder="Tìm bạn bè để mời..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '7px 10px',
                borderRadius: 10,
                border: '1px solid #dfd3c0',
                background: '#faf7f2',
                fontSize: 12.5,
                color: '#16324a',
                marginBottom: 6,
              }}
            />
            {invitableFriends.length === 0 ? (
              <p className={styles.detailsNote}>Không còn bạn bè nào để mời.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {invitableFriends.slice(0, 6).map((friend) => {
                  const name = friend.profile?.displayName?.trim() || friend.username
                  return (
                    <div
                      key={friend.friendId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 9px',
                        borderRadius: 10,
                        border: '1px solid #eadfce',
                        background: '#ffffff',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#16324a' }}>{name}</div>
                        <div style={{ fontSize: 11, color: '#667085' }}>@{friend.username}</div>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        data-testid={`details-invite-friend-${friend.friendId}`}
                        onClick={async () => {
                          setBusyAction(`invite-${friend.friendId}`)
                          try {
                            await messagesApi.invite(conversation.id, friend.friendId)
                            await onRefreshInvitations()
                            onFeedback(`Đã gửi lời mời vào nhóm tới ${name}.`)
                          } catch {
                            onFeedback('Không thể gửi lời mời.')
                          } finally {
                            setBusyAction(null)
                          }
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 9,
                          border: 'none',
                          background: '#168c78',
                          color: '#ffffff',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Mời
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            {outgoingInvitations.length > 0 && (
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 5 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: '#667085' }}>
                  Lời mời đang chờ ({outgoingInvitations.length})
                </span>
                {outgoingInvitations.map((inv) => {
                  const friend = friends.find((f) => f.friendId === inv.recipientId)
                  const label = friend?.profile?.displayName?.trim() || friend?.username || inv.recipientId
                  return (
                    <div
                      key={inv.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 9px',
                        borderRadius: 10,
                        background: '#faf6ef',
                        border: '1px dashed #dfd3c0',
                        fontSize: 12,
                      }}
                    >
                      <span style={{ color: '#16324a', fontWeight: 600 }}>{label}</span>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={async () => {
                          setBusyAction(`cancel-${inv.id}`)
                          try {
                            await messagesApi.cancelInvitation(inv.id)
                            await onRefreshInvitations()
                            onFeedback('Đã hủy lời mời vào nhóm.')
                          } catch {
                            onFeedback('Không thể hủy lời mời.')
                          } finally {
                            setBusyAction(null)
                          }
                        }}
                        style={{
                          padding: '3px 8px',
                          borderRadius: 8,
                          border: '1px solid #f4c1b3',
                          background: '#ffffff',
                          color: '#b42318',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Hủy lời mời
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* 5. Shared Images */}
        <section className={styles.detailsSection} aria-label="Ảnh đã chia sẻ">
          <div className={styles.detailsSecHead}>
            <ImageIcon size={14} className={styles.accentIcon} aria-hidden="true" />
            <span>Ảnh chia sẻ ({resolvedImages.length})</span>
          </div>
          {loadingMedia ? (
            <p className={styles.detailsNote}>Đang tải ảnh...</p>
          ) : resolvedImages.length === 0 ? (
            <p className={styles.detailsNote}>Chưa có ảnh nào trong cuộc trò chuyện này.</p>
          ) : (
            <div className={styles.sharedMediaGrid} data-testid="messenger-shared-media-grid">
              {resolvedImages.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  className={styles.sharedMediaThumb}
                  onClick={() => onOpenImage(resolvedImages, i)}
                  aria-label="Xem ảnh chia sẻ"
                >
                  <img src={img.src} alt={img.alt} />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 6. Shared Post Links */}
        <section className={styles.detailsSection} aria-label="Bài viết đã chia sẻ">
          <div className={styles.detailsSecHead}>
            <Share2 size={14} className={styles.accentIcon} aria-hidden="true" />
            <span>Bài viết chia sẻ ({sharedMedia?.sharedPosts.length ?? 0})</span>
          </div>
          {!sharedMedia || sharedMedia.sharedPosts.length === 0 ? (
            <p className={styles.detailsNote}>Chưa có bài viết nào được chia sẻ.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {sharedMedia.sharedPosts.map((item) =>
                item.sharedPost && !item.sharedPostUnavailable ? (
                  <Link
                    key={item.messageId}
                    to={`/posts/${item.sharedPost.id}`}
                    data-testid={`details-shared-post-${item.sharedPost.id}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: '1px solid #eadfce',
                      background: '#fffdf9',
                      textDecoration: 'none',
                    }}
                  >
                    {item.sharedPost.firstMediaUrl && (
                      <SharedPostThumb url={item.sharedPost.firstMediaUrl} />
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#16324a' }}>
                        {item.sharedPost.author.displayName || item.sharedPost.author.username}
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          color: '#667085',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.sharedPost.caption || 'Xem bài viết'}
                      </span>
                    </div>
                  </Link>
                ) : (
                  <div
                    key={item.messageId}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: '1px dashed #dfd3c0',
                      background: '#faf6ef',
                      fontSize: 12,
                      color: '#667085',
                    }}
                  >
                    Bài viết không còn khả dụng.
                  </div>
                )
              )}
            </div>
          )}
        </section>

        {/* 7. Inline Confirmation Banner & Danger Zone (Group only) */}
        {confirmAction && (
          <div
            role="alertdialog"
            aria-label="Xác nhận thao tác nhóm"
            style={{
              padding: 12,
              borderRadius: 12,
              border: '1px solid #f4c1b3',
              background: '#fff1ed',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#b42318' }}>
              {confirmAction.label}
            </span>
            <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                style={{
                  padding: '5px 10px',
                  borderRadius: 8,
                  border: '1px solid #dfd3c0',
                  background: '#ffffff',
                  color: '#475467',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={async () => {
                  setBusyAction(confirmAction.key)
                  try {
                    await confirmAction.run()
                    setConfirmAction(null)
                  } catch {
                    onFeedback('Thao tác nhóm không thành công.')
                  } finally {
                    setBusyAction(null)
                  }
                }}
                style={{
                  padding: '5px 12px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#b42318',
                  color: '#ffffff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Xác nhận
              </button>
            </div>
          </div>
        )}

        {isGroup && (
          <section className={styles.detailsSection} aria-label="Hành động nhóm">
            {myRole === 'OWNER' ? (
              <button
                type="button"
                data-testid="details-group-dissolve-btn"
                onClick={() =>
                  setConfirmAction({
                    key: 'dissolve',
                    label: 'Giải tán nhóm này? Hành động này không thể hoàn tác.',
                    run: async () => {
                      await messagesApi.manageGroup(conversation.id, { type: 'dissolve' })
                      await refreshConversations()
                      onClose()
                      onFeedback('Đã giải tán nhóm.')
                    },
                  })
                }
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '9px 12px',
                  borderRadius: 12,
                  border: '1px solid #f4c1b3',
                  background: '#fff1ed',
                  color: '#b42318',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>Giải tán nhóm</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="details-group-leave-btn"
                onClick={() =>
                  setConfirmAction({
                    key: 'leave',
                    label: 'Bạn chắc chắn muốn rời khỏi nhóm này?',
                    run: async () => {
                      await messagesApi.leaveGroupConversation(conversation.id)
                      await refreshConversations()
                      onClose()
                      onFeedback('Đã rời khỏi nhóm.')
                    },
                  })
                }
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '9px 12px',
                  borderRadius: 12,
                  border: '1px solid #f4c1b3',
                  background: '#fff1ed',
                  color: '#b42318',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <LogOut size={14} aria-hidden="true" />
                <span>Rời nhóm</span>
              </button>
            )}
          </section>
        )}
      </div>
    </aside>
  )
}
