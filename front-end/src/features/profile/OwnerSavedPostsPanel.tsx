import { Link } from 'react-router-dom'
import { Bookmark, ExternalLink, Globe, Lock, Users } from 'lucide-react'
import { LoadingSkeleton } from '@/components/ui/StateViews'
import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { useSavedPostsQuery, useSocialMutations } from '@/hooks/useSocialData'
import { formatNotificationTimestamp } from '@/features/notifications/notificationPresentation'

function SavedThumb({ url }: { url: string }) {
  const src = usePrivatePhoto(url)
  if (!src) return null
  return (
    <img
      src={src}
      alt="Ảnh bài viết đã lưu"
      style={{ width: 84, height: 84, borderRadius: 12, objectFit: 'cover', flexShrink: 0, border: '1px solid #eadfce' }}
    />
  )
}

export function OwnerSavedPostsPanel() {
  const savedQuery = useSavedPostsQuery(true)
  const mutations = useSocialMutations()
  const posts = savedQuery.data?.posts ?? []

  if (savedQuery.isLoading) {
    return (
      <div data-testid="profile-saved-loading">
        <LoadingSkeleton height={160} />
      </div>
    )
  }

  if (posts.length === 0) {
    return (
      <div
        data-testid="profile-saved-empty"
        style={{
          background: '#fffdf9',
          border: '1px dashed #dfd3c0',
          borderRadius: 16,
          padding: 32,
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          color: '#5a6b7a'
        }}
      >
        <Bookmark size={24} color="#8a99a8" />
        <strong style={{ color: '#16324a', fontSize: 15 }}>Chưa có bài viết đã lưu</strong>
        <span style={{ fontSize: 13 }}>
          Nhấn &quot;Lưu&quot; ở bất kỳ bài viết nào trên Bảng tin để lưu lại riêng cho bạn tại đây.
        </span>
        <Link
          to="/"
          style={{
            marginTop: 6,
            padding: '8px 14px',
            borderRadius: 999,
            background: '#16324a',
            color: '#fffdf9',
            fontSize: 13,
            fontWeight: 700,
            textDecoration: 'none'
          }}
        >
          Khám phá Bảng tin
        </Link>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="profile-saved-list">
      {posts.map((post) => {
        const authorName = post.user.profile?.displayName || post.user.username
        const firstMedia = post.media?.[0]
        return (
          <article
            key={post.id}
            data-testid="profile-saved-item"
            data-post-id={post.id}
            style={{
              background: '#fffdf9',
              border: '1px solid #eadfce',
              borderRadius: 16,
              padding: 16,
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 14
            }}
          >
            <div style={{ display: 'flex', gap: 12, flex: 1, minWidth: 0 }}>
              {firstMedia && <SavedThumb url={firstMedia.contentUrl} />}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ width: 26, height: 26, borderRadius: '50%', overflow: 'hidden', display: 'inline-grid', placeItems: 'center', background: '#16324a', color: '#fff', fontWeight: 700, fontSize: 10.5, flexShrink: 0 }}>
                    <PrivateAvatar
                      pointer={post.user.profile?.avatarUrl}
                      initials={authorName.slice(0, 2).toUpperCase()}
                    />
                  </span>
                  <Link
                    to={`/profile/${post.user.id}`}
                    style={{ fontWeight: 700, fontSize: 13.5, color: '#16324a', textDecoration: 'none' }}
                  >
                    {authorName}
                  </Link>
                  <span style={{ fontSize: 12, color: '#667085' }}>
                    · {formatNotificationTimestamp(post.createdAt)}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11.5, color: '#667085' }}>
                    {post.visibility === 'PUBLIC' ? <Globe size={11} /> : post.visibility === 'PRIVATE' ? <Lock size={11} /> : <Users size={11} />}
                    {post.visibility === 'PUBLIC' ? 'Công khai' : post.visibility === 'PRIVATE' ? 'Chỉ mình tôi' : 'Bạn bè'}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 14, color: '#16324a', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {post.caption || 'Bài viết kèm hình ảnh'}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 2 }}>
                  <Link
                    to={`/posts/${post.id}`}
                    data-testid={`saved-open-post-${post.id}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: '#16324a',
                      textDecoration: 'none'
                    }}
                  >
                    <ExternalLink size={13} /> Xem bài viết gốc
                  </Link>
                  <button
                    type="button"
                    disabled={mutations.toggleSavePost.isPending}
                    onClick={() => void mutations.toggleSavePost.mutateAsync(post.id)}
                    data-testid={`saved-remove-btn-${post.id}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: '#b42318'
                    }}
                  >
                    <Bookmark size={13} fill="#b42318" /> Bỏ lưu
                  </button>
                </div>
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}
