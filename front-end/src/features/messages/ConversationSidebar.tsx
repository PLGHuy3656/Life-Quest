import { BellOff, Lock, MessageCircle, MessageSquarePlus, Search, Users, X } from 'lucide-react'
import { Chip } from '@/components/ui/Chip'
import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import type { AcceptedFriendRecord } from '@/services/api/friendsApi'
import type { Conversation, ConversationFilter } from './messengerTypes'
import styles from './MessagesPage.module.css'

export interface ConversationSidebarProps {
  conversations: Conversation[]
  selectedId: string | null
  searchQuery: string
  filter: ConversationFilter
  onSearchChange: (q: string) => void
  onFilterChange: (f: ConversationFilter) => void
  onSelectConversation: (id: string) => void
  onNewConversationHint: () => void
  live?: boolean
  friends?: AcceptedFriendRecord[]
  onSelectFriend?: (friendId: string) => void
}

function getFriendInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

const FILTER_OPTIONS: readonly { id: ConversationFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'DIRECT', label: 'Cá nhân' },
  { id: 'GROUP', label: 'Nhóm' }
]

export function ConversationSidebar({
  conversations,
  selectedId,
  searchQuery,
  filter,
  onSearchChange,
  onFilterChange,
  onSelectConversation,
  onNewConversationHint,
  live = false,
  friends = [],
  onSelectFriend
}: ConversationSidebarProps) {
  const trimmedSearch = searchQuery.trim().toLowerCase()
  const matchingFriends = live && trimmedSearch.length > 0
    ? friends.filter((friend) => {
        const display = (friend.profile?.displayName || '').toLowerCase()
        return display.includes(trimmedSearch) || friend.username.toLowerCase().includes(trimmedSearch)
      })
    : []
  return (
    <aside
      className={styles.sidebar}
      aria-label="Danh sách cuộc trò chuyện"
      data-testid="messenger-sidebar"
    >
      <div className={styles.sidebarHeader}>
        <div className={styles.sidebarTitleRow}>
          <h1 className={styles.sidebarHeading}>Tin nhắn</h1>
          {!live && <Chip tone="reward">PREVIEW</Chip>}
        </div>

        <button
          type="button"
          className={styles.newChatBtn}
          onClick={onNewConversationHint}
          aria-label={live ? 'Tạo nhóm trò chuyện mới' : 'Tạo cuộc trò chuyện mới (Chờ Backend API)'}
          title={live ? 'Tạo nhóm trò chuyện mới' : 'Tạo nhóm / trò chuyện mới (FE-06B • Chờ Backend API)'}
          data-testid="messenger-new-chat-btn"
        >
          <MessageSquarePlus size={15} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.searchWrap}>
        <Search size={14} className={styles.searchIcon} aria-hidden="true" />
        <input
          type="search"
          className={styles.searchInput}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm bạn bè hoặc nhóm..."
          aria-label="Tìm kiếm cuộc trò chuyện"
          data-testid="messenger-search-input"
        />
        {searchQuery && (
          <button
            type="button"
            className={styles.searchClearBtn}
            onClick={() => onSearchChange('')}
            aria-label="Xóa từ khóa tìm kiếm"
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        className={styles.filterBar}
        role="tablist"
        aria-label="Lọc danh sách hội thoại"
        data-testid="messenger-filter-bar"
      >
        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`${styles.filterPill} ${active ? styles.filterPillActive : ''}`.trim()}
              onClick={() => onFilterChange(opt.id)}
              data-testid={`messenger-filter-${opt.id.toLowerCase()}`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>

      <div className={styles.conversationList} role="list" data-testid="messenger-conversation-list">
        {live && trimmedSearch.length > 0 && (
          <div
            style={{
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: '#667085',
              padding: '4px 10px 2px',
            }}
            data-testid="messenger-search-section-conversations"
          >
            Hội thoại ({conversations.length})
          </div>
        )}
        {conversations.length === 0 ? (
          <div className={styles.sidebarEmpty} data-testid="messenger-search-empty">
            <Search size={20} aria-hidden="true" />
            <p>Không tìm thấy hội thoại phù hợp.</p>
            {(!live || matchingFriends.length === 0) && (searchQuery || filter !== 'ALL') && (
              <button
                type="button"
                className={styles.inlineLinkBtn}
                onClick={() => {
                  onSearchChange('')
                  onFilterChange('ALL')
                }}
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        ) : (
          conversations.map((conv) => {
            const isSelected = conv.id === selectedId
            const isUnread = conv.unreadCount > 0
            return (
              <button
                key={conv.id}
                type="button"
                role="listitem"
                aria-current={isSelected ? 'true' : undefined}
                className={`${styles.convItem} ${isSelected ? styles.convItemSelected : ''} ${isUnread ? styles.convItemUnread : ''} ${conv.muted ? styles.convItemMuted : ''}`.trim()}
                onClick={() => onSelectConversation(conv.id)}
                data-testid={`messenger-conv-item-${conv.id}`}
                data-conv-type={conv.type}
              >
                <span className={styles.avatarWrap} aria-hidden="true">
                  {conv.type === 'GROUP' && conv.groupBadges ? (
                    <span className={styles.groupAvatar}>
                      <span className={`${styles.groupAvatarPrimary} ${styles[`tone_${conv.avatarTone}`]}`}>
                        {conv.groupBadges[0]}
                      </span>
                      <span className={styles.groupAvatarSecondary}>{conv.groupBadges[1]}</span>
                    </span>
                  ) : (
                    <span className={`${styles.avatarCircle} ${styles[`tone_${conv.avatarTone}`]}`}>
                      {conv.avatarInitials}
                    </span>
                  )}
                </span>

                <span className={styles.convBody}>
                  <span className={styles.convTopRow}>
                    <span className={styles.convTitleWrap}>
                      {conv.type === 'GROUP' && (
                        <Users size={12} className={styles.groupTitleIcon} aria-hidden="true" />
                      )}
                      <span className={styles.convTitle}>{conv.title}</span>
                    </span>
                    <span className={styles.convTime}>{conv.lastActivityLabel}</span>
                  </span>

                  <span className={styles.convBottomRow}>
                    <span className={styles.convPreview}>{conv.lastMessagePreview}</span>
                    <span className={styles.convBadges}>
                      {conv.muted && (
                        <BellOff
                          size={12}
                          className={styles.mutedIcon}
                          aria-label="Đã tắt thông báo"
                        />
                      )}
                      {isUnread && (
                        <span
                          className={styles.unreadBadge}
                          aria-label={`${conv.unreadCount} tin nhắn chưa đọc`}
                        >
                          {conv.unreadCount}
                        </span>
                      )}
                    </span>
                  </span>
                </span>
              </button>
            )
          })
        )}

        {live && trimmedSearch.length > 0 && (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #f0e9dd' }} data-testid="messenger-search-friends">
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: '#168c78',
                padding: '2px 10px 6px',
              }}
            >
              Bạn bè ({matchingFriends.length})
            </div>
            {matchingFriends.length === 0 ? (
              <p
                style={{ margin: '4px 10px 10px', fontSize: 12.5, color: '#667085' }}
                data-testid="messenger-search-friends-empty"
              >
                Không tìm thấy bạn bè phù hợp.
              </p>
            ) : (
              matchingFriends.map((friend) => {
                const name = friend.profile?.displayName?.trim() || friend.username
                return (
                  <button
                    key={friend.friendId}
                    type="button"
                    role="listitem"
                    className={styles.convItem}
                    onClick={() => onSelectFriend?.(friend.friendId)}
                    data-testid={`messenger-search-friend-${friend.friendId}`}
                  >
                    <span
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: '50%',
                        overflow: 'hidden',
                        display: 'grid',
                        placeItems: 'center',
                        background: '#168c78',
                        color: '#ffffff',
                        fontSize: 13,
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                      aria-hidden="true"
                    >
                      <PrivateAvatar pointer={friend.profile?.avatarUrl} initials={getFriendInitials(name)} />
                    </span>
                    <span className={styles.convBody}>
                      <span className={styles.convTopRow}>
                        <span className={styles.convTitle}>{name}</span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            fontSize: 11,
                            fontWeight: 700,
                            color: '#168c78',
                          }}
                        >
                          <MessageCircle size={11} aria-hidden="true" />
                          Nhắn tin
                        </span>
                      </span>
                      <span className={styles.convBottomRow}>
                        <span className={styles.convPreview}>@{friend.username}</span>
                      </span>
                    </span>
                  </button>
                )
              })
            )}
          </div>
        )}
      </div>

      <div className={styles.sidebarFooterNote} role="note">
        <Lock size={12} aria-hidden="true" />
        <span>{live ? 'Tin nhắn riêng tư • LifeQuest' : 'Chế độ xem trước cục bộ • Chờ Messaging API'}</span>
      </div>
    </aside>
  )
}
