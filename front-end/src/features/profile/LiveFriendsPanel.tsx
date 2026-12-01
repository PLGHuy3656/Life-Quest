import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import { getAvatarInitials } from '@/stores/profileAvatarPreview'
import { useEffect, useState } from 'react'
import {
  Ban,
  Check,
  Hand,
  Search,
  UserMinus,
  UserPlus,
  Users,
  X
} from 'lucide-react'
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import {
  useFriendMutations,
  useFriendRequestsQuery,
  useFriendSearchQuery,
  useFriendsQuery
} from '@/hooks/useFriendsData'
import profileStyles from './ProfilePage.module.css'
import styles from './LiveFriendsPanel.module.css'

export function LiveFriendsPanel() {
  const [tab, setTab] = useState<'friends' | 'requests'>('friends')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const friendsQuery = useFriendsQuery()
  const incomingQuery = useFriendRequestsQuery('incoming')
  const outgoingQuery = useFriendRequestsQuery('outgoing')
  const searchQuery = useFriendSearchQuery(debouncedQuery)
  const mutations = useFriendMutations()

  const friends = friendsQuery.data ?? []
  const incoming = incomingQuery.data ?? []
  const outgoing = outgoingQuery.data ?? []
  const searchResults = searchQuery.data ?? []

  const runAction = async (fn: () => Promise<unknown>, okText: string) => {
    setFeedback(null)
    try {
      await fn()
      setFeedback({ kind: 'ok', text: okText })
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Thao tác thất bại. Vui lòng thử lại.'
      })
    }
  }

  return (
    <aside className={profileStyles.sideCol} aria-label="Kết nối bạn bè" data-testid="live-friends-panel">
      {/* Card 1: Friends & Requests */}
      <div className={profileStyles.sideCard}>
        <div className={profileStyles.followTabs} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'friends'}
            className={`${profileStyles.followTab} ${tab === 'friends' ? profileStyles.followTabActive : ''}`.trim()}
            onClick={() => setTab('friends')}
            data-testid="friends-tab-list"
          >
            Bạn bè ({friends.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'requests'}
            className={`${profileStyles.followTab} ${tab === 'requests' ? profileStyles.followTabActive : ''}`.trim()}
            onClick={() => setTab('requests')}
            data-testid="friends-tab-requests"
          >
            Lời mời ({incoming.length})
          </button>
        </div>

        {tab === 'friends' ? (
          <div className={styles.list} data-testid="friends-list-panel">
            {friendsQuery.isLoading ? (
              <LoadingSkeleton height={88} />
            ) : friendsQuery.isError ? (
              <ErrorBanner error={friendsQuery.error} onRetry={() => void friendsQuery.refetch()} />
            ) : friends.length === 0 ? (
              <div className={profileStyles.followEmpty}>
                <span className={profileStyles.followEmptyIcon} aria-hidden="true">
                  <Users size={24} />
                </span>
                <p className={profileStyles.followEmptyText}>
                  Chưa có bạn bè nào. Hãy tìm theo @username ở bên dưới để kết nối nhé!
                </p>
              </div>
            ) : (
              friends.map((f) => {
                const name = f.profile?.displayName?.trim() || f.username
                return (
                  <div
                    key={f.friendshipId}
                    className={styles.row}
                    data-testid="accepted-friend-row"
                    data-friend-id={f.friendId}
                  >
                    <FriendPhoto pointer={f.profile?.avatarUrl} name={name} />
                    <div className={styles.identity}>
                      <span className={styles.name}>{name}</span>
                      <span className={styles.sub}>
                        @{f.username} · Lv.{f.level}
                      </span>
                    </div>
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() =>
                          void runAction(
                            () => mutations.sendPoke.mutateAsync(f.friendId),
                            `Đã gửi Poke nhắc nhở tới @${f.username}!`
                          )
                        }
                        disabled={mutations.sendPoke.isPending}
                        title="Gửi Poke nhắc nhở (cooldown 60 phút)"
                        data-testid="friend-poke-btn"
                      >
                        <Hand size={13} aria-hidden="true" />
                        <span>Poke</span>
                      </button>
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() =>
                          void runAction(
                            () => mutations.removeFriend.mutateAsync(f.friendId),
                            `Đã hủy kết bạn với @${f.username}.`
                          )
                        }
                        disabled={mutations.removeFriend.isPending}
                        aria-label={`Hủy kết bạn với ${f.username}`}
                        data-testid="friend-remove-btn"
                      >
                        <UserMinus size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnDanger}`}
                        onClick={() =>
                          void runAction(
                            () => mutations.blockUser.mutateAsync(f.friendId),
                            `Đã chặn @${f.username}.`
                          )
                        }
                        disabled={mutations.blockUser.isPending}
                        aria-label={`Chặn ${f.username}`}
                        data-testid="friend-block-btn"
                      >
                        <Ban size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        ) : (
          <div className={styles.list} data-testid="friend-requests-panel">
            <p className={styles.subHeading}>Lời mời đến ({incoming.length})</p>
            {incomingQuery.isLoading ? (
              <LoadingSkeleton height={56} />
            ) : incoming.length === 0 ? (
              <span className={styles.sub}>Không có lời mời kết bạn nào đang chờ.</span>
            ) : (
              incoming.map((req) => {
                const name = req.requester.profile?.displayName?.trim() || req.requester.username
                return (
                  <div
                    key={req.id}
                    className={styles.row}
                    data-testid="incoming-request-row"
                    data-request-id={req.id}
                  >
                    <div className={styles.identity}>
                      <span className={styles.name}>{name}</span>
                      <span className={styles.sub}>@{req.requester.username}</span>
                    </div>
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnPrimary}`}
                        onClick={() =>
                          void runAction(
                            () => mutations.acceptRequest.mutateAsync(req.id),
                            `Đã chấp nhận lời mời kết bạn từ @${req.requester.username}!`
                          )
                        }
                        disabled={mutations.acceptRequest.isPending}
                        data-testid="request-accept-btn"
                      >
                        <Check size={13} aria-hidden="true" />
                        <span>Chấp nhận</span>
                      </button>
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() =>
                          void runAction(
                            () => mutations.rejectRequest.mutateAsync(req.id),
                            `Đã từ chối lời mời từ @${req.requester.username}.`
                          )
                        }
                        disabled={mutations.rejectRequest.isPending}
                        aria-label="Từ chối"
                        data-testid="request-reject-btn"
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )
              })
            )}

            <p className={styles.subHeading}>Đã gửi ({outgoing.length})</p>
            {outgoing.length === 0 ? (
              <span className={styles.sub}>Chưa có lời mời gửi đi nào đang chờ.</span>
            ) : (
              outgoing.map((req) => {
                const name = req.receiver.profile?.displayName?.trim() || req.receiver.username
                return (
                  <div key={req.id} className={styles.row} data-testid="outgoing-request-row">
                    <div className={styles.identity}>
                      <span className={styles.name}>{name}</span>
                      <span className={styles.sub}>@{req.receiver.username}</span>
                    </div>
                    <span className={styles.badge}>Đang chờ</span>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>

      {/* Card 2: User Discovery Search */}
      <div className={profileStyles.sideCard}>
        <div className={profileStyles.friendsCardInner}>
          <h2 className={profileStyles.friendsHeading}>Tìm bạn bè</h2>

          <label className={styles.searchWrap}>
            <Search size={15} color="#667085" aria-hidden="true" />
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Tìm theo @username hoặc tên..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Tìm bạn bè theo username hoặc tên hiển thị"
              data-testid="friend-search-input"
            />
          </label>

          {feedback && (
            <p
              className={feedback.kind === 'err' ? styles.feedbackErr : styles.feedbackOk}
              role={feedback.kind === 'err' ? 'alert' : 'status'}
              data-testid="friends-feedback"
            >
              {feedback.text}
            </p>
          )}

          {debouncedQuery.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="friend-search-results">
              {searchQuery.isLoading ? (
                <LoadingSkeleton height={48} />
              ) : searchQuery.isError ? (
                <ErrorBanner error={searchQuery.error} onRetry={() => void searchQuery.refetch()} />
              ) : searchResults.length === 0 ? (
                <span className={styles.sub} data-testid="friend-search-empty">
                  Không tìm thấy người dùng phù hợp với “{debouncedQuery}”.
                </span>
              ) : (
                searchResults.map((u) => {
                  const name = u.profile?.displayName?.trim() || u.username
                  const status = u.relationshipStatus ?? 'NONE'
                  return (
                    <div
                      key={u.id}
                      className={styles.row}
                      data-testid="friend-search-item"
                      data-user-id={u.id}
                    >
                      <div className={styles.identity}>
                        <span className={styles.name}>{name}</span>
                        <span className={styles.sub}>
                          @{u.username} · Lv.{u.gamification?.level ?? 1}
                        </span>
                      </div>
                      <div className={styles.actions}>
                        {status === 'ACCEPTED' ? (
                          <span className={styles.badge}>Bạn bè</span>
                        ) : status === 'PENDING_OUTGOING' ? (
                          <span className={styles.badge}>Đã gửi</span>
                        ) : status === 'PENDING_INCOMING' && u.friendshipId ? (
                          <button
                            type="button"
                            className={`${styles.btn} ${styles.btnPrimary}`}
                            onClick={() =>
                              void runAction(
                                () => mutations.acceptRequest.mutateAsync(u.friendshipId!),
                                `Đã chấp nhận lời mời từ @${u.username}!`
                              )
                            }
                            data-testid="search-accept-btn"
                          >
                            Chấp nhận
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={`${styles.btn} ${styles.btnPrimary}`}
                            onClick={() =>
                              void runAction(
                                () => mutations.sendRequest.mutateAsync(u.id),
                                `Đã gửi lời mời kết bạn tới @${u.username}!`
                              )
                            }
                            disabled={mutations.sendRequest.isPending}
                            data-testid="search-add-friend-btn"
                          >
                            <UserPlus size={13} aria-hidden="true" />
                            <span>Kết bạn</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}

function FriendPhoto({ pointer, name }: { pointer: string | null | undefined; name: string }) {
  return (
    <span aria-hidden="true" style={{ width: 32, height: 32, flexShrink: 0, borderRadius: '50%', overflow: 'hidden', display: 'inline-grid', placeItems: 'center', background: '#EFE7D7' }}>
      <PrivateAvatar pointer={pointer} initials={getAvatarInitials(name)} />
    </span>
  )
}
