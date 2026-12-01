import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, Globe, Heart, Lock, MessageCircle, Share2, Users } from 'lucide-react'
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { useSocialMutations } from '@/hooks/useSocialData'
import { socialApi, type LiveSocialPost } from '@/services/api/socialApi'
import { useAuthStore } from '@/stores/authStore'
import { formatNotificationTimestamp } from '@/features/notifications/notificationPresentation'
import { SharePostModal } from './SharePostModal'

function DetailImage({ url, alt }: { url: string; alt: string }) {
  const src = usePrivatePhoto(url)
  if (!src) {
    return (
      <div style={{ height: 220, borderRadius: 14, background: '#f5f2eb', display: 'grid', placeItems: 'center', color: '#667085', fontSize: 13 }}>
        Đang tải ảnh...
      </div>
    )
  }
  return <img src={src} alt={alt} style={{ width: '100%', maxHeight: 460, objectFit: 'cover', borderRadius: 14, display: 'block' }} />
}

export function PostDetailPage() {
  const { postId = '' } = useParams<{ postId: string }>()
  const currentUserId = useAuthStore((s) => s.user?.id ?? '')
  const socialMutations = useSocialMutations()
  const [post, setPost] = useState<LiveSocialPost | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [shareOpen, setShareOpen] = useState(false)

  const loadPost = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await socialApi.getPostById(postId)
      setPost(data)
    } catch {
      setPost(null)
      setError('Bài viết không tồn tại hoặc bạn không có quyền xem bài viết này.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!postId) return
    void loadPost()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId])

  if (loading) {
    return (
      <div style={{ maxWidth: 740, margin: '0 auto', padding: '24px 16px' }} data-testid="post-detail-loading">
        <LoadingSkeleton height={260} />
      </div>
    )
  }

  if (error || !post) {
    return (
      <div style={{ maxWidth: 740, margin: '0 auto', padding: '24px 16px' }} data-testid="post-detail-unavailable">
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 14, color: '#16324a', fontWeight: 700, textDecoration: 'none' }}>
          <ArrowLeft size={16} /> Quay lại Bảng tin
        </Link>
        <ErrorBanner error={new Error(error || 'Bạn không có quyền truy cập bài viết này.')} />
      </div>
    )
  }

  const authorName = post.user.profile?.displayName || post.user.username
  const hasLiked = post.reactions.some((r) => r.userId === currentUserId && r.reactionType === 'LIKE')
  const reactionCount = post._count?.reactions ?? post.reactions.length
  const commentCount = post._count?.comments ?? 0
  const isSaved = Boolean(post.isSavedByMe)

  return (
    <div style={{ maxWidth: 740, margin: '0 auto', padding: '20px 16px 48px', display: 'flex', flexDirection: 'column', gap: 16 }} data-testid="post-detail-page">
      <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#16324a', fontWeight: 700, textDecoration: 'none', fontSize: 14 }}>
        <ArrowLeft size={16} /> Quay lại Bảng tin
      </Link>

      <article
        style={{
          background: '#fffdf9',
          border: '1px solid #eadfce',
          borderRadius: 20,
          padding: 22,
          boxShadow: '0 8px 24px rgba(22, 50, 74, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}
      >
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Link to={`/profile/${post.user.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'inherit' }}>
            <span style={{ width: 44, height: 44, borderRadius: '50%', overflow: 'hidden', display: 'grid', placeItems: 'center', background: '#16324a', color: '#fff', fontWeight: 700, fontSize: 15, flexShrink: 0 }}>
              <PrivateAvatar pointer={post.user.profile?.avatarUrl} initials={authorName.slice(0, 2).toUpperCase()} />
            </span>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#16324a' }}>{authorName}</div>
              <div style={{ fontSize: 12.5, color: '#667085' }}>
                @{post.user.username} · {formatNotificationTimestamp(post.createdAt)}
              </div>
            </div>
          </Link>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#5a6b7a', padding: '4px 10px', borderRadius: 999, background: '#f5f0e6' }}>
            {post.visibility === 'PUBLIC' ? <Globe size={12} /> : post.visibility === 'PRIVATE' ? <Lock size={12} /> : <Users size={12} />}
            {post.visibility === 'PUBLIC' ? 'Công khai' : post.visibility === 'PRIVATE' ? 'Chỉ mình tôi' : 'Bạn bè'}
          </span>
        </header>

        {post.caption && (
          <p style={{ margin: 0, fontSize: 15, color: '#16324a', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
            {post.caption}
          </p>
        )}

        {post.media && post.media.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: post.media.length > 1 ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: 10 }}>
            {post.media.map((pm) => (
              <DetailImage key={pm.id} url={pm.contentUrl} alt={post.caption || 'Ảnh bài viết'} />
            ))}
          </div>
        )}

        <footer style={{ display: 'flex', alignItems: 'center', gap: 16, paddingTop: 10, borderTop: '1px solid #f0e6d8' }}>
          <button
            type="button"
            onClick={async () => {
              await socialMutations.toggleReaction.mutateAsync({ postId: post.id, reactionType: 'LIKE' })
              await loadPost()
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', color: hasLiked ? '#f26b3a' : '#475467', fontWeight: 700, fontSize: 13.5 }}
          >
            <Heart size={16} fill={hasLiked ? '#f26b3a' : 'none'} />
            <span>{reactionCount}</span>
          </button>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#475467', fontSize: 13.5 }}>
            <MessageCircle size={16} />
            <span>{commentCount}</span>
          </span>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', color: '#475467', fontWeight: 600, fontSize: 13.5 }}
          >
            <Share2 size={16} />
            <span>Chia sẻ</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await socialMutations.toggleSavePost.mutateAsync(post.id)
              await loadPost()
            }}
            style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', color: isSaved ? '#168c78' : '#475467', fontWeight: 700, fontSize: 13.5 }}
          >
            <Bookmark size={16} fill={isSaved ? '#168c78' : 'none'} />
            <span>{isSaved ? 'Đã lưu' : 'Lưu'}</span>
          </button>
        </footer>
      </article>

      {shareOpen && <SharePostModal post={post} onClose={() => setShareOpen(false)} />}
    </div>
  )
}
