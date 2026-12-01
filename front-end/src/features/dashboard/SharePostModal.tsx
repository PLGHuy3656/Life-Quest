import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, Globe, Link2, MessageCircle, Repeat2, Search, Send, Users, X } from 'lucide-react'
import { friendsApi, type AcceptedFriendRecord } from '@/services/api/friendsApi'
import { messagesApi, type ConversationDto } from '@/services/api/messagesApi'
import { socialApi, type LiveSocialPost } from '@/services/api/socialApi'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { messengerLive } from '@/features/messages/liveMessenger'

export interface SharePostModalProps {
  post: LiveSocialPost
  onClose: () => void
  onSharedToFeed?: () => void
}

type ShareTab = 'FEED' | 'FRIEND' | 'GROUP' | 'LINK'

export function SharePostModal({ post, onClose, onSharedToFeed }: SharePostModalProps) {
  const [tab, setTab] = useState<ShareTab>('FEED')
  const [caption, setCaption] = useState('')
  const [visibility, setVisibility] = useState<'FRIENDS' | 'PUBLIC'>('FRIENDS')
  const [search, setSearch] = useState('')
  const [friends, setFriends] = useState<AcceptedFriendRecord[]>([])
  const [groups, setGroups] = useState<ConversationDto[]>([])
  const [loadingTargets, setLoadingTargets] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const postUrl = `${window.location.origin}/posts/${post.id}`
  const previewThumbSrc = usePrivatePhoto(post.media?.[0]?.contentUrl ?? null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    if (tab !== 'FRIEND' && tab !== 'GROUP') return
    let active = true
    setLoadingTargets(true)
    setErrorMsg(null)
    Promise.all([
      friendsApi.listFriends().catch(() => [] as AcceptedFriendRecord[]),
      messengerLive ? messagesApi.getConversations().catch(() => [] as ConversationDto[]) : Promise.resolve([])
    ])
      .then(([fList, convs]) => {
        if (!active) return
        setFriends(fList)
        setGroups(convs.filter((c) => c.type === 'GROUP'))
      })
      .finally(() => {
        if (active) setLoadingTargets(false)
      })
    return () => {
      active = false
    }
  }, [tab])

  const filteredFriends = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return friends
    return friends.filter((f) => {
      const name = (f.profile?.displayName || '').toLowerCase()
      return name.includes(q) || f.username.toLowerCase().includes(q)
    })
  }, [friends, search])

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return groups
    return groups.filter((g) => (g.name || 'Nhóm chat').toLowerCase().includes(q))
  }, [groups, search])

  const handleShareToFeed = async () => {
    setBusyId('feed')
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      await socialApi.sharePost(post.id, {
        caption: caption.trim() || undefined,
        visibility
      })
      setStatusMsg('Đã chia sẻ bài viết lên Bảng tin của bạn!')
      onSharedToFeed?.()
      setTimeout(() => onClose(), 700)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể chia sẻ lên Bảng tin.')
    } finally {
      setBusyId(null)
    }
  }

  const handleSendToFriend = async (friend: AcceptedFriendRecord) => {
    setBusyId(friend.friendId)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const conv = await messagesApi.createDirectConversation(friend.friendId)
      await messagesApi.sendMessage(conv.id, {
        type: 'POST_SHARE',
        sharedPostId: post.id,
        content: caption.trim() || undefined,
        clientTempId: crypto.randomUUID()
      })
      setStatusMsg(`Đã gửi bài viết cho ${friend.profile?.displayName || friend.username}!`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gửi bài viết qua Tin nhắn.')
    } finally {
      setBusyId(null)
    }
  }

  const handleSendToGroup = async (group: ConversationDto) => {
    setBusyId(group.id)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      await messagesApi.sendMessage(group.id, {
        type: 'POST_SHARE',
        sharedPostId: post.id,
        content: caption.trim() || undefined,
        clientTempId: crypto.randomUUID()
      })
      setStatusMsg(`Đã gửi bài viết vào nhóm "${group.name || 'Nhóm chat'}"!`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gửi bài viết vào nhóm.')
    } finally {
      setBusyId(null)
    }
  }

  const handleCopyLink = async () => {
    setErrorMsg(null)
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(postUrl)
      }
      setCopied(true)
      setStatusMsg('Đã sao chép liên kết bài viết!')
    } catch {
      setCopied(true)
      setStatusMsg('Đã sẵn sàng liên kết bài viết để sao chép.')
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chia sẻ bài viết"
      data-testid="share-post-modal"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(22, 50, 74, 0.48)',
        backdropFilter: 'blur(3px)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 500,
          background: '#fffdf9',
          border: '1px solid #eadfce',
          borderRadius: 20,
          boxShadow: '0 24px 56px rgba(22, 50, 74, 0.22)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid #f0e6d8',
            background: '#fbf7ef'
          }}
        >
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#16324a' }}>
            Chia sẻ bài viết
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại chia sẻ"
            data-testid="share-modal-close-btn"
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              border: '1px solid #e6dac7',
              background: '#ffffff',
              color: '#475467',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </header>

        <div
          role="tablist"
          aria-label="Đích chia sẻ"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 6,
            padding: '12px 16px 8px',
            background: '#fffdf9'
          }}
        >
          {(
            [
              { id: 'FEED', label: 'Bảng tin', icon: Repeat2 },
              { id: 'FRIEND', label: 'Bạn bè', icon: MessageCircle },
              { id: 'GROUP', label: 'Nhóm chat', icon: Users },
              { id: 'LINK', label: 'Liên kết', icon: Link2 }
            ] as const
          ).map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`share-tab-${item.id.toLowerCase()}`}
                onClick={() => {
                  setTab(item.id)
                  setErrorMsg(null)
                  setStatusMsg(null)
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  padding: '9px 6px',
                  borderRadius: 12,
                  border: active ? '1.5px solid #f26b3a' : '1px solid #eadfce',
                  background: active ? '#fff3ed' : '#fbf7ef',
                  color: active ? '#c84b1e' : '#475467',
                  fontSize: 12,
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer'
                }}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        <div style={{ padding: '12px 20px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 12,
              background: '#f8f4ec',
              border: '1px solid #ece2d3',
              fontSize: 13,
              color: '#344054'
            }}
          >
            {previewThumbSrc && (
              <img
                src={previewThumbSrc}
                alt="Ảnh xem trước bài viết"
                data-testid="share-modal-post-thumb"
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 9,
                  objectFit: 'cover',
                  flexShrink: 0,
                  border: '1px solid #e5dac7'
                }}
              />
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ color: '#16324a' }}>
                {post.user.profile?.displayName || post.user.username}
              </strong>
              <p style={{ margin: '4px 0 0', color: '#5a6b7a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {post.caption || 'Bài viết kèm hình ảnh'}
              </p>
            </div>
          </div>

          {statusMsg && (
            <div
              role="status"
              data-testid="share-modal-status"
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: '#ecfdf3',
                border: '1px solid #abefc6',
                color: '#067647',
                fontSize: 13,
                fontWeight: 600
              }}
            >
              {statusMsg}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: '#fef3f2',
                border: '1px solid #fecdca',
                color: '#b42318',
                fontSize: 13
              }}
            >
              {errorMsg}
            </div>
          )}

          {tab !== 'LINK' && (
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Thêm lời nhắn kèm theo (không bắt buộc)..."
              rows={2}
              data-testid="share-modal-caption"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid #dfd3c0',
                background: '#ffffff',
                fontFamily: 'inherit',
                fontSize: 13.5,
                color: '#16324a',
                resize: 'none'
              }}
            />
          )}

          {tab === 'FEED' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#475467' }}>Quyền xem bài chia sẻ:</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['FRIENDS', 'PUBLIC'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setVisibility(mode)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '6px 10px',
                        borderRadius: 999,
                        border: visibility === mode ? '1.5px solid #16324a' : '1px solid #dfd3c0',
                        background: visibility === mode ? '#16324a' : '#fbf7ef',
                        color: visibility === mode ? '#fffdf9' : '#475467',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {mode === 'PUBLIC' ? <Globe size={12} /> : <Users size={12} />}
                      {mode === 'PUBLIC' ? 'Công khai' : 'Bạn bè'}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={busyId === 'feed'}
                onClick={() => void handleShareToFeed()}
                data-testid="share-to-feed-submit"
                style={{
                  padding: '11px 16px',
                  borderRadius: 12,
                  border: 'none',
                  background: '#f26b3a',
                  color: '#ffffff',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: busyId ? 'wait' : 'pointer'
                }}
              >
                {busyId === 'feed' ? 'Đang chia sẻ...' : 'Chia sẻ lên Bảng tin ngay'}
              </button>
            </div>
          )}

          {(tab === 'FRIEND' || tab === 'GROUP') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ position: 'relative' }}>
                <Search
                  size={15}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#8a99a8' }}
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tab === 'FRIEND' ? 'Tìm bạn bè để gửi...' : 'Tìm nhóm chat...'}
                  data-testid="share-target-search"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '9px 12px 9px 34px',
                    borderRadius: 11,
                    border: '1px solid #dfd3c0',
                    background: '#ffffff',
                    fontSize: 13.5,
                    color: '#16324a'
                  }}
                />
              </div>

              <div
                style={{
                  maxHeight: 220,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6
                }}
              >
                {loadingTargets ? (
                  <p style={{ margin: '12px 0', textAlign: 'center', fontSize: 13, color: '#667085' }}>
                    Đang tải danh sách...
                  </p>
                ) : tab === 'FRIEND' ? (
                  filteredFriends.length === 0 ? (
                    <p style={{ margin: '12px 0', textAlign: 'center', fontSize: 13, color: '#667085' }}>
                      Không tìm thấy bạn bè phù hợp.
                    </p>
                  ) : (
                    filteredFriends.map((f) => (
                      <div
                        key={f.friendId}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 10px',
                          borderRadius: 12,
                          border: '1px solid #efe6d8',
                          background: '#fbf7ef'
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13.5, fontWeight: 700, color: '#16324a' }}>
                            {f.profile?.displayName || f.username}
                          </div>
                          <div style={{ fontSize: 12, color: '#667085' }}>@{f.username}</div>
                        </div>
                        <button
                          type="button"
                          disabled={Boolean(busyId) || !messengerLive}
                          onClick={() => void handleSendToFriend(f)}
                          data-testid={`share-send-friend-${f.friendId}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            padding: '6px 12px',
                            borderRadius: 999,
                            border: 'none',
                            background: '#16324a',
                            color: '#fffdf9',
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: busyId ? 'wait' : 'pointer'
                          }}
                        >
                          <Send size={12} />
                          {busyId === f.friendId ? 'Đang gửi...' : 'Gửi'}
                        </button>
                      </div>
                    ))
                  )
                ) : filteredGroups.length === 0 ? (
                  <p style={{ margin: '12px 0', textAlign: 'center', fontSize: 13, color: '#667085' }}>
                    Chưa có nhóm chat phù hợp.
                  </p>
                ) : (
                  filteredGroups.map((g) => (
                    <div
                      key={g.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: 12,
                        border: '1px solid #efe6d8',
                        background: '#fbf7ef'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: '#16324a' }}>
                          {g.name || 'Nhóm chat'}
                        </div>
                        <div style={{ fontSize: 12, color: '#667085' }}>{g.members.length} thành viên</div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(busyId) || !messengerLive}
                        onClick={() => void handleSendToGroup(g)}
                        data-testid={`share-send-group-${g.id}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '6px 12px',
                          borderRadius: 999,
                          border: 'none',
                          background: '#16324a',
                          color: '#fffdf9',
                          fontSize: 12.5,
                          fontWeight: 700,
                          cursor: busyId ? 'wait' : 'pointer'
                        }}
                      >
                        <Send size={12} />
                        {busyId === g.id ? 'Đang gửi...' : 'Gửi'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'LINK' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                type="text"
                readOnly
                value={postUrl}
                data-testid="share-post-link-input"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '10px 12px',
                  borderRadius: 11,
                  border: '1px solid #dfd3c0',
                  background: '#f8f4ec',
                  fontSize: 13,
                  color: '#16324a'
                }}
              />
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                data-testid="share-copy-link-btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '10px 16px',
                  borderRadius: 12,
                  border: 'none',
                  background: copied ? '#168c78' : '#16324a',
                  color: '#fffdf9',
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? 'Đã sao chép liên kết' : 'Sao chép liên kết bài viết'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
