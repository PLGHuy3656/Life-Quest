import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Award,
  Bookmark,
  Calendar,
  Flame,
  Globe,
  Heart,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Send,
  Share2,
  Shield,
  ShieldBan,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  Users
} from 'lucide-react'
import { ClothCover, FoxStage } from '@/features/journal/JournalPrimitives'
import jStyles from '@/features/journal/journal.module.css'
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { useFriendMutations, useFriendProfileQuery } from '@/hooks/useFriendsData'
import { useSocialMutations } from '@/hooks/useSocialData'
import { messagesApi } from '@/services/api/messagesApi'
import { socialApi, type LiveSocialPost } from '@/services/api/socialApi'
import { useAuthStore } from '@/stores/authStore'
import { formatNotificationTimestamp } from '@/features/notifications/notificationPresentation'
import { messengerLive } from '@/features/messages/liveMessenger'
import { SharePostModal } from '@/features/dashboard/SharePostModal'
import styles from './AdventureProfile.module.css'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function FriendPostImage({ url, alt }: { url: string; alt: string }) {
  const src = usePrivatePhoto(url)
  if (!src) {
    return (
      <div
        style={{
          height: 180,
          borderRadius: 12,
          background: '#f5f2eb',
          display: 'grid',
          placeItems: 'center',
          fontSize: 12,
          color: '#667085'
        }}
      >
        Đang tải ảnh...
      </div>
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      style={{
        width: '100%',
        maxHeight: 300,
        objectFit: 'cover',
        borderRadius: 12,
        display: 'block'
      }}
    />
  )
}

function FriendPostCard({
  post,
  currentUserId,
  onShare,
  onMutated
}: {
  post: LiveSocialPost
  currentUserId: string
  onShare: (post: LiveSocialPost) => void
  onMutated: () => void
}) {
  const socialMutations = useSocialMutations()
  const hasLiked = post.reactions.some((r) => r.userId === currentUserId && r.reactionType === 'LIKE')
  const reactionCount = post._count?.reactions ?? post.reactions.length
  const commentCount = post._count?.comments ?? 0
  const isSaved = Boolean(post.isSavedByMe)

  return (
    <article
      data-testid="friend-profile-post"
      data-post-id={post.id}
      style={{
        background: '#fffdf9',
        border: '1px solid #eadfce',
        borderRadius: 16,
        padding: 18,
        display: 'flex',
        flexDirection: 'column',
        gap: 10
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#667085' }}>
        <Link to={`/posts/${post.id}`} style={{ color: '#5a6b7a', textDecoration: 'none', fontWeight: 600 }}>
          {formatNotificationTimestamp(post.createdAt)}
        </Link>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {post.visibility === 'PUBLIC' ? <Globe size={12} /> : post.visibility === 'PRIVATE' ? <Lock size={12} /> : <Users size={12} />}
          {post.visibility === 'PUBLIC' ? 'Công khai' : post.visibility === 'PRIVATE' ? 'Chỉ mình tôi' : 'Bạn bè'}
        </span>
      </div>
      {post.caption && (
        <p style={{ margin: 0, fontSize: 14.5, color: '#16324a', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
          {post.caption}
        </p>
      )}
      {post.media && post.media.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: post.media.length > 1 ? 'repeat(2, minmax(0, 1fr))' : '1fr',
            gap: 8
          }}
        >
          {post.media.map((pm) => (
            <FriendPostImage
              key={pm.id}
              url={pm.contentUrl}
              alt={post.caption ? `Ảnh bài viết: ${post.caption.slice(0, 40)}` : 'Ảnh bài viết'}
            />
          ))}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, paddingTop: 6, borderTop: '1px solid #f2ebe0' }}>
        <button
          type="button"
          onClick={async () => {
            await socialMutations.toggleReaction.mutateAsync({ postId: post.id, reactionType: 'LIKE' })
            onMutated()
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: hasLiked ? '#f26b3a' : '#475467',
            fontWeight: hasLiked ? 700 : 500,
            fontSize: 13
          }}
        >
          <Heart size={15} fill={hasLiked ? '#f26b3a' : 'none'} />
          <span>{reactionCount}</span>
        </button>
        <Link
          to={`/posts/${post.id}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#475467', fontSize: 13, textDecoration: 'none' }}
        >
          <MessageCircle size={15} />
          <span>{commentCount}</span>
        </Link>
        <button
          type="button"
          onClick={() => onShare(post)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#475467',
            fontWeight: 500,
            fontSize: 13
          }}
        >
          <Share2 size={15} />
          <span>Chia sẻ</span>
        </button>
        <button
          type="button"
          onClick={async () => {
            await socialMutations.toggleSavePost.mutateAsync(post.id)
            onMutated()
          }}
          style={{
            marginLeft: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: isSaved ? '#168c78' : '#475467',
            fontWeight: isSaved ? 700 : 500,
            fontSize: 13
          }}
        >
          <Bookmark size={15} fill={isSaved ? '#168c78' : 'none'} />
          <span>{isSaved ? 'Đã lưu' : 'Lưu'}</span>
        </button>
      </div>
    </article>
  )
}

export function LiveFriendProfileView({ friendId }: { friendId: string }) {
  const navigate = useNavigate()
  const currentUserId = useAuthStore((s) => s.user?.id ?? '')
  const profileQuery = useFriendProfileQuery(friendId)
  const friendMutations = useFriendMutations()
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'POSTS' | 'ACHIEVEMENTS' | 'ALBUM' | 'MOMENTS'>('OVERVIEW')
  const [posts, setPosts] = useState<LiveSocialPost[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [sharePost, setSharePost] = useState<LiveSocialPost | null>(null)
  const [openingChat, setOpeningChat] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const loadAuthorPosts = async () => {
    setPostsLoading(true)
    try {
      const res = await socialApi.getFeed({ authorId: friendId, limit: 20 })
      setPosts(res.posts)
    } catch {
      setPosts([])
    } finally {
      setPostsLoading(false)
    }
  }

  useEffect(() => {
    void loadAuthorPosts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendId])

  const runAction = async (fn: () => Promise<unknown>, successText: string) => {
    setNotice(null)
    setErrorMsg(null)
    try {
      await fn()
      setNotice(successText)
      await profileQuery.refetch()
      await loadAuthorPosts()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể thực hiện thao tác.')
    }
  }

  const handleStartChat = async () => {
    setOpeningChat(true)
    setErrorMsg(null)
    try {
      if (messengerLive) {
        const conv = await messagesApi.createDirectConversation(friendId)
        navigate(`/messages?conv=${encodeURIComponent(conv.id)}`)
      } else {
        navigate(`/messages?friend=${encodeURIComponent(friendId)}`)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể mở hội thoại với người bạn này.')
    } finally {
      setOpeningChat(false)
    }
  }

  if (profileQuery.isLoading) {
    return (
      <div className={`${jStyles.journalSurface} ${styles.pageWrap}`} data-testid="live-friend-profile-loading">
        <LoadingSkeleton height={240} />
      </div>
    )
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className={`${jStyles.journalSurface} ${styles.pageWrap}`} data-testid="live-friend-profile-error">
        <Link to="/friends" className={styles.btnSecondary} style={{ alignSelf: 'flex-start', marginBottom: 14 }}>
          <ArrowLeft size={15} /> Quay lại Bạn bè
        </Link>
        <ErrorBanner
          error={profileQuery.error || new Error('Người dùng không tồn tại hoặc bạn không có quyền xem hồ sơ này.')}
        />
      </div>
    )
  }

  const profile = profileQuery.data
  const displayName = profile.profile?.displayName || profile.username
  const relation = profile.relationshipStatus
  const requestId = profile.friendshipId
  const visiblePosts: LiveSocialPost[] = posts.length > 0 ? posts : (profile.posts ?? [])
  const level = profile.stats?.level ?? 1
  const friendCount = profile.stats?.friendCount ?? 0
  const postCount = profile.stats?.postCount ?? visiblePosts.length

  const joinedLabel = `Tham gia từ ${new Date(profile.joinedAt).toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}`
  const privacyLabel =
    profile.privacyMode === 'PUBLIC'
      ? 'Hồ sơ: Công khai'
      : profile.privacyMode === 'PRIVATE'
        ? 'Hồ sơ: Riêng tư'
        : 'Hồ sơ: Chỉ bạn bè'

  return (
    <div
      className={`${jStyles.journalSurface} ${styles.pageWrap}`}
      data-testid="live-friend-profile"
      data-relationship-status={relation}
    >
      {/* Top Navy ClothCover Journal Banner — 1:1 with Own Profile */}
      <ClothCover color="navy" bookmark={false} className={styles.journalBanner}>
        <div className={styles.bannerTopRow}>
          <span>NHẬT KÝ PHIÊU LƯU · {displayName.toUpperCase()} · 2026</span>
          <Link
            to="/friends"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              color: '#FBF7EF',
              textDecoration: 'none',
              fontSize: 11.5,
              fontWeight: 700,
              opacity: 0.9,
            }}
          >
            <ArrowLeft size={13} aria-hidden="true" /> Bạn bè
          </Link>
        </div>
        <svg className={styles.bannerRouteSvg} viewBox="0 0 960 40" preserveAspectRatio="none" aria-hidden="true">
          <path
            d="M 10 34 Q 240 6, 480 24 T 940 28"
            fill="none"
            stroke="rgba(251,247,239,0.5)"
            strokeWidth="2"
            strokeDasharray="4 7"
            strokeLinecap="round"
          />
          <line x1="220" y1="16" x2="220" y2="2" stroke="#FBF7EF" strokeWidth="1.8" />
          <polygon points="220,2 232,6 220,10" fill="#FBF7EF" opacity="0.85" />
          <line x1="530" y1="22" x2="530" y2="8" stroke="#FBF7EF" strokeWidth="1.8" />
          <polygon points="530,8 542,12 530,16" fill="#FBF7EF" opacity="0.85" />
          <line x1="820" y1="26" x2="820" y2="10" stroke="#F26B3A" strokeWidth="2" />
          <polygon points="820,10 834,15 820,20" fill="#F26B3A" />
        </svg>
      </ClothCover>

      {/* Main 2-Column Hero Overlapping Banner — 1:1 with Own Profile */}
      <div className={styles.heroGrid}>
        {/* LEFT COLUMN: Fox Companion Card */}
        <aside className={styles.foxSidebarCard} aria-label="Fox đồng hành">
          <div className={styles.foxCardHeader}>
            <span>Fox đồng hành</span>
          </div>

          <FoxStage
            mood="happy"
            compact
            live3D={false}
            badge={`★ Cấp ${level}`}
            caption={relation === 'ACCEPTED' ? 'Fox đồng hành cùng bạn bè' : 'Fox mặc định'}
          />

          <div
            data-testid="friend-profile-relationship-badge"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              width: '100%',
              padding: '8px 12px',
              borderRadius: 12,
              background: relation === 'ACCEPTED' ? '#e7f7f2' : '#f5f0e6',
              color: relation === 'ACCEPTED' ? '#12705f' : '#5a6b7a',
              fontSize: 12.5,
              fontWeight: 700,
              boxSizing: 'border-box',
            }}
          >
            {relation === 'ACCEPTED' ? <UserCheck size={14} aria-hidden="true" /> : <Users size={14} aria-hidden="true" />}
            <span>
              {relation === 'ACCEPTED'
                ? 'Đang là bạn bè'
                : relation === 'PENDING_OUTGOING'
                  ? 'Đã gửi lời mời kết bạn'
                  : relation === 'PENDING_INCOMING'
                    ? 'Đang chờ bạn chấp nhận'
                    : 'Chưa kết bạn'}
            </span>
          </div>
        </aside>

        {/* RIGHT COLUMN: Identity Card + Capsule Tabs + Tab Content */}
        <div className={styles.mainColumn}>
          {/* 1. Identity Card */}
          <section className={styles.identityCard} aria-label="Thông tin nhà thám hiểm">
            <div className={styles.identityTop}>
              <div className={styles.identityLeft}>
                <div className={styles.avatarCircle} data-testid="profile-avatar">
                  <PrivateAvatar pointer={profile.profile?.avatarUrl} initials={getInitials(displayName)} />
                </div>

                <div className={styles.nameBlock}>
                  <h1 className={styles.displayName} data-testid="friend-profile-name">
                    {displayName}
                  </h1>
                  <div className={styles.handleRow}>
                    <span>@{profile.username}</span>
                    {profile.profile?.title && (
                      <span className={styles.titleChip}>
                        <Award size={12} aria-hidden="true" />
                        <span>{profile.profile.title}</span>
                      </span>
                    )}
                  </div>
                  {profile.profile?.bio && (
                    <p style={{ margin: '2px 0 0', fontSize: 13, lineHeight: 1.48, color: '#274258' }}>
                      {profile.profile.bio}
                    </p>
                  )}
                  <div className={styles.metaRow}>
                    <span className={styles.metaItem}>
                      <Calendar size={12} aria-hidden="true" />
                      {joinedLabel}
                    </span>
                    <span className={styles.friendCountPill}>
                      <Users size={13} aria-hidden="true" />
                      <span>{friendCount} bạn bè</span>
                    </span>
                    <span className={styles.metaItem}>
                      <Shield size={12} aria-hidden="true" /> {privacyLabel}
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.primaryActions}>
                {relation === 'ACCEPTED' && (
                  <button
                    type="button"
                    disabled={openingChat}
                    onClick={() => void handleStartChat()}
                    className={styles.btnPrimary}
                    data-testid="friend-profile-message-btn"
                  >
                    <Send size={14} aria-hidden="true" />
                    <span>{openingChat ? 'Đang mở...' : 'Nhắn tin'}</span>
                  </button>
                )}

                {relation === 'NONE' && (
                  <button
                    type="button"
                    onClick={() => void runAction(() => friendMutations.sendRequest.mutateAsync(friendId), 'Đã gửi lời mời kết bạn.')}
                    className={styles.btnPrimary}
                    data-testid="friend-profile-add-btn"
                  >
                    <UserPlus size={14} /> Kết bạn
                  </button>
                )}

                {relation === 'PENDING_INCOMING' && requestId && (
                  <button
                    type="button"
                    onClick={() => void runAction(() => friendMutations.acceptRequest.mutateAsync(requestId), 'Đã chấp nhận lời mời kết bạn.')}
                    className={styles.btnTeal}
                    data-testid="friend-profile-accept-btn"
                  >
                    <UserCheck size={14} /> Chấp nhận
                  </button>
                )}

                {relation === 'PENDING_OUTGOING' && requestId && (
                  <button
                    type="button"
                    onClick={() => void runAction(() => friendMutations.cancelRequest.mutateAsync(requestId), 'Đã hủy lời mời kết bạn.')}
                    className={styles.btnSecondary}
                    data-testid="friend-profile-cancel-btn"
                  >
                    Hủy lời mời
                  </button>
                )}

                {relation === 'ACCEPTED' && (
                  <button
                    type="button"
                    onClick={() => void runAction(() => friendMutations.removeFriend.mutateAsync(friendId), 'Đã hủy kết bạn.')}
                    className={styles.btnSecondary}
                    data-testid="friend-profile-unfriend-btn"
                  >
                    <UserMinus size={14} /> Hủy kết bạn
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void runAction(() => friendMutations.blockUser.mutateAsync(friendId), 'Đã chặn người dùng này.')}
                  className={styles.btnSecondary}
                  style={{ color: '#b42318', borderColor: '#f3c5c0' }}
                  data-testid="friend-profile-block-btn"
                >
                  <ShieldBan size={14} /> Chặn
                </button>
              </div>
            </div>

            {notice && <div role="status" style={{ marginTop: 10, padding: '9px 12px', borderRadius: 10, background: '#ecfdf3', color: '#067647', fontSize: 13, fontWeight: 600 }}>{notice}</div>}
            {errorMsg && <div role="alert" style={{ marginTop: 10, padding: '9px 12px', borderRadius: 10, background: '#fef3f2', color: '#b42318', fontSize: 13 }}>{errorMsg}</div>}
          </section>

          {/* 2. Standalone Capsule Tabs (1:1 with Own Profile; NO owner-only "Đã lưu" tab!) */}
          <div className={styles.tabsCapsule} role="tablist" aria-label="Các mục hồ sơ bạn bè">
            {(
              [
                { id: 'OVERVIEW', label: 'Tổng quan', count: null },
                { id: 'POSTS', label: 'Bài viết', count: visiblePosts.length },
                { id: 'ACHIEVEMENTS', label: 'Huy hiệu', count: null },
                { id: 'ALBUM', label: 'Album', count: null },
                { id: 'MOMENTS', label: 'Moments', count: null },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={`${styles.tabBtn} ${activeTab === t.id ? styles.tabBtnActive : ''}`.trim()}
              >
                <span>{t.label}</span>
                {t.count !== null && <span className={styles.tabBadgeCount}>{t.count}</span>}
              </button>
            ))}
          </div>

          {/* TAB 1: OVERVIEW (Public Level Strip + 4-Column Ticket Stats + Authorized Recent Posts) */}
          {activeTab === 'OVERVIEW' && (
            <>
              <section className={styles.xpCard} aria-label="Cấp độ công khai">
                <div className={styles.levelShield}>
                  <span className={styles.levelShieldLabel}>CẤP</span>
                  <span className={styles.levelShieldNum}>{level}</span>
                </div>
                <div className={styles.xpMiddle}>
                  <div className={styles.xpMetaRow}>
                    <strong style={{ color: '#16324A' }}>
                      Nhà thám hiểm Cấp {level}
                    </strong>
                    <span style={{ color: '#6B7885', fontSize: 12 }}>
                      XP &amp; Xu chi tiết được giữ riêng tư
                    </span>
                  </div>
                  <div className={styles.xpBarTrack} aria-hidden="true">
                    <div className={styles.xpBarFill} style={{ width: '100%', opacity: 0.35 }} />
                  </div>
                </div>
              </section>

              <div className={styles.ticketGrid}>
                <div className={styles.ticketCard}>
                  <span className={styles.ticketTopLabel}>
                    <Sparkles size={12} color="#F26B3A" aria-hidden="true" /> CẤP ĐỘ
                  </span>
                  <span className={styles.ticketBigVal}>Cấp {level}</span>
                </div>
                <div className={styles.ticketCard}>
                  <span className={styles.ticketTopLabel}>
                    <Users size={12} color="#168C78" aria-hidden="true" /> BẠN BÈ
                  </span>
                  <span className={styles.ticketBigVal}>{friendCount}</span>
                </div>
                <div className={styles.ticketCard}>
                  <span className={styles.ticketTopLabel}>
                    <Award size={12} color="#F26B3A" aria-hidden="true" /> BÀI VIẾT
                  </span>
                  <span className={styles.ticketBigVal}>{postCount}</span>
                </div>
                <div className={styles.ticketCard}>
                  <span className={styles.ticketTopLabel}>
                    <Flame size={12} color="#16324A" aria-hidden="true" /> THAM GIA
                  </span>
                  <span className={styles.ticketBigVal} style={{ fontSize: 15 }}>
                    {new Date(profile.joinedAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>
              </div>

              <section className={styles.sectionCard} data-testid="friend-profile-posts-section">
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>Bài viết gần đây ({visiblePosts.length})</h2>
                </div>
                {postsLoading ? (
                  <LoadingSkeleton height={140} />
                ) : visiblePosts.length === 0 ? (
                  <div className={styles.lockPanel}>
                    <Users size={18} aria-hidden="true" />
                    <strong>Chưa có bài viết hiển thị</strong>
                    <span style={{ fontSize: 12.5 }}>
                      Chưa có bài viết nào được chia sẻ trong phạm vi bạn được phép xem.
                    </span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {visiblePosts.map((post: LiveSocialPost) => (
                      <FriendPostCard
                        key={post.id}
                        post={post}
                        currentUserId={currentUserId}
                        onShare={setSharePost}
                        onMutated={() => void loadAuthorPosts()}
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* TAB 2: POSTS */}
          {activeTab === 'POSTS' && (
            <section className={styles.sectionCard} data-testid="friend-profile-posts-section">
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Bài viết của {displayName} ({visiblePosts.length})</h2>
              </div>
              {postsLoading ? (
                <LoadingSkeleton height={160} />
              ) : visiblePosts.length === 0 ? (
                <div className={styles.lockPanel}>
                  <Users size={18} aria-hidden="true" />
                  <strong>Chưa có bài viết nào</strong>
                  <span style={{ fontSize: 12.5 }}>
                    Chưa có bài viết nào được chia sẻ trong phạm vi bạn được phép xem.
                  </span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {visiblePosts.map((post: LiveSocialPost) => (
                    <FriendPostCard
                      key={post.id}
                      post={post}
                      currentUserId={currentUserId}
                      onShare={setSharePost}
                      onMutated={() => void loadAuthorPosts()}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: ACHIEVEMENTS */}
          {activeTab === 'ACHIEVEMENTS' && (
            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Huy hiệu &amp; Chỉ số công khai</h2>
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: '#5a6b7a', lineHeight: 1.55 }}>
                {displayName} hiện đang ở <strong>Cấp {level}</strong> với <strong>{friendCount} bạn bè</strong> và{' '}
                <strong>{postCount} bài viết</strong> trong phạm vi bạn được phép xem.
                Huy hiệu trang trí bổ sung sẽ hiển thị khi có dữ liệu thật từ hệ thống thành tích.
              </p>
            </section>
          )}

          {/* TAB 4 & 5: ALBUM / MOMENTS */}
          {(activeTab === 'ALBUM' || activeTab === 'MOMENTS') && (
            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  {activeTab === 'ALBUM' ? 'Album kỷ niệm' : 'Moments'}
                </h2>
              </div>
              <div className={styles.lockPanel}>
                <ImageIcon size={20} color="#8a99a8" aria-hidden="true" />
                <strong>{activeTab === 'ALBUM' ? 'Album bạn bè' : 'Moments'} đang chờ tích hợp</strong>
                <span style={{ fontSize: 12.5 }}>
                  Chức năng Album &amp; Khoảnh khắc đang chờ tích hợp ở giai đoạn INT-01G (không dùng dữ liệu giả lập).
                </span>
              </div>
            </section>
          )}
        </div>
      </div>

      {sharePost && (
        <SharePostModal
          post={sharePost}
          onClose={() => setSharePost(null)}
          onSharedToFeed={() => void loadAuthorPosts()}
        />
      )}
    </div>
  )
}
