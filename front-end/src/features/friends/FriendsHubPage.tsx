import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Check,
  Clock,
  MessageCircle,
  MoreHorizontal,
  RotateCcw,
  Search,
  ShieldOff,
  Sparkles,
  Swords,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react'
import { FoxStage } from '@/features/journal/JournalPrimitives'
import { messagesApi } from '@/services/api/messagesApi'
import {
  socialApi,
  type FriendItemDto,
  type FriendRequestDto,
  type SocialUserSummary,
} from '@/services/api/socialApi'
import { socketClient } from '@/services/socketClient'
import { useAuthStore } from '@/stores/authStore'
import {
  isGroupMemberPerson,
  useFriendsStore,
  type FriendAvatarTone,
  type FriendDirectoryPerson,
  type FriendsActionFeedback,
} from '@/stores/friendsStore'
import {
  BlockedUsersDialog,
  ChallengeInvitePreviewDialog,
  MobileFriendActionSheet,
  RelationshipConfirmDialog,
  type FriendConfirmKind,
} from './FriendDialogs'
import styles from './FriendsPage.module.css'

type FriendsRouteMode = 'friends' | 'requests' | 'suggestions'
type RequestsSubTab = 'incoming' | 'outgoing'

const AVATAR_TONES: FriendAvatarTone[] = ['teal', 'coral', 'navy', 'gold', 'plum']

function pickAvatarTone(seed: string): FriendAvatarTone {
  let sum = 0
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i)
  return AVATAR_TONES[sum % AVATAR_TONES.length]
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function mapSocialUserToDirectoryPerson(
  u: SocialUserSummary,
  relation: FriendDirectoryPerson['relation'],
  extra?: Partial<FriendDirectoryPerson>
): FriendDirectoryPerson {
  const displayName = u.profile?.displayName?.trim() || u.username || 'LifeQuest User'
  const username = u.username || 'user'
  return {
    id: u.id,
    slug: username,
    displayName,
    username,
    initials: makeInitials(displayName),
    avatarTone: pickAvatarTone(u.id),
    decorativeTitle: u.profile?.title?.trim() || 'Đồng hành LifeQuest',
    level: 1,
    relation,
    sharedGroupNames: [],
    mutualFriendsCount: 0,
    isPreviewFixture: true as const,
    ...extra,
  }
}

