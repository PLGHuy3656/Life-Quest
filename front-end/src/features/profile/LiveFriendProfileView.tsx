import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Award,
  Bookmark,
  Flame,
  Globe,
  Heart,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Send,
  Share2,
  ShieldBan,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  Users
} from 'lucide-react'
import { ClothCover } from '@/features/journal/JournalPrimitives'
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
  const [activeTab, setActiveTab] = useState<'POSTS' | 'ACHIEVEMENTS' | 'ALBUM'>('POSTS')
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

  return (
    <div
      className={`${jStyles.journalSurface} ${styles.pageWrap}`}
      data-testid="live-friend-profile"
      data-relationship-status={relation}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Link to="/friends" className={styles.btnSecondary} style={{ minHeight: 34, padding: '6px 12px', fontSize: 13 }}>
          <ArrowLeft size={14} /> Bạn bè
        </Link>
        <span
          data-testid="friend-profile-relationship-badge"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 12px',
            borderRadius: 999,
            background: relation === 'ACCEPTED' ? '#e7f7f2' : '#f5f0e6',
            color: relation === 'ACCEPTED' ? '#12705f' : '#5a6b7a',
            fontSize: 12.5,
            fontWeight: 700
          }}
        >
          {relation === 'ACCEPTED' ? <UserCheck size={14} /> : <Users size={14} />}
          {relation === 'ACCEPTED'
            ? 'Bạn bè'
            : relation === 'PENDING_OUTGOING'
              ? 'Đã gửi lời mời'
              : relation === 'PENDING_INCOMING'
                ? 'Đang chờ bạn chấp nhận'
                : 'Chưa kết bạn'}
        </span>
      </div>

      {/* Warm Companion Cover Banner matching Self Profile */}
      <ClothCover color="navy" bookmark={false} className={styles.journalBanner}>
        <div className={styles.bannerTopRow}>
          <span>HỒ SƠ BẠN ĐỒNG HÀNH · {displayName.toUpperCase()} · 2026</span>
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
          <line x1="820" y1="26" x2="820" y2="10" stroke="#F26B3A" strokeWidth="2" />
          <polygon points="820,10 834,15 820,20" fill="#F26B3A" />
        </svg>
      </ClothCover>

      {/* Profile Header Card */}
      <section
        style={{
          background: '#fffdf9',
          border: '1px solid #eadfce',
          borderRadius: 20,
          padding: 22,
          marginTop: -28,
          position: 'relative',
          zIndex: 2,
          boxShadow: '0 10px 28px rgba(22, 50, 74, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ width: 76, height: 76, borderRadius: '50%', overflow: 'hidden', display: 'grid', placeItems: 'center', background: '#16324a', color: '#fff', fontWeight: 800, fontSize: 24, flexShrink: 0 }}>
              <PrivateAvatar pointer={profile.profile?.avatarUrl} initials={getInitials(displayName)} />
            </span>
            <div>
              <h1 className={styles.displayName} style={{ margin: 0 }} data-testid="friend-profile-name">{displayName}</h1>
              <p style={{ margin: '2px 0 0', fontSize: 13.5, color: '#5a6b7a' }}>
                @{profile.username}
                {profile.profile?.title ? ` · ${profile.profile.title}` : ''}
              </p>
              {profile.profile?.bio && (
                <p style={{ margin: '8px 0 0', fontSize: 14, color: '#344054', maxWidth: 520, lineHeight: 1.5 }}>
                  {profile.profile.bio}
                </p>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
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
                className={styles.btnPrimary}
                data-testid="friend-profile-accept-btn"
              >
                <UserCheck size={14} /> Chấp nhận kết bạn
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

        {/* Authorized Public Stats Only (No private XP/Coin/Heart/email/Tasks/Proofs) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: 10,
            paddingTop: 12,
            borderTop: '1px solid #f0e6d8'
          }}
        >
          <div style={{ padding: '10px 14px', borderRadius: 14, background: '#fbf7ef', border: '1px solid #efe6d8' }}>
            <div style={{ fontSize: 12, color: '#667085', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={13} color="#f26b3a" /> Cấp độ
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#16324a', marginTop: 2 }}>Lv.{level}</div>
          </div>
          <div style={{ padding: '10px 14px', borderRadius: 14, background: '#fbf7ef', border: '1px solid #efe6d8' }}>
            <div style={{ fontSize: 12, color: '#667085', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Users size={13} color="#168c78" /> Bạn bè
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#16324a', marginTop: 2 }}>{friendCount}</div>
          </div>
          <div style={{ padding: '10px 14px', borderRadius: 14, background: '#fbf7ef', border: '1px solid #efe6d8' }}>
            <div style={{ fontSize: 12, color: '#667085', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Award size={13} color="#f26b3a" /> Bài viết hiển thị
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#16324a', marginTop: 2 }}>{postCount}</div>
          </div>
          <div style={{ padding: '10px 14px', borderRadius: 14, background: '#fbf7ef', border: '1px solid #efe6d8' }}>
            <div style={{ fontSize: 12, color: '#667085', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Flame size={13} color="#16324a" /> Tham gia
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#16324a', marginTop: 4 }}>
              {new Date(profile.joinedAt).toLocaleDateString('vi-VN')}
            </div>
          </div>
        </div>

        {notice && <div role="status" style={{ padding: '9px 12px', borderRadius: 10, background: '#ecfdf3', color: '#067647', fontSize: 13, fontWeight: 600 }}>{notice}</div>}
        {errorMsg && <div role="alert" style={{ padding: '9px 12px', borderRadius: 10, background: '#fef3f2', color: '#b42318', fontSize: 13 }}>{errorMsg}</div>}
      </section>

      {/* Profile Content Tabs (No Saved tab on another user's profile!) */}
      <div
        role="tablist"
        aria-label="Nội dung hồ sơ bạn bè"
        style={{ display: 'flex', gap: 8, marginTop: 18, marginBottom: 14 }}
      >
        {(
          [
            { id: 'POSTS', label: `Bài viết (${visiblePosts.length})` },
            { id: 'ACHIEVEMENTS', label: 'Thành tích công khai' },
            { id: 'ALBUM', label: 'Album & Khoảnh khắc' }
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            style={{
              padding: '9px 16px',
              borderRadius: 999,
              border: activeTab === t.id ? '1.5px solid #16324a' : '1px solid #e2d6c3',
              background: activeTab === t.id ? '#16324a' : '#fffdf9',
              color: activeTab === t.id ? '#fffdf9' : '#475467',
              fontSize: 13.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'POSTS' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="friend-profile-posts-section">
          {postsLoading ? (
            <LoadingSkeleton height={160} />
          ) : visiblePosts.length === 0 ? (
            <div
              style={{
                background: '#fffdf9',
                border: '1px dashed #dfd3c0',
                borderRadius: 16,
                padding: 28,
                textAlign: 'center',
                color: '#5a6b7a',
                fontSize: 14
              }}
            >
              Chưa có bài viết nào được chia sẻ trong phạm vi bạn được phép xem.
            </div>
          ) : (
            visiblePosts.map((post: LiveSocialPost) => (
              <FriendPostCard
                key={post.id}
                post={post}
                currentUserId={currentUserId}
                onShare={setSharePost}
                onMutated={() => void loadAuthorPosts()}
              />
            ))
          )}
        </section>
      )}

      {activeTab === 'ACHIEVEMENTS' && (
        <section
          style={{
            background: '#fffdf9',
            border: '1px solid #eadfce',
            borderRadius: 16,
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 8
          }}
        >
          <h3 style={{ margin: 0, fontSize: 15.5, color: '#16324a' }}>Chỉ số công khai đã xác thực</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: '#5a6b7a', lineHeight: 1.55 }}>
            {displayName} hiện đang ở <strong>Cấp {level}</strong> với <strong>{friendCount} bạn bè</strong> và{' '}
            <strong>{postCount} bài viết</strong> trong phạm vi bạn được phép xem.
            Huy hiệu trang trí bổ sung sẽ hiển thị khi có dữ liệu thật từ hệ thống thành tích.
          </p>
        </section>
      )}

      {activeTab === 'ALBUM' && (
        <section
          style={{
            background: '#fffdf9',
            border: '1px dashed #dfd3c0',
            borderRadius: 16,
            padding: 24,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            color: '#5a6b7a',
            fontSize: 13.5
          }}
        >
          <ImageIcon size={20} color="#8a99a8" />
          <span>Chức năng Album & Khoảnh khắc đang chờ tích hợp ở giai đoạn INT-01G.</span>
        </section>
      )}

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
