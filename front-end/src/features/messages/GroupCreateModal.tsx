import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, Search, Users, X } from 'lucide-react'
import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import type { AcceptedFriendRecord } from '@/services/api/friendsApi'
import { messagesApi } from '@/services/api/messagesApi'

export interface GroupCreateModalProps {
  friends: AcceptedFriendRecord[]
  loadingFriends?: boolean
  onClose: () => void
  onCreated: (conversationId: string) => Promise<void> | void
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function GroupCreateModal({
  friends,
  loadingFriends = false,
  onClose,
  onCreated,
}: GroupCreateModalProps) {
  const [groupName, setGroupName] = useState('')
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const filteredFriends = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return friends
    return friends.filter((f) => {
      const display = (f.profile?.displayName || '').toLowerCase()
      return display.includes(q) || f.username.toLowerCase().includes(q)
    })
  }, [friends, search])

  const selectedFriends = useMemo(
    () => friends.filter((f) => selectedIds.includes(f.friendId)),
    [friends, selectedIds]
  )

  const toggleFriend = (friendId: string) => {
    setError(null)
    setSelectedIds((prev) =>
      prev.includes(friendId) ? prev.filter((id) => id !== friendId) : [...prev, friendId]
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmedName = groupName.trim()
    if (trimmedName.length < 2) {
      setError('Tên nhóm phải có ít nhất 2 ký tự.')
      return
    }
    if (selectedIds.length === 0) {
      setError('Vui lòng chọn ít nhất 1 người bạn để gửi lời mời vào nhóm.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { conversation } = await messagesApi.createGroupConversation({
        name: trimmedName,
        memberIds: selectedIds,
      })
      await onCreated(conversation.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo nhóm hoặc gửi lời mời.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tạo nhóm trò chuyện mới"
      data-testid="group-create-modal"
      onClick={() => {
        if (!busy) onClose()
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(15, 23, 42, 0.56)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(480px, 100%)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          background: '#fffdf9',
          border: '1px solid #eadfce',
          borderRadius: 20,
          boxShadow: '0 24px 56px rgba(22, 50, 74, 0.24)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid #f0e6d6',
            background: '#faf6ef',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                background: '#e6f6f2',
                color: '#168c78',
                display: 'grid',
                placeItems: 'center',
              }}
              aria-hidden="true"
            >
              <Users size={16} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#16324a' }}>
                Tạo nhóm trò chuyện mới
              </h2>
              <p style={{ margin: 0, fontSize: 12, color: '#667085' }}>
                Bạn bè được chọn sẽ nhận lời mời tham gia nhóm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Đóng cửa sổ tạo nhóm"
            data-testid="group-create-close-btn"
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              border: '1px solid #e5dac7',
              background: '#ffffff',
              color: '#475467',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </header>

        {/* Body */}
        <div
          style={{
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            overflowY: 'auto',
          }}
        >
          {/* Group Name */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              htmlFor="lq-group-name-input"
              style={{ fontSize: 13, fontWeight: 700, color: '#16324a' }}
            >
              Tên nhóm <span style={{ color: '#e05528' }}>*</span>
            </label>
            <input
              id="lq-group-name-input"
              type="text"
              value={groupName}
              onChange={(e) => {
                setGroupName(e.target.value)
                setError(null)
              }}
              placeholder="Ví dụ: Nhóm học IELTS 2026, Đồng đội chạy bộ..."
              maxLength={80}
              disabled={busy}
              data-testid="group-create-name-input"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 13px',
                borderRadius: 12,
                border: '1px solid #dfd3c0',
                background: '#ffffff',
                fontSize: 13.5,
                color: '#16324a',
                fontFamily: 'inherit',
              }}
            />
          </div>

          {/* Selected Members Chips */}
          {selectedFriends.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span
                style={{ fontSize: 12, fontWeight: 700, color: '#168c78' }}
                data-testid="group-create-selected-count"
              >
                Đã chọn {selectedFriends.length} bạn bè để mời
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {selectedFriends.map((friend) => {
                  const name = friend.profile?.displayName?.trim() || friend.username
                  return (
                    <span
                      key={friend.friendId}
                      data-testid={`group-selected-chip-${friend.friendId}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 9px 4px 6px',
                        borderRadius: 999,
                        background: '#e6f6f2',
                        color: '#0f6b5b',
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          overflow: 'hidden',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: '#168c78',
                          color: '#fff',
                          fontSize: 10,
                        }}
                      >
                        <PrivateAvatar
                          pointer={friend.profile?.avatarUrl}
                          initials={getInitials(name)}
                        />
                      </span>
                      <span>{name}</span>
                      <button
                        type="button"
                        onClick={() => toggleFriend(friend.friendId)}
                        aria-label={`Bỏ chọn ${name}`}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: '#0f6b5b',
                          padding: 0,
                          display: 'grid',
                          placeItems: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  )
                })}
              </div>
            </div>
          )}

          {/* Friend Search */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label
              htmlFor="lq-group-friend-search"
              style={{ fontSize: 13, fontWeight: 700, color: '#16324a' }}
            >
              Mời bạn bè ({friends.length})
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#667085',
                }}
              />
              <input
                id="lq-group-friend-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên hoặc @username..."
                data-testid="group-create-friend-search"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '9px 12px 9px 34px',
                  borderRadius: 12,
                  border: '1px solid #dfd3c0',
                  background: '#faf7f2',
                  fontSize: 13,
                  color: '#16324a',
                  fontFamily: 'inherit',
                }}
              />
            </div>
          </div>

          {/* Selectable Friend List */}
          <div
            data-testid="group-create-friend-list"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              maxHeight: 220,
              overflowY: 'auto',
              paddingRight: 2,
            }}
          >
            {loadingFriends ? (
              <p style={{ margin: '8px 0', fontSize: 13, color: '#667085' }}>
                Đang tải danh sách bạn bè...
              </p>
            ) : filteredFriends.length === 0 ? (
              <div
                style={{
                  padding: '16px 12px',
                  borderRadius: 12,
                  border: '1px dashed #dfd3c0',
                  background: '#faf6ef',
                  textAlign: 'center',
                  fontSize: 13,
                  color: '#667085',
                }}
              >
                {friends.length === 0
                  ? 'Bạn chưa có bạn bè nào. Hãy kết bạn trong trang Bạn bè trước nhé.'
                  : 'Không tìm thấy bạn bè phù hợp.'}
              </div>
            ) : (
              filteredFriends.map((friend) => {
                const name = friend.profile?.displayName?.trim() || friend.username
                const checked = selectedIds.includes(friend.friendId)
                return (
                  <button
                    key={friend.friendId}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleFriend(friend.friendId)}
                    data-testid={`group-friend-option-${friend.friendId}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      width: '100%',
                      padding: '8px 11px',
                      borderRadius: 12,
                      border: checked ? '1.5px solid #168c78' : '1px solid #eadfce',
                      background: checked ? '#f0fbf8' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <span
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: '50%',
                          overflow: 'hidden',
                          display: 'grid',
                          placeItems: 'center',
                          background: '#16324a',
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        <PrivateAvatar
                          pointer={friend.profile?.avatarUrl}
                          initials={getInitials(name)}
                        />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 13.5,
                            fontWeight: 700,
                            color: '#16324a',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {name}
                        </div>
                        <div style={{ fontSize: 12, color: '#667085' }}>@{friend.username}</div>
                      </div>
                    </div>

                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 7,
                        border: checked ? 'none' : '1.5px solid #cbd5e1',
                        background: checked ? '#168c78' : '#ffffff',
                        color: '#ffffff',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                      aria-hidden="true"
                    >
                      {checked && <Check size={14} />}
                    </span>
                  </button>
                )
              })
            )}
          </div>

          {error && (
            <div
              role="alert"
              data-testid="group-create-error"
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: '#fff1ed',
                border: '1px solid #f4c1b3',
                color: '#b42318',
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 8,
            padding: '12px 18px',
            borderTop: '1px solid #f0e6d6',
            background: '#faf6ef',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            data-testid="group-create-cancel-btn"
            style={{
              padding: '8px 16px',
              borderRadius: 12,
              border: '1px solid #dfd3c0',
              background: '#ffffff',
              color: '#475467',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy || groupName.trim().length < 2 || selectedIds.length === 0}
            data-testid="group-create-submit-btn"
            style={{
              padding: '8px 18px',
              borderRadius: 12,
              border: 'none',
              background:
                busy || groupName.trim().length < 2 || selectedIds.length === 0
                  ? '#d5cab8'
                  : '#f26b3a',
              color: '#ffffff',
              fontSize: 13,
              fontWeight: 700,
              cursor:
                busy || groupName.trim().length < 2 || selectedIds.length === 0
                  ? 'not-allowed'
                  : 'pointer',
            }}
          >
            {busy ? 'Đang tạo nhóm...' : `Tạo nhóm & Gửi lời mời (${selectedIds.length})`}
          </button>
        </footer>
      </form>
    </div>
  )
}