export function FriendsHubPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const currentUserId = useAuthStore((s) => s.user?.id ?? '')

  const mockPeople = useFriendsStore((s) => s.people)
  const dismissedSuggestionIds = useFriendsStore((s) => s.dismissedSuggestionIds)
  const networkPreviewMode = useFriendsStore((s) => s.networkPreviewMode)
  const mockFeedback = useFriendsStore((s) => s.feedback)
  const mockSendRequest = useFriendsStore((s) => s.sendRequest)
  const mockAcceptRequest = useFriendsStore((s) => s.acceptRequest)
  const mockDeclineRequest = useFriendsStore((s) => s.declineRequest)
  const mockCancelRequest = useFriendsStore((s) => s.cancelRequest)
  const mockUnfriend = useFriendsStore((s) => s.unfriend)
  const mockBlockUser = useFriendsStore((s) => s.blockUser)
  const unblockUser = useFriendsStore((s) => s.unblockUser)
  const dismissSuggestion = useFriendsStore((s) => s.dismissSuggestion)
  const restoreSuggestions = useFriendsStore((s) => s.restoreSuggestions)
  const setNetworkPreviewMode = useFriendsStore((s) => s.setNetworkPreviewMode)
  const mockClearFeedback = useFriendsStore((s) => s.clearFeedback)

  const [liveFriends, setLiveFriends] = useState<FriendItemDto[]>([])
  const [liveRequests, setLiveRequests] = useState<FriendRequestDto[]>([])
  const [liveSearchUsers, setLiveSearchUsers] = useState<SocialUserSummary[]>([])
  const [liveLoading, setLiveLoading] = useState(false)
  const [liveFeedback, setLiveFeedback] = useState<FriendsActionFeedback | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const showLiveFeedback = (message: string, kind: 'info' | 'success' = 'info') =>
    setLiveFeedback({ id: Date.now(), kind, message })

  const mode: FriendsRouteMode = location.pathname.startsWith('/friends/requests')
    ? 'requests'
    : location.pathname.startsWith('/friends/suggestions')
      ? 'suggestions'
      : 'friends'

  const queryParam = searchParams.get('q') ?? ''
  const [searchDraft, setSearchDraft] = useState(queryParam)
  const [requestsSubTab, setRequestsSubTab] = useState<RequestsSubTab>('incoming')
  const [openMenuUserId, setOpenMenuUserId] = useState<string | null>(null)
  const [mobileSheetTarget, setMobileSheetTarget] = useState<FriendDirectoryPerson | null>(null)
  const [confirmState, setConfirmState] = useState<{
    target: FriendDirectoryPerson
    kind: FriendConfirmKind
  } | null>(null)
  const [blockedModalOpen, setBlockedModalOpen] = useState(false)
  const [challengeTarget, setChallengeTarget] = useState<FriendDirectoryPerson | null>(null)
  const [isBrowserOffline, setIsBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  )
  const menuContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setSearchDraft(queryParam)
  }, [queryParam])

  useEffect(() => {
    const onOnline = () => setIsBrowserOffline(false)
    const onOffline = () => setIsBrowserOffline(true)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    if (!openMenuUserId) return
    const onDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuUserId(null)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuUserId(null)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [openMenuUserId])

  const refreshLiveData = useCallback(async () => {
    if (!isAuthenticated) return
    setLiveLoading(true)
    try {
      const [friendsRes, reqsRes] = await Promise.all([
        socialApi.getFriends().catch(() => [] as FriendItemDto[]),
        socialApi.getFriendRequests().catch(() => [] as FriendRequestDto[]),
      ])
      setLiveFriends(friendsRes)
      setLiveRequests(reqsRes)
    } finally {
      setLiveLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated) return
    void refreshLiveData()
  }, [isAuthenticated, refreshLiveData])

  useEffect(() => {
    if (!isAuthenticated) return
    return socketClient.subscribeNotifications(() => {
      void refreshLiveData()
    })
  }, [isAuthenticated, refreshLiveData])

  const trimmedQuery = searchDraft.trim()
  const isSearchActive = mode === 'friends' && trimmedQuery.length > 0

  useEffect(() => {
    if (!isAuthenticated) return
    if (!trimmedQuery) {
      setLiveSearchUsers([])
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      void socialApi
        .searchUsers(trimmedQuery)
        .then((list) => {
          if (active) {
            setLiveSearchUsers(list.filter((u) => u.id !== currentUserId))
          }
        })
        .catch(() => {
          if (active) setLiveSearchUsers([])
        })
    }, 220)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [isAuthenticated, trimmedQuery, currentUserId])

  const livePeople = useMemo(() => {
    if (!isAuthenticated) return mockPeople
    const list: FriendDirectoryPerson[] = []
    const seen = new Set<string>()
    for (const f of liveFriends) {
      seen.add(f.id)
      list.push(mapSocialUserToDirectoryPerson(f, 'FRIEND'))
    }
    for (const r of liveRequests) {
      if (r.status !== 'PENDING') continue
      const isIncoming = r.receiverId === currentUserId
      const other = isIncoming ? r.requester : r.receiver
      if (!other || seen.has(other.id)) continue
      seen.add(other.id)
      list.push(
        mapSocialUserToDirectoryPerson(other, isIncoming ? 'PENDING_IN' : 'PENDING_OUT', {
          requestId: r.id,
        })
      )
    }
    return list
  }, [isAuthenticated, mockPeople, liveFriends, liveRequests, currentUserId])

  const people = isAuthenticated ? livePeople : mockPeople
  const feedback = isAuthenticated ? liveFeedback : mockFeedback
  const clearFeedback = isAuthenticated ? () => setLiveFeedback(null) : mockClearFeedback

  const sendRequest = async (personId: string) => {
    if (!isAuthenticated) {
      mockSendRequest(personId)
      return
    }
    try {
      await socialApi.sendFriendRequest(personId)
      showLiveFeedback('Đã gửi lời mời kết bạn!', 'success')
      await refreshLiveData()
    } catch (err) {
      showLiveFeedback(err instanceof Error ? err.message : 'Không thể gửi lời mời kết bạn.')
    }
  }

  const acceptRequest = async (personId: string) => {
    if (!isAuthenticated) {
      mockAcceptRequest(personId)
      return
    }
    const target = livePeople.find((p) => p.id === personId)
    const reqId = target?.requestId || personId
    try {
      await socialApi.acceptFriendRequest(reqId)
      showLiveFeedback(`Đã kết bạn với ${target?.displayName || 'người dùng'}!`, 'success')
      await refreshLiveData()
    } catch (err) {
      showLiveFeedback(err instanceof Error ? err.message : 'Không thể chấp nhận lời mời.')
    }
  }

  const declineRequest = async (personId: string) => {
    if (!isAuthenticated) {
      mockDeclineRequest(personId)
      return
    }
    const target = livePeople.find((p) => p.id === personId)
    const reqId = target?.requestId || personId
    try {
      await socialApi.declineFriendRequest(reqId)
      showLiveFeedback('Đã từ chối lời mời kết bạn.')
      await refreshLiveData()
    } catch (err) {
      showLiveFeedback(err instanceof Error ? err.message : 'Không thể từ chối lời mời.')
    }
  }

  const cancelRequest = async (personId: string) => {
    if (!isAuthenticated) {
      mockCancelRequest(personId)
      return
    }
    showLiveFeedback('Lời mời đã gửi đang chờ đối phương phản hồi.')
  }

  const friendsList = useMemo(
    () => people.filter((p) => p.relation === 'FRIEND'),
    [people]
  )
  const incomingRequests = useMemo(
    () => people.filter((p) => p.relation === 'PENDING_IN'),
    [people]
  )
  const outgoingRequests = useMemo(
    () => people.filter((p) => p.relation === 'PENDING_OUT'),
    [people]
  )
  const blockedPeople = useMemo(
    () => people.filter((p) => p.relation === 'BLOCKED' && p.isBlocker),
    [people]
  )
  const suggestedPeople = useMemo(
    () =>
      people.filter(
        (p) =>
          (p.relation === 'NON_FRIEND' || p.relation === 'PENDING_OUT') &&
          !dismissedSuggestionIds.includes(p.id)
      ),
    [people, dismissedSuggestionIds]
  )

  // Blocked users MUST NEVER appear in search results
  const searchResults = useMemo(() => {
    if (!trimmedQuery) return []
    if (isAuthenticated) {
      const friendIdSet = new Set(liveFriends.map((f) => f.id))
      const incomingMap = new Map(
        liveRequests
          .filter((r) => r.status === 'PENDING' && r.receiverId === currentUserId)
          .map((r) => [r.requesterId, r.id])
      )
      const outgoingMap = new Map(
        liveRequests
          .filter((r) => r.status === 'PENDING' && r.requesterId === currentUserId)
          .map((r) => [r.receiverId, r.id])
      )
      return liveSearchUsers.map((u) => {
        if (friendIdSet.has(u.id)) {
          return mapSocialUserToDirectoryPerson(u, 'FRIEND')
        }
        if (incomingMap.has(u.id)) {
          return mapSocialUserToDirectoryPerson(u, 'PENDING_IN', {
            requestId: incomingMap.get(u.id),
          })
        }
        if (outgoingMap.has(u.id)) {
          return mapSocialUserToDirectoryPerson(u, 'PENDING_OUT', {
            requestId: outgoingMap.get(u.id),
          })
        }
        return mapSocialUserToDirectoryPerson(u, 'NON_FRIEND')
      })
    }
    const q = trimmedQuery.toLowerCase()
    return people.filter(
      (p) =>
        p.relation !== 'BLOCKED' &&
        (p.displayName.toLowerCase().includes(q) ||
          p.username.toLowerCase().includes(q) ||
          p.sharedGroupNames.some((g) => g.toLowerCase().includes(q)))
    )
  }, [
    trimmedQuery,
    isAuthenticated,
    liveFriends,
    liveRequests,
    liveSearchUsers,
    currentUserId,
    people,
  ])

  const handleSearchChange = (value: string) => {
    setSearchDraft(value)
    if (mode !== 'friends') {
      navigate(value.trim() ? `/friends?q=${encodeURIComponent(value.trim())}` : '/friends')
      return
    }
    const next = new URLSearchParams(searchParams)
    if (value.trim()) next.set('q', value)
    else next.delete('q')
    setSearchParams(next, { replace: true })
  }

  const handleClearSearch = () => {
    setSearchDraft('')
    const next = new URLSearchParams(searchParams)
    next.delete('q')
    setSearchParams(next, { replace: true })
  }

  const handleOpenFriendMenu = (person: FriendDirectoryPerson) => {
    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 767
    if (isMobileViewport) {
      setOpenMenuUserId(null)
      setMobileSheetTarget(person)
      return
    }
    setOpenMenuUserId((prev) => (prev === person.id ? null : person.id))
  }

  const handleConfirmRelationshipAction = async () => {
    if (!confirmState) return
    const target = confirmState.target
    const kind = confirmState.kind
    setConfirmState(null)
    if (!isAuthenticated) {
      if (kind === 'unfriend') {
        mockUnfriend(target.id)
      } else {
        mockBlockUser(target.id)
      }
      return
    }
    try {
      if (kind === 'unfriend') {
        await socialApi.removeFriend(target.id)
        showLiveFeedback(`Đã hủy kết bạn với ${target.displayName}.`)
      } else {
        await socialApi.blockUser(target.id)
        showLiveFeedback(`Đã chặn ${target.displayName}.`)
      }
      await refreshLiveData()
    } catch (err) {
      showLiveFeedback(err instanceof Error ? err.message : 'Không thể thực hiện thao tác.')
    }
  }

  const handleMessageFriend = async (person: FriendDirectoryPerson) => {
    if (isAuthenticated) {
      try {
        const conv = await messagesApi.createDirectConversation(person.id)
        navigate(`/messages?conv=${encodeURIComponent(conv.id)}`)
        return
      } catch (err) {
        showLiveFeedback(err instanceof Error ? err.message : 'Không thể mở phòng chat 1-1.')
        return
      }
    }
    const targetQuery = person.conversationId
      ? `?conv=${encodeURIComponent(person.conversationId)}`
      : `?peer=${encodeURIComponent(person.slug)}`
    navigate(`/messages${targetQuery}`)
  }

  const showOfflineBanner = isBrowserOffline || networkPreviewMode === 'offline'
  const showErrorBanner = networkPreviewMode === 'error'
  const showLoadingSkeleton = networkPreviewMode === 'loading' || (isAuthenticated && liveLoading && liveFriends.length === 0)

  return (
    <div className={styles.page} data-testid="friends-hub-page" data-mode={mode}>
      {/* Row 1: Header */}
      <header className={styles.headerRow}>
        <div className={styles.titleGroup}>
          <div className={styles.titleLine}>
            <h1 className={styles.pageTitle}>Bạn bè</h1>
            {!isAuthenticated && (
              <span className={styles.previewPill} data-testid="friends-preview-pill">
                <Sparkles size={12} aria-hidden="true" />
                <span>Xem trước cục bộ · Chờ đồng bộ API</span>
              </span>
            )}
          </div>
          <p className={styles.subtitle}>
            Quản lý {friendsList.length} bạn đồng hành, {incomingRequests.length} lời mời đang chờ
            và kết nối cùng thành viên nhóm Quest.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => setBlockedModalOpen(true)}
            data-testid="friends-open-blocked-btn"
          >
            <ShieldOff size={15} aria-hidden="true" />
            <span>Đã chặn ({blockedPeople.length})</span>
          </button>
          {isAuthenticated ? (
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => {
                if (mode !== 'friends') navigate('/friends')
                window.setTimeout(() => searchInputRef.current?.focus(), 40)
              }}
            >
              <UserPlus size={15} aria-hidden="true" />
              <span>Tìm bạn mới</span>
            </button>
          ) : (
            <Link to="/friends/suggestions" className={styles.btnPrimary}>
              <UserPlus size={15} aria-hidden="true" />
              <span>Tìm bạn mới</span>
            </Link>
          )}
        </div>
      </header>

      {/* Row 2: Unified #FBF7EF Toolbar */}
      <div className={styles.toolbar} role="region" aria-label="Điều hướng và tìm kiếm bạn bè">
        <nav className={styles.modeCapsule} aria-label="Phân mục Bạn bè">
          <Link
            to="/friends"
            className={`${styles.modeBtn} ${mode === 'friends' ? styles.modeBtnActive : ''}`.trim()}
            aria-current={mode === 'friends' ? 'page' : undefined}
            data-testid="friends-tab-list"
          >
            <Users size={15} aria-hidden="true" />
            <span>Bạn bè</span>
            <span className={styles.countBadge} data-testid="friends-count-badge">
              {friendsList.length}
            </span>
          </Link>

          <Link
            to="/friends/requests"
            className={`${styles.modeBtn} ${mode === 'requests' ? styles.modeBtnActive : ''}`.trim()}
            aria-current={mode === 'requests' ? 'page' : undefined}
            data-testid="friends-tab-requests"
          >
            <UserCheck size={15} aria-hidden="true" />
            <span>Lời mời</span>
            <span
              className={`${styles.countBadge} ${incomingRequests.length > 0 ? styles.alertBadge : ''}`.trim()}
              data-testid="friends-requests-badge"
            >
              {incomingRequests.length}
            </span>
          </Link>

          <Link
            to="/friends/suggestions"
            className={`${styles.modeBtn} ${mode === 'suggestions' ? styles.modeBtnActive : ''}`.trim()}
            aria-current={mode === 'suggestions' ? 'page' : undefined}
            data-testid="friends-tab-suggestions"
          >
            <Sparkles size={15} aria-hidden="true" />
            <span>Gợi ý</span>
          </Link>
        </nav>

        <span className={styles.toolbarDivider} aria-hidden="true" />

        <div className={styles.searchWrap}>
          <Search size={16} color="#637381" aria-hidden="true" />
          <label htmlFor="friends-search-input" className="sr-only">
            Tìm theo tên hoặc @handle
          </label>
          <input
            ref={searchInputRef}
            id="friends-search-input"
            type="search"
            className={styles.searchInput}
            value={searchDraft}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Tìm theo tên, @handle hoặc nhóm..."
            data-testid="friends-search-input"
          />
          {searchDraft && (
            <button
              type="button"
              className={styles.searchClearBtn}
              onClick={handleClearSearch}
              aria-label="Xóa từ khóa tìm kiếm"
              data-testid="friends-search-clear-btn"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Offline / Error / Live Feedback Announcements */}
      {showOfflineBanner && (
        <div
          className={`${styles.statusBanner} ${styles.bannerOffline}`}
          role="status"
          aria-live="polite"
          data-testid="friends-offline-banner"
        >
          <span className={styles.bannerLeft}>
            <WifiOff size={16} aria-hidden="true" />
            <span>Bạn đang ngoại tuyến. Dữ liệu hiển thị là bản xem trước cục bộ.</span>
          </span>
          {networkPreviewMode === 'offline' && (
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => setNetworkPreviewMode('ready')}
            >
              Thử lại
            </button>
          )}
        </div>
      )}

      {showErrorBanner && (
        <div
          className={`${styles.statusBanner} ${styles.bannerError}`}
          role="alert"
          data-testid="friends-error-banner"
        >
          <span className={styles.bannerLeft}>
            <AlertTriangle size={16} aria-hidden="true" />
            <span>Không thể tải danh sách bạn bè lúc này. Vui lòng thử lại.</span>
          </span>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => setNetworkPreviewMode('ready')}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`${styles.statusBanner} ${
            feedback.kind === 'error'
              ? styles.bannerError
              : feedback.kind === 'success'
                ? styles.bannerSuccess
                : styles.bannerInfo
          }`}
          role="status"
          aria-live="polite"
          data-testid="friends-feedback-banner"
        >
          <span className={styles.bannerLeft}>{feedback.message}</span>
          <div className={styles.bannerActions}>
            {feedback.actionLabel && feedback.actionRoute && (
              <Link to={feedback.actionRoute} className={styles.btnSecondary}>
                {feedback.actionLabel}
              </Link>
            )}
            <button
              type="button"
              className={styles.searchClearBtn}
              onClick={clearFeedback}
              aria-label="Đóng thông báo"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      {showLoadingSkeleton ? (
        <section
          className={styles.friendsGrid}
          aria-busy="true"
          aria-label="Đang tải danh sách bạn bè"
          data-testid="friends-loading-skeletons"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className={styles.skeletonCard} />
          ))}
        </section>
      ) : isSearchActive ? (
        /* F16-S2: Inline People Search (/friends?q=...) */
        <section aria-label="Kết quả tìm kiếm người dùng" data-testid="friends-search-results">
          <div className={styles.subHeaderRow} style={{ marginBottom: 10 }}>
            <span className={styles.sectionNote}>
              Kết quả cho <strong>“{trimmedQuery}”</strong> · {searchResults.length} người dùng
              (tài khoản đã chặn được ẩn)
            </span>
          </div>

          {searchResults.length === 0 ? (
            <div className={styles.emptyCard} data-testid="friends-search-empty">
              <p className={styles.emptyTitle}>Không tìm thấy người dùng phù hợp</p>
              <p className={styles.emptyDesc}>
                Không có tài khoản công khai nào khớp với “{trimmedQuery}”. Hãy thử tên khác hoặc
                xóa từ khóa.
              </p>
              <button type="button" className={styles.btnSecondary} onClick={handleClearSearch}>
                Xóa từ khóa
              </button>
            </div>
          ) : (
            <div className={styles.searchGrid}>
              {searchResults.map((person) => (
                <article
                  key={person.id}
                  className={styles.card}
                  data-testid={`search-person-card-${person.slug}`}
                  data-relation={person.relation}
                >
                  <div className={styles.cardTop}>
                    <Link to={`/profile/${person.slug}`} className={styles.personLink}>
                      <span
                        className={`${styles.avatar} ${styles[`tone_${person.avatarTone}`]}`}
                        aria-hidden="true"
                      >
                        {person.initials}
                      </span>
                      <div className={styles.personMeta}>
                        <span className={styles.personName}>{person.displayName}</span>
                        <span className={styles.personHandle}>@{person.username}</span>
                      </div>
                    </Link>
                  </div>

                  <div className={styles.metaPills}>
                    <span className={styles.levelPill}>Cấp {person.level}</span>
                    {person.relation === 'FRIEND' && (
                      <span className={styles.relationPill}>Bạn bè</span>
                    )}
                    {isGroupMemberPerson(person) && (
                      <span className={styles.groupPill}>
                        Cùng nhóm {person.sharedGroupNames[0]}
                      </span>
                    )}
                  </div>

                  {/* P1-11: Mutual-friend count hidden in DEMO mode (Backend has no mutual-friends API yet) */}

                  <div className={styles.cardActions}>
                    {person.relation === 'FRIEND' && (
                      <button
                        type="button"
                        className={`${styles.btnTeal} ${styles.growBtn}`}
                        onClick={() => handleMessageFriend(person)}
                      >
                        <MessageCircle size={14} aria-hidden="true" />
                        <span>Nhắn tin</span>
                      </button>
                    )}
                    {person.relation === 'NON_FRIEND' && (
                      <button
                        type="button"
                        className={`${styles.btnPrimary} ${styles.growBtn}`}
                        onClick={() => sendRequest(person.id)}
                        data-testid={`search-send-req-${person.slug}`}
                      >
                        <UserPlus size={14} aria-hidden="true" />
                        <span>Kết bạn</span>
                      </button>
                    )}
                    {person.relation === 'PENDING_OUT' && (
                      <>
                        <span className={styles.relationPill}>
                          <Clock size={12} aria-hidden="true" />
                          <span>Đã gửi lời mời</span>
                        </span>
                        <button
                          type="button"
                          className={styles.btnSecondary}
                          onClick={() => cancelRequest(person.id)}
                          data-testid={`search-cancel-req-${person.slug}`}
                        >
                          Hủy
                        </button>
                      </>
                    )}
                    {person.relation === 'PENDING_IN' && (
                      <>
                        <button
                          type="button"
                          className={`${styles.btnTeal} ${styles.growBtn}`}
                          onClick={() => acceptRequest(person.id)}
                          data-testid={`search-accept-req-${person.slug}`}
                        >
                          <Check size={14} aria-hidden="true" />
                          <span>Chấp nhận</span>
                        </button>
                        <button
                          type="button"
                          className={styles.btnSecondary}
                          onClick={() => declineRequest(person.id)}
                        >
                          Từ chối
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : mode === 'friends' ? (
        /* F16-S1: Friends List (/friends) */
        <section aria-label="Danh sách bạn bè" data-testid="friends-list-section">
          {friendsList.length === 0 ? (
            <div className={styles.emptyCard} data-testid="friends-empty-state">
              <FoxStage mood="camp" compact caption="Chưa có bạn đồng hành nào trong danh sách" />
              <p className={styles.emptyTitle}>Bắt đầu kết nối cùng bạn đồng hành</p>
              <p className={styles.emptyDesc}>
                Kết bạn để chia sẻ Album, cổ vũ Moments và cùng giữ chuỗi nhiệm vụ mỗi ngày.
              </p>
              <Link to="/friends/suggestions" className={styles.btnPrimary}>
                <UserPlus size={15} aria-hidden="true" />
                <span>Xem gợi ý kết bạn</span>
              </Link>
            </div>
          ) : (
            <div className={styles.friendsGrid}>
              {friendsList.map((person) => (
                <article
                  key={person.id}
                  className={`${styles.card} ${openMenuUserId === person.id ? styles.cardMenuOpen : ''}`.trim()}
                  data-testid={`friend-card-${person.slug}`}
                >
                  <div className={styles.cardTop}>
                    <Link
                      to={`/profile/${person.slug}`}
                      className={styles.personLink}
                      data-testid={`friend-profile-link-${person.slug}`}
                    >
                      <span
                        className={`${styles.avatar} ${styles[`tone_${person.avatarTone}`]}`}
                        aria-hidden="true"
                      >
                        {person.initials}
                      </span>
                      <div className={styles.personMeta}>
                        <span className={styles.personName}>{person.displayName}</span>
                        <span className={styles.personHandle}>@{person.username}</span>
                      </div>
                    </Link>

                    <div
                      className={styles.menuWrap}
                      ref={openMenuUserId === person.id ? menuContainerRef : undefined}
                    >
                      <button
                        type="button"
                        className={styles.btnGhostIcon}
                        aria-label={`Tùy chọn cho ${person.displayName}`}
                        aria-expanded={openMenuUserId === person.id}
                        aria-haspopup="menu"
                        onClick={() => handleOpenFriendMenu(person)}
                        data-testid={`friend-menu-btn-${person.slug}`}
                      >
                        <MoreHorizontal size={16} aria-hidden="true" />
                      </button>

                      {openMenuUserId === person.id && (
                        <div className={styles.menuPopover} role="menu">
                          <Link
                            to={`/profile/${person.slug}`}
                            className={styles.menuItem}
                            role="menuitem"
                            onClick={() => setOpenMenuUserId(null)}
                          >
                            <User size={15} aria-hidden="true" />
                            <span>Xem hồ sơ</span>
                          </Link>
                          <button
                            type="button"
                            className={styles.menuItem}
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuUserId(null)
                              setChallengeTarget(person)
                            }}
                            data-testid={`friend-challenge-btn-${person.slug}`}
                          >
                            <Swords size={15} aria-hidden="true" />
                            <span>Mời Thử thách (FE-18)</span>
                          </button>
                          <button
                            type="button"
                            className={styles.menuItem}
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuUserId(null)
                              setConfirmState({ target: person, kind: 'unfriend' })
                            }}
                            data-testid={`friend-unfriend-btn-${person.slug}`}
                          >
                            <UserMinus size={15} aria-hidden="true" />
                            <span>Hủy kết bạn</span>
                          </button>
                          <button
                            type="button"
                            className={`${styles.menuItem} ${styles.menuItemDanger}`}
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuUserId(null)
                              setConfirmState({ target: person, kind: 'block' })
                            }}
                            data-testid={`friend-block-btn-${person.slug}`}
                          >
                            <ShieldOff size={15} aria-hidden="true" />
                            <span>Chặn người dùng</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={styles.metaPills}>
                    <span className={styles.levelPill}>Cấp {person.level}</span>
                    {isGroupMemberPerson(person) && (
                      <span className={styles.groupPill}>
                        Cùng nhóm {person.sharedGroupNames[0]}
                      </span>
                    )}
                  </div>

                  <div className={styles.subInfoLine}>
                    {person.sinceLabel ?? 'Bạn đồng hành'}
                  </div>

                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={`${styles.btnTeal} ${styles.growBtn}`}
                      onClick={() => handleMessageFriend(person)}
                      data-testid={`friend-message-btn-${person.slug}`}
                    >
                      <MessageCircle size={14} aria-hidden="true" />
                      <span>Nhắn tin</span>
                    </button>
                    <Link to={`/profile/${person.slug}`} className={styles.btnSecondary}>
                      Hồ sơ
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : mode === 'requests' ? (
        /* F16-S3: Friend Requests Inbox (/friends/requests) */
        <section aria-label="Hộp thư lời mời kết bạn" data-testid="friends-requests-section">
          <div className={styles.subHeaderRow} style={{ marginBottom: 12 }}>
            <div className={styles.subToggle} role="tablist" aria-label="Loại lời mời kết bạn">
              <button
                type="button"
                role="tab"
                aria-selected={requestsSubTab === 'incoming'}
                className={`${styles.subToggleBtn} ${requestsSubTab === 'incoming' ? styles.subToggleBtnActive : ''}`.trim()}
                onClick={() => setRequestsSubTab('incoming')}
                data-testid="requests-subtab-incoming"
              >
                <span>Lời mời đến</span>
                <span className={styles.countBadge}>{incomingRequests.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={requestsSubTab === 'outgoing'}
                className={`${styles.subToggleBtn} ${requestsSubTab === 'outgoing' ? styles.subToggleBtnActive : ''}`.trim()}
                onClick={() => setRequestsSubTab('outgoing')}
                data-testid="requests-subtab-outgoing"
              >
                <span>Đã gửi</span>
                <span className={styles.countBadge}>{outgoingRequests.length}</span>
              </button>
            </div>

            <span className={styles.sectionNote}>
              {requestsSubTab === 'outgoing'
                ? 'Hủy lời mời đang ở chế độ xem trước (chờ API DELETE /friend-requests/:id).'
                : 'Chỉ hiển thị thông tin công khai cho tới khi hai bạn trở thành bạn bè.'}
            </span>
          </div>

          {requestsSubTab === 'incoming' ? (
            incomingRequests.length === 0 ? (
              <div className={styles.emptyCard} data-testid="requests-incoming-empty">
                <p className={styles.emptyTitle}>Không có lời mời kết bạn nào đang chờ</p>
                <p className={styles.emptyDesc}>
                  Khi có người gửi lời mời kết bạn, lời mời sẽ xuất hiện tại đây và trong Thông báo.
                </p>
                <Link to="/friends/suggestions" className={styles.btnPrimary}>
                  Khám phá gợi ý bạn bè
                </Link>
              </div>
            ) : (
              <div className={styles.requestsGrid}>
                {incomingRequests.map((person) => (
                  <article
                    key={person.id}
                    className={styles.card}
                    data-testid={`incoming-request-card-${person.slug}`}
                  >
                    <div className={styles.cardTop}>
                      <Link to={`/profile/${person.slug}`} className={styles.personLink}>
                        <span
                          className={`${styles.avatar} ${styles[`tone_${person.avatarTone}`]}`}
                          aria-hidden="true"
                        >
                          {person.initials}
                        </span>
                        <div className={styles.personMeta}>
                          <span className={styles.personName}>{person.displayName}</span>
                          <span className={styles.personHandle}>
                            @{person.username} · {person.requestTimeLabel ?? 'Mới đây'}
                          </span>
                        </div>
                      </Link>
                    </div>

                    <div className={styles.metaPills}>
                      <span className={styles.levelPill}>Cấp {person.level}</span>
                      {person.mutualFriendsCount > 0 && (
                        <span className={styles.relationPill}>
                          {person.mutualFriendsCount} bạn chung
                        </span>
                      )}
                      {isGroupMemberPerson(person) && (
                        <span className={styles.groupPill}>
                          Cùng nhóm {person.sharedGroupNames[0]}
                        </span>
                      )}
                    </div>

                    {person.requestMessage && (
                      <p className={styles.requestQuote}>“{person.requestMessage}”</p>
                    )}

                    <div className={styles.cardActions}>
                      <button
                        type="button"
                        className={`${styles.btnTeal} ${styles.growBtn}`}
                        onClick={() => acceptRequest(person.id)}
                        data-testid={`accept-request-btn-${person.slug}`}
                      >
                        <Check size={14} aria-hidden="true" />
                        <span>Chấp nhận</span>
                      </button>
                      <button
                        type="button"
                        className={`${styles.btnSecondary} ${styles.growBtn}`}
                        onClick={() => declineRequest(person.id)}
                        data-testid={`decline-request-btn-${person.slug}`}
                      >
                        Từ chối
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )
          ) : outgoingRequests.length === 0 ? (
            <div className={styles.emptyCard} data-testid="requests-outgoing-empty">
              <p className={styles.emptyTitle}>Bạn chưa gửi lời mời kết bạn nào</p>
              <p className={styles.emptyDesc}>
                Tìm kiếm bạn bè hoặc xem danh sách gợi ý để bắt đầu kết nối mới.
              </p>
              <Link to="/friends/suggestions" className={styles.btnPrimary}>
                Xem gợi ý kết bạn
              </Link>
            </div>
          ) : (
            <div className={styles.requestsGrid}>
              {outgoingRequests.map((person) => (
                <article
                  key={person.id}
                  className={styles.card}
                  data-testid={`outgoing-request-card-${person.slug}`}
                >
                  <div className={styles.cardTop}>
                    <Link to={`/profile/${person.slug}`} className={styles.personLink}>
                      <span
                        className={`${styles.avatar} ${styles[`tone_${person.avatarTone}`]}`}
                        aria-hidden="true"
                      >
                        {person.initials}
                      </span>
                      <div className={styles.personMeta}>
                        <span className={styles.personName}>{person.displayName}</span>
                        <span className={styles.personHandle}>
                          @{person.username} · {person.requestTimeLabel ?? 'Đang chờ phản hồi'}
                        </span>
                      </div>
                    </Link>
                  </div>

                  <div className={styles.metaPills}>
                    <span className={styles.levelPill}>Cấp {person.level}</span>
                    <span className={styles.relationPill}>
                      <Clock size={12} aria-hidden="true" />
                      <span>Đang chờ phản hồi</span>
                    </span>
                    {isGroupMemberPerson(person) && (
                      <span className={styles.groupPill}>
                        Cùng nhóm {person.sharedGroupNames[0]}
                      </span>
                    )}
                  </div>

                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={`${styles.btnSecondary} ${styles.growBtn}`}
                      onClick={() => cancelRequest(person.id)}
                      data-testid={`cancel-request-btn-${person.slug}`}
                    >
                      Hủy lời mời
                    </button>
                    <Link to={`/profile/${person.slug}`} className={styles.btnSecondary}>
                      Xem hồ sơ
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* F16-S4: Suggested Friends (/friends/suggestions) */
        <section aria-label="Gợi ý kết bạn" data-testid="friends-suggestions-section">
          <div className={styles.subHeaderRow} style={{ marginBottom: 12 }}>
            <span className={styles.previewPill}>
              Gợi ý xem trước · Đang chờ Backend Suggestions API
            </span>
            {dismissedSuggestionIds.length > 0 && (
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={restoreSuggestions}
                data-testid="restore-suggestions-btn"
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Hiện lại gợi ý đã ẩn ({dismissedSuggestionIds.length})</span>
              </button>
            )}
          </div>

          {suggestedPeople.length === 0 ? (
            <div className={styles.emptyCard} data-testid="suggestions-empty-state">
              <p className={styles.emptyTitle}>Bạn đã xem hết gợi ý hiện tại</p>
              <p className={styles.emptyDesc}>
                Bạn có thể tìm bạn bằng tên/@handle trên thanh tìm kiếm hoặc khôi phục các gợi ý đã
                ẩn.
              </p>
              {dismissedSuggestionIds.length > 0 && (
                <button type="button" className={styles.btnPrimary} onClick={restoreSuggestions}>
                  Khôi phục gợi ý
                </button>
              )}
            </div>
          ) : (
            <div className={styles.friendsGrid}>
              {suggestedPeople.map((person) => (
                <article
                  key={person.id}
                  className={styles.card}
                  data-testid={`suggestion-card-${person.slug}`}
                >
                  <div className={styles.cardTop}>
                    <Link to={`/profile/${person.slug}`} className={styles.personLink}>
                      <span
                        className={`${styles.avatar} ${styles[`tone_${person.avatarTone}`]}`}
                        aria-hidden="true"
                      >
                        {person.initials}
                      </span>
                      <div className={styles.personMeta}>
                        <span className={styles.personName}>{person.displayName}</span>
                        <span className={styles.personHandle}>@{person.username}</span>
                      </div>
                    </Link>
                    <button
                      type="button"
                      className={styles.btnGhostIcon}
                      onClick={() => dismissSuggestion(person.id)}
                      aria-label={`Ẩn gợi ý ${person.displayName}`}
                      title="Ẩn gợi ý"
                      data-testid={`dismiss-suggestion-btn-${person.slug}`}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>

                  <div className={styles.metaPills}>
                    <span className={styles.levelPill}>Cấp {person.level}</span>
                    {isGroupMemberPerson(person) && (
                      <span className={styles.groupPill}>
                        Cùng nhóm {person.sharedGroupNames[0]}
                      </span>
                    )}
                  </div>

                  <div className={styles.subInfoLine}>
                    {person.suggestionReason ?? `${person.mutualFriendsCount} bạn chung`}
                  </div>

                  <div className={styles.cardActions}>
                    {person.relation === 'PENDING_OUT' ? (
                      <>
                        <span className={styles.relationPill}>
                          <Clock size={12} aria-hidden="true" />
                          <span>Đã gửi lời mời</span>
                        </span>
                        <button
                          type="button"
                          className={styles.btnSecondary}
                          onClick={() => cancelRequest(person.id)}
                        >
                          Hủy
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={`${styles.btnPrimary} ${styles.growBtn}`}
                        onClick={() => sendRequest(person.id)}
                        data-testid={`suggest-send-req-${person.slug}`}
                      >
                        <UserPlus size={14} aria-hidden="true" />
                        <span>Kết bạn</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Dialogs & Mobile Bottom Sheets */}
      <RelationshipConfirmDialog
        target={confirmState?.target ?? null}
        kind={confirmState?.kind ?? null}
        onClose={() => setConfirmState(null)}
        onConfirm={handleConfirmRelationshipAction}
      />

      <BlockedUsersDialog
        open={blockedModalOpen}
        blockedPeople={blockedPeople}
        onUnblock={unblockUser}
        onClose={() => setBlockedModalOpen(false)}
      />

      <ChallengeInvitePreviewDialog
        target={challengeTarget}
        onClose={() => setChallengeTarget(null)}
      />

      <MobileFriendActionSheet
        target={mobileSheetTarget}
        onClose={() => setMobileSheetTarget(null)}
        onChallengeInvite={(p) => setChallengeTarget(p)}
        onUnfriend={(p) => setConfirmState({ target: p, kind: 'unfriend' })}
        onBlock={(p) => setConfirmState({ target: p, kind: 'block' })}
      />
    </div>
  )
}
