import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  Globe,
  Heart,
  Lock,
  MessageCircle,
  ShieldBan,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X
} from 'lucide-react'
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { useFriendMutations, useFriendProfileQuery } from '@/hooks/useFriendsData'
import { useSocialMutations } from '@/hooks/useSocialData'
import { useAuthStore } from '@/stores/authStore'
import { formatNotificationTimestamp } from '@/features/notifications/notificationPresentation'
import type { LiveSocialPost } from '@/services/api/socialApi'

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
          height: 160,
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
        maxHeight: 280,
        objectFit: 'cover',
        borderRadius: 12,
        display: 'block'
      }}
    />
  )
}

function FriendPostCard({ post, currentUserId }: { post: LiveSocialPost; currentUserId: string }) {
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
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 10
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#667085' }}>
        <span>{formatNotificationTimestamp(post.createdAt)}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {post.visibility === 'PUBLIC' ? <Globe size={12} /> : post.visibility === 'PRIVATE' ? <Lock size={12} /> : <Users size={12} />}
          {post.visibility === 'PUBLIC' ? 'Công khai' : post.visibility === 'PRIVATE' ? 'Chỉ mình tôi' : 'Bạn bè'}
        </span>
      </div>
      {post.caption && (
        <p style={{ margin: 0, fontSize: 14, color: '#16324a', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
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
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingTop: 4, borderTop: '1px solid #f2ebe0' }}>
        <button
          type="button"
          onClick={() => void socialMutations.toggleReaction.mutateAsync({ postId: post.id, reactionType: 'LIKE' })}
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
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#475467', fontSize: 13 }}>
          <MessageCircle size={15} />
          <span>{commentCount}</span>
        </span>
        <button
          type="button"
          onClick={() => void socialMutations.toggleSavePost.mutateAsync(post.id)}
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
  const currentUserId = useAuthStore((s) => s.user?.id ?? '')
  const profileQuery = useFriendProfileQuery(friendId)
  const friendMutations = useFriendMutations()
  const [notice, setNotice] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const runAction = async (fn: () => Promise<unknown>, successText: string) => {
    setNotice(null)
    setErrorMsg(null)
    try {
      await fn()
      setNotice(successText)
      await profileQuery.refetch()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể thực hiện thao tác.')
    }
  }

  if (profileQuery.isLoading) {
    return (
      <div style={{ maxWidth: 820, margin: '0 auto', padding: '20px 16px' }} data-testid="live-friend-profile-loading">
        <LoadingSkeleton height={220} />
      </div>
    )
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div style={{ maxWidth: 820, margin: '0 auto', padding: '20px 16px' }} data-testid="live-friend-profile-error">
        <Link
          to="/friends"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 14, color: '#16324a', textDecoration: 'none', fontWeight: 600 }}
        >
          <ArrowLeft size={16} /> Quay lại Bạn bè
        </Link>
        <ErrorBanner
          error={profileQuery.error ?? new Error('Không thể xem hồ sơ người dùng này.')}
          onRetry={() => void profileQuery.refetch()}
        />
      </div>
    )
  }

  const data = profileQuery.data
  const displayName = data.profile.displayName || data.username
  const busy =
    friendMutations.sendRequest.isPending ||
    friendMutations.acceptRequest.isPending ||
    friendMutations.rejectRequest.isPending ||
    friendMutations.cancelRequest.isPending ||
    friendMutations.removeFriend.isPending ||
    friendMutations.blockUser.isPending

  return (
    <div
      style={{ maxWidth: 840, margin: '0 auto', padding: '20px 16px 48px', display: 'flex', flexDirection: 'column', gap: 18 }}
      data-testid="live-friend-profile"
      data-relationship-status={data.relationshipStatus}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Link
          to="/friends"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#16324a', textDecoration: 'none', fontWeight: 700, fontSize: 14 }}
        >
          <ArrowLeft size={16} /> Quay lại Bạn bè
        </Link>
        <span style={{ fontSize: 12, color: '#667085' }}>Hồ sơ bạn bè · Dữ liệu riêng tư (Task/Proof/Lịch) được ẩn hoàn toàn</span>
      </div>

      <section
        style={{
          background: '#fffdf9',
          border: '1px solid #eadfce',
          borderRadius: 20,
          padding: 22,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 18,
          alignItems: 'center'
        }}
      >
        <div
          style={{
            width: 76,
            height: 76,
            borderRadius: '50%',
            overflow: 'hidden',
            background: '#e6f6f2',
            color: '#168c78',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 800,
            fontSize: 22,
            flexShrink: 0
          }}
        >
          <PrivateAvatar pointer={data.profile.avatarUrl} initials={getInitials(displayName)} />
        </div>

        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: 22, color: '#16324a' }} data-testid="friend-profile-name">
              {displayName}
            </h1>
            <span style={{ fontSize: 13, color: '#667085' }}>@{data.username}</span>
            {data.profile.title && (
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  background: '#fef6e4',
                  color: '#b47412',
                  padding: '2px 10px',
                  borderRadius: 999
                }}
              >
                {data.profile.title}
              </span>
            )}
          </div>
          {data.profile.bio && (
            <p style={{ margin: '6px 0 0', fontSize: 14, color: '#475467', lineHeight: 1.5 }} data-testid="friend-profile-bio">
              {data.profile.bio}
            </p>
          )}
          <div style={{ display: 'flex', gap: 16, marginTop: 10, fontSize: 13, color: '#475467', flexWrap: 'wrap' }}>
            {data.stats.level != null && <span><strong>Lv.{data.stats.level}</strong></span>}
            {data.stats.friendCount != null && <span><strong>{data.stats.friendCount}</strong> bạn bè</span>}
            <span><strong>{data.stats.postCount}</strong> bài viết hiển thị</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {data.relationshipStatus === 'NONE' && (
            <button
              type="button"
              disabled={busy}
              data-testid="friend-profile-add-btn"
              onClick={() => void runAction(() => friendMutations.sendRequest.mutateAsync(data.id), 'Đã gửi lời mời kết bạn.')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: '#16324a', color: '#fff', border: 'none', borderRadius: 10, padding: '8px 14px', fontWeight: 700, cursor: 'pointer'
              }}
            >
              <UserPlus size={15} /> Kết bạn
            </button>
          )}
          {data.relationshipStatus === 'PENDING_OUTGOING' && data.friendshipId && (
            <button
              type="button"
              disabled={busy}
              data-testid="friend-profile-cancel-btn"
              onClick={() => void runAction(() => friendMutations.cancelRequest.mutateAsync(data.friendshipId!), 'Đã hủy lời mời kết bạn.')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: '#f2f4f7', color: '#344054', border: '1px solid #d0d5dd', borderRadius: 10, padding: '8px 14px', fontWeight: 700, cursor: 'pointer'
              }}
            >
              <X size={15} /> Hủy lời mời
            </button>
          )}
          {data.relationshipStatus === 'PENDING_INCOMING' && data.friendshipId && (
            <>
              <button
                type="button"
                disabled={busy}
                data-testid="friend-profile-accept-btn"
                onClick={() => void runAction(() => friendMutations.acceptRequest.mutateAsync(data.friendshipId!), 'Đã chấp nhận lời mời kết bạn!')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  background: '#168c78', color: '#fff', border: 'none', borderRadius: 10, padding: '8px 14px', fontWeight: 700, cursor: 'pointer'
                }}
              >
                <UserCheck size={15} /> Chấp nhận
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="friend-profile-reject-btn"
                onClick={() => void runAction(() => friendMutations.rejectRequest.mutateAsync(data.friendshipId!), 'Đã từ chối lời mời.')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  background: '#f2f4f7', color: '#344054', border: '1px solid #d0d5dd', borderRadius: 10, padding: '8px 14px', fontWeight: 700, cursor: 'pointer'
                }}
              >
                Từ chối
              </button>
            </>
          )}
          {data.relationshipStatus === 'ACCEPTED' && (
            <button
              type="button"
              disabled={busy}
              data-testid="friend-profile-unfriend-btn"
              onClick={() => void runAction(() => friendMutations.removeFriend.mutateAsync(data.id), 'Đã hủy kết bạn.')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: '#f2f4f7', color: '#344054', border: '1px solid #d0d5dd', borderRadius: 10, padding: '8px 14px', fontWeight: 700, cursor: 'pointer'
              }}
            >
              <UserMinus size={15} /> Hủy kết bạn
            </button>
          )}
          {data.relationshipStatus !== 'SELF' && (
            <button
              type="button"
              disabled={busy}
              data-testid="friend-profile-block-btn"
              onClick={() => void runAction(() => friendMutations.blockUser.mutateAsync(data.id), 'Đã chặn người dùng này.')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: '#fff1f0', color: '#b42318', border: '1px solid #fecdca', borderRadius: 10, padding: '8px 14px', fontWeight: 700, cursor: 'pointer'
              }}
            >
              <ShieldBan size={15} /> Chặn
            </button>
          )}
        </div>
      </section>

      {notice && (
        <div role="status" style={{ background: '#e6f6f2', color: '#168c78', padding: '10px 14px', borderRadius: 12, fontSize: 13.5, fontWeight: 600 }}>
          {notice}
        </div>
      )}
      {errorMsg && (
        <div role="alert" style={{ background: '#fff1f0', color: '#b42318', padding: '10px 14px', borderRadius: 12, fontSize: 13.5, fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-label="Bài viết được phép xem">
        <h2 style={{ margin: 0, fontSize: 16, color: '#16324a' }}>Bài viết được phép xem</h2>
        {data.posts.length === 0 ? (
          <div
            data-testid="friend-profile-posts-empty"
            style={{
              background: '#fffdf9',
              border: '1px solid #eadfce',
              borderRadius: 16,
              padding: 22,
              textAlign: 'center',
              color: '#667085',
              fontSize: 13.5
            }}
          >
            {data.canViewPosts
              ? 'Người dùng này chưa có bài viết nào hiển thị với bạn.'
              : 'Hồ sơ đang giới hạn quyền riêng tư. Hãy kết bạn để xem các bài viết dành cho bạn bè.'}
          </div>
        ) : (
          data.posts.map((post) => (
            <FriendPostCard key={post.id} post={post} currentUserId={currentUserId} />
          ))
        )}
      </section>

      <div style={{ fontSize: 12.5, color: '#667085', background: '#faf6ef', borderRadius: 12, padding: '10px 14px', border: '1px dashed #e2d5c1' }}>
        Album kỷ niệm (INT-01G) và Thành tựu sẽ hiển thị trực tiếp sau khi các module tương ứng được tích hợp.
      </div>
    </div>
  )
}
