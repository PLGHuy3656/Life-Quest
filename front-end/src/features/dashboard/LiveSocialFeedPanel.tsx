import { Link, useSearchParams } from 'react-router-dom'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  Bookmark,
  Globe,
  Heart,
  ImagePlus,
  Lock,
  MessageCircle,
  Pencil,
  Send,
  Share2,
  Trash2,
  Users,
  X
} from 'lucide-react'
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { NOTIFICATION_TARGET_ID, formatNotificationTimestamp } from '@/features/notifications/notificationPresentation'
import {
  usePostCommentsQuery,
  useSavedPostsQuery,
  useSocialFeedQuery,
  useSocialPostQuery,
  useSocialMutations
} from '@/hooks/useSocialData'
import type { LiveSocialPost, LiveSocialPostMedia } from '@/services/api/socialApi'
import { mediaApi, PHOTO_ACCEPT, PHOTO_LIMIT, type SocialPhotoUploadResult } from '@/services/api/mediaApi'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import { useUserMeQuery } from '@/hooks/useDashboardData'
import type { PrivacyMode } from '@/types/domain'
import { SharePostModal } from './SharePostModal'
import styles from './LiveSocialFeedPanel.module.css'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function getVisibilityLabel(visibility: PrivacyMode): string {
  if (visibility === 'PUBLIC') return 'Công khai'
  if (visibility === 'PRIVATE') return 'Chỉ mình tôi'
  return 'Bạn bè'
}

function AuthenticatedSocialImage({
  url,
  alt,
  onOpenLightbox,
  compact = false
}: {
  url: string
  alt: string
  onOpenLightbox?: (src: string, alt: string) => void
  compact?: boolean
}) {
  const src = usePrivatePhoto(url)
  if (!src) {
    return <LoadingSkeleton height={compact ? 84 : 180} />
  }
  return (
    <img
      src={src}
      alt={alt}
      data-testid="live-social-post-image"
      onClick={() => onOpenLightbox?.(src, alt)}
      style={{
        width: '100%',
        height: compact ? 84 : undefined,
        maxHeight: compact ? 84 : 360,
        objectFit: 'cover',
        borderRadius: 12,
        display: 'block',
        cursor: onOpenLightbox ? 'zoom-in' : 'default'
      }}
    />
  )
}

function PostMediaGrid({
  media,
  caption,
  onOpenLightbox
}: {
  media?: LiveSocialPostMedia[]
  caption: string | null
  onOpenLightbox: (src: string, alt: string) => void
}) {
  if (!media || media.length === 0) return null
  return (
    <div
      data-testid="live-social-post-media-grid"
      style={{
        display: 'grid',
        gridTemplateColumns: media.length > 1 ? 'repeat(2, minmax(0, 1fr))' : '1fr',
        gap: 8,
        marginTop: 8
      }}
    >
      {media.map((pm) => (
        <AuthenticatedSocialImage
          key={pm.id}
          url={pm.contentUrl}
          alt={caption ? `Ảnh bài viết: ${caption.slice(0, 48)}` : 'Ảnh bài viết LifeQuest'}
          onOpenLightbox={onOpenLightbox}
        />
      ))}
    </div>
  )
}

interface LivePostCardProps {
  post: LiveSocialPost
  currentUserId: string
  onFeedback: (msg: { kind: 'ok' | 'err' | 'pending'; text: string }) => void
  onOpenLightbox: (src: string, alt: string) => void
  onOpenShare: (post: LiveSocialPost) => void
}

function LivePostCard({ post, currentUserId, onFeedback, onOpenLightbox, onOpenShare }: LivePostCardProps) {
  const mutations = useSocialMutations()
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [commentDraft, setCommentDraft] = useState('')
  const [editing, setEditing] = useState(false)
  const [editCaption, setEditCaption] = useState(post.caption ?? '')
  const [editVisibility, setEditVisibility] = useState<PrivacyMode>(post.visibility)

  const commentsQuery = usePostCommentsQuery(post.id, commentsOpen)

  const isOwner = post.userId === currentUserId
  const authorName = post.user.profile?.displayName?.trim() || post.user.username
  const hasLiked = post.reactions.some(
    (r) => r.userId === currentUserId && r.reactionType === 'LIKE'
  )
  const reactionCount = post._count?.reactions ?? post.reactions.length
  const commentCount = post._count?.comments ?? 0

  const handleToggleLike = async () => {
    try {
      await mutations.toggleReaction.mutateAsync({ postId: post.id, reactionType: 'LIKE' })
    } catch (err) {
      onFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể cập nhật cảm xúc.'
      })
    }
  }

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = editCaption.trim()
    if (!trimmed) {
      onFeedback({ kind: 'err', text: 'Nội dung bài viết không được để trống.' })
      return
    }
    try {
      await mutations.updatePost.mutateAsync({
        postId: post.id,
        caption: trimmed,
        visibility: editVisibility
      })
      setEditing(false)
      onFeedback({ kind: 'ok', text: 'Đã cập nhật bài viết.' })
    } catch (err) {
      onFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể cập nhật bài viết.'
      })
    }
  }

  const handleDeletePost = async () => {
    try {
      await mutations.deletePost.mutateAsync(post.id)
      onFeedback({ kind: 'ok', text: 'Đã xóa bài viết khỏi bảng tin.' })
    } catch (err) {
      onFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể xóa bài viết.'
      })
    }
  }

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = commentDraft.trim()
    if (!trimmed) return
    try {
      await mutations.addComment.mutateAsync({ postId: post.id, content: trimmed })
      setCommentDraft('')
    } catch (err) {
      onFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể gửi bình luận.'
      })
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    try {
      await mutations.deleteComment.mutateAsync({ commentId, postId: post.id })
    } catch (err) {
      onFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể xóa bình luận.'
      })
    }
  }

  return (
    <article
      className={styles.postCard}
      data-testid="live-social-post"
      data-post-id={post.id}
      data-visibility={post.visibility}
    >
      <header className={styles.postHeader}>
        <Link
          to={post.user.id === currentUserId ? '/profile' : `/profile/${post.user.id}`}
          className={`${styles.postAvatar} ${styles.toneTeal}`}
          aria-label={`Xem hồ sơ ${authorName}`}
          style={{ textDecoration: 'none' }}
        >
          <PrivateAvatar pointer={post.user.profile?.avatarUrl} initials={getInitials(authorName)} />
        </Link>
        <div className={styles.postMeta}>
          <div className={styles.postAuthorLine}>
            <Link
              to={post.user.id === currentUserId ? '/profile' : `/profile/${post.user.id}`}
              className={styles.postAuthor}
              style={{ textDecoration: 'none', color: 'inherit' }}
              data-testid="post-author-link"
            >
              {authorName}
            </Link>
            <span className={styles.postHandle}>@{post.user.username}</span>
            <span className={styles.postDot} aria-hidden="true">
              ·
            </span>
            <Link
              to={`/posts/${post.id}`}
              className={styles.postTime}
              style={{ textDecoration: 'none' }}
              data-testid="post-permalink"
            >
              <time dateTime={post.createdAt}>
                {formatNotificationTimestamp(post.createdAt)}
              </time>
            </Link>
          </div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 11.5,
              color: '#667085',
              fontWeight: 600
            }}
          >
            {post.visibility === 'PUBLIC' ? (
              <Globe size={11} aria-hidden="true" />
            ) : post.visibility === 'PRIVATE' ? (
              <Lock size={11} aria-hidden="true" />
            ) : (
              <Users size={11} aria-hidden="true" />
            )}
            {getVisibilityLabel(post.visibility)}
          </span>
        </div>

        {isOwner && !editing && (
          <div style={{ display: 'inline-flex', gap: 6 }}>
            <button
              type="button"
              className={styles.toolBtn}
              onClick={() => {
                setEditCaption(post.caption ?? '')
                setEditVisibility(post.visibility)
                setEditing(true)
              }}
              aria-label="Chỉnh sửa bài viết"
              data-testid="post-edit-btn"
            >
              <Pencil size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              onClick={() => void handleDeletePost()}
              disabled={mutations.deletePost.isPending}
              aria-label="Xóa bài viết"
              data-testid="post-delete-btn"
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          </div>
        )}
      </header>

      {editing ? (
        <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <textarea
            className={styles.composerTextarea}
            value={editCaption}
            onChange={(e) => setEditCaption(e.target.value)}
            rows={3}
            data-testid="post-edit-textarea"
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <select
              className={styles.privacySelect}
              value={editVisibility}
              onChange={(e) => setEditVisibility(e.target.value as PrivacyMode)}
              aria-label="Chế độ hiển thị khi sửa"
            >
              <option value="FRIENDS">Bạn bè</option>
              <option value="PUBLIC">Công khai</option>
              <option value="PRIVATE">Chỉ mình tôi</option>
            </select>
            <div style={{ display: 'inline-flex', gap: 6 }}>
              <button type="button" className={styles.toolBtn} onClick={() => setEditing(false)}>
                Hủy
              </button>
              <button
                type="submit"
                className={styles.postBtn}
                disabled={mutations.updatePost.isPending}
                data-testid="post-edit-save-btn"
              >
                Lưu
              </button>
            </div>
          </div>
        </form>
      ) : (
        <p className={styles.postCaption} data-testid="post-caption">
          {post.caption}
        </p>
      )}

      <PostMediaGrid media={post.media} caption={post.caption} onOpenLightbox={onOpenLightbox} />

      {post.sharedPost && (
        <div
          data-testid="live-shared-post-card"
          style={{
            marginTop: 8,
            padding: 12,
            borderRadius: 12,
            border: '1px solid #eadfce',
            background: '#faf6ef'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#475467', marginBottom: 4 }}>
            <strong style={{ color: '#16324a' }}>
              {post.sharedPost.user.profile?.displayName?.trim() || post.sharedPost.user.username}
            </strong>
            <span>@{post.sharedPost.user.username}</span>
            <span>· {formatNotificationTimestamp(post.sharedPost.createdAt)}</span>
          </div>
          {post.sharedPost.caption && (
            <p style={{ margin: 0, fontSize: 13.5, color: '#16324a', whiteSpace: 'pre-wrap' }}>
              {post.sharedPost.caption}
            </p>
          )}
          <PostMediaGrid
            media={post.sharedPost.media}
            caption={post.sharedPost.caption}
            onOpenLightbox={onOpenLightbox}
          />
        </div>
      )}

      {post.sharedPostUnavailable && !post.sharedPost && (
        <div
          data-testid="live-shared-post-unavailable"
          style={{
            marginTop: 8,
            padding: 10,
            borderRadius: 10,
            border: '1px dashed #d5c7b2',
            background: '#faf6ef',
            fontSize: 12.5,
            color: '#667085'
          }}
        >
          Bài viết gốc không còn khả dụng hoặc đã thay đổi quyền riêng tư.
        </div>
      )}

      <div className={styles.postActions}>
        <button
          type="button"
          className={styles.actionBtn}
          style={hasLiked ? { color: '#f26b3a', fontWeight: 800 } : undefined}
          onClick={() => void handleToggleLike()}
          disabled={mutations.toggleReaction.isPending}
          aria-pressed={hasLiked}
          data-testid="post-like-btn"
        >
          <Heart size={15} fill={hasLiked ? '#f26b3a' : 'none'} aria-hidden="true" />
          <span data-testid="post-like-count">{reactionCount}</span>
        </button>

        <button
          type="button"
          className={styles.actionBtn}
          onClick={() => setCommentsOpen((v) => !v)}
          aria-expanded={commentsOpen}
          data-testid="post-comment-toggle-btn"
        >
          <MessageCircle size={15} aria-hidden="true" />
          <span data-testid="post-comment-count">{commentCount}</span>
        </button>

        <button
          type="button"
          className={styles.actionBtn}
          onClick={() => onOpenShare(post)}
          data-testid="post-share-btn"
        >
          <Share2 size={15} aria-hidden="true" />
          <span>Chia sẻ{post._count?.shares ? ` (${post._count.shares})` : ''}</span>
        </button>

        <button
          type="button"
          className={styles.actionBtn}
          style={post.isSavedByMe ? { color: '#168c78', fontWeight: 800 } : undefined}
          aria-pressed={Boolean(post.isSavedByMe)}
          disabled={mutations.toggleSavePost.isPending}
          onClick={async () => {
            try {
              const res = await mutations.toggleSavePost.mutateAsync(post.id)
              onFeedback({
                kind: 'ok',
                text: res.saved ? 'Đã lưu bài viết vào danh sách Đã lưu.' : 'Đã bỏ lưu bài viết.'
              })
            } catch (err) {
              onFeedback({
                kind: 'err',
                text: err instanceof Error ? err.message : 'Không thể cập nhật trạng thái lưu.'
              })
            }
          }}
          data-testid="post-save-btn"
        >
          <Bookmark size={15} fill={post.isSavedByMe ? '#168c78' : 'none'} aria-hidden="true" />
          <span>{post.isSavedByMe ? 'Đã lưu' : 'Lưu'}</span>
        </button>
      </div>

      {commentsOpen && (
        <div className={styles.commentsBox} data-testid="post-comments-box">
          {commentsQuery.isLoading ? (
            <LoadingSkeleton height={44} />
          ) : commentsQuery.isError ? (
            <ErrorBanner error={commentsQuery.error} onRetry={() => void commentsQuery.refetch()} />
          ) : (
            <>
              {(commentsQuery.data?.comments ?? []).length === 0 ? (
                <p style={{ margin: 0, fontSize: 12.5, color: '#667085' }}>
                  Chưa có bình luận nào. Hãy gửi lời cổ vũ đầu tiên!
                </p>
              ) : (
                (commentsQuery.data?.comments ?? []).map((c) => {
                  const cAuthor = c.user.profile?.displayName?.trim() || c.user.username
                  const canDelete = c.userId === currentUserId || isOwner
                  return (
                    <div
                      key={c.id}
                      className={styles.commentRow}
                      data-testid="post-comment-item"
                      data-comment-id={c.id}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span className={styles.commentAuthor}>{cAuthor}</span>{' '}
                        <span className={styles.commentText}>{c.content}</span>
                        <span className={styles.commentTime}>
                          {' '}
                          · {formatNotificationTimestamp(c.createdAt)}
                        </span>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          className={styles.toolBtn}
                          onClick={() => void handleDeleteComment(c.id)}
                          aria-label="Xóa bình luận"
                          data-testid="comment-delete-btn"
                        >
                          <Trash2 size={12} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )
                })
              )}

              <form className={styles.commentForm} onSubmit={handleAddComment}>
                <input
                  type="text"
                  className={styles.commentInput}
                  placeholder="Viết bình luận cổ vũ..."
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  data-testid="post-comment-input"
                />
                <button
                  type="submit"
                  className={styles.commentSubmit}
                  disabled={!commentDraft.trim() || mutations.addComment.isPending}
                  aria-label="Gửi bình luận"
                  data-testid="post-comment-submit-btn"
                >
                  <Send size={14} aria-hidden="true" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </article>
  )
}

export interface LiveSocialFeedPanelProps {
  expandedWide: boolean
  userInitial: string
}

export function LiveSocialFeedPanel({ expandedWide, userInitial }: LiveSocialFeedPanelProps) {
  const currentUserId = useAuthStore((s) => s.user?.id ?? '')
  const currentProfile = useUserMeQuery().data
  const [searchParams] = useSearchParams()
  const postId = searchParams.get('post') ?? ''
  const hasTarget = NOTIFICATION_TARGET_ID.test(postId)
  const targetQuery = useSocialPostQuery(hasTarget ? postId : null)
  const targetPost = targetQuery.isSuccess && !targetQuery.isFetching ? targetQuery.data : undefined
  const composerText = useUiStore((s) => s.socialComposerDraft)
  const setComposerText = useUiStore((s) => s.setSocialComposerDraft)

  const [visibility, setVisibility] = useState<PrivacyMode>('FRIENDS')
  const [page, setPage] = useState(1)
  const [feedTab, setFeedTab] = useState<'all' | 'saved'>('all')
  const [uploadedPhotos, setUploadedPhotos] = useState<SocialPhotoUploadResult[]>([])
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null)
  const [sharePost, setSharePost] = useState<LiveSocialPost | null>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err' | 'pending'; text: string } | null>(
    null
  )

  const feedQuery = useSocialFeedQuery(page, 20)
  const savedQuery = useSavedPostsQuery(feedTab === 'saved', page, 20)
  const mutations = useSocialMutations()

  const handlePhotoFilesChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return
    const remainingSlots = Math.max(0, 4 - uploadedPhotos.length)
    if (remainingSlots === 0) {
      setFeedback({ kind: 'err', text: 'Mỗi bài viết chỉ đính kèm tối đa 4 ảnh.' })
      return
    }
    setUploadingPhoto(true)
    setFeedback(null)
    try {
      const added: SocialPhotoUploadResult[] = []
      for (const file of files.slice(0, remainingSlots)) {
        if (file.size > PHOTO_LIMIT) {
          throw new Error('Ảnh vượt quá giới hạn 8 MB.')
        }
        const uploaded = await mediaApi.uploadSocialPhoto(file)
        added.push(uploaded)
      }
      setUploadedPhotos((prev) => [...prev, ...added])
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể tải ảnh lên máy chủ.'
      })
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    const trimmed = composerText.trim()
    if (!trimmed && uploadedPhotos.length === 0) {
      setFeedback({ kind: 'err', text: 'Hãy nhập nội dung hoặc chọn ảnh trước khi đăng bài.' })
      return
    }
    try {
      await mutations.createPost.mutateAsync({
        caption: trimmed,
        visibility,
        mediaIds: uploadedPhotos.map((p) => p.id)
      })
      setComposerText('')
      setUploadedPhotos([])
      setPage(1)
      setFeedTab('all')
      setFeedback({ kind: 'ok', text: 'Đã đăng bài viết vào bảng tin riêng tư!' })
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể đăng bài viết.'
      })
    }
  }

  const activeQuery = feedTab === 'saved' ? savedQuery : feedQuery
  const posts = (activeQuery.data?.posts ?? []).filter((post) => post.id !== postId)
  const pagination = activeQuery.data?.pagination

  return (
    <div
      className={`${styles.feedShell} ${expandedWide ? styles.feedShellWide : ''}`.trim()}
      data-testid="social-feed-section"
      data-live-feed="true"
    >
      {hasTarget && (
        <section aria-label="Bài viết từ thông báo" data-testid="notification-target-post">
          {targetQuery.isFetching && <LoadingSkeleton height={160} />}
          {targetQuery.isError && !targetQuery.isFetching && (
            <p role="status" className={styles.statusBanner}>Bài viết không còn khả dụng hoặc bạn không có quyền xem.</p>
          )}
          {targetPost && (
            <LivePostCard
              post={targetPost}
              currentUserId={currentUserId}
              onFeedback={setFeedback}
              onOpenLightbox={(src, alt) => setLightbox({ src, alt })}
              onOpenShare={(p) => setSharePost(p)}
            />
          )}
        </section>
      )}
      {/* Live Post Composer */}
      <form
        className={styles.composerCard}
        onSubmit={handlePublish}
        aria-label="Tạo bài viết chia sẻ hành trình"
        data-testid="social-composer"
      >
        <div className={styles.composerRow}>
          <span className={styles.composerAvatar} aria-hidden="true" data-testid="social-composer-avatar">
            <PrivateAvatar pointer={currentProfile?.source === 'LIVE' ? currentProfile.data.profile?.avatarUrl : null} initials={userInitial} />
          </span>
          <textarea
            className={styles.composerTextarea}
            placeholder="Chia sẻ bước tiến hôm nay với bạn bè LifeQuest..."
            rows={2}
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            data-testid="social-composer-input"
          />
        </div>

        {uploadedPhotos.length > 0 && (
          <div
            data-testid="social-composer-media-preview"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
              gap: 8,
              marginTop: 10
            }}
          >
            {uploadedPhotos.map((photo) => (
              <div key={photo.id} style={{ position: 'relative' }}>
                <AuthenticatedSocialImage url={photo.previewUrl} alt="Ảnh đính kèm bài viết" compact />
                <button
                  type="button"
                  aria-label="Gỡ ảnh đính kèm"
                  onClick={() => setUploadedPhotos((prev) => prev.filter((item) => item.id !== photo.id))}
                  style={{
                    position: 'absolute',
                    top: 4,
                    right: 4,
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    border: 'none',
                    background: 'rgba(22, 50, 74, 0.82)',
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className={styles.composerFooter}>
          <div className={styles.composerTools}>
            <input
              ref={photoInputRef}
              type="file"
              accept={PHOTO_ACCEPT}
              multiple
              style={{ display: 'none' }}
              onChange={(e) => void handlePhotoFilesChange(e)}
              data-testid="social-photo-input"
            />
            <button
              type="button"
              className={styles.toolBtn}
              disabled={uploadingPhoto || uploadedPhotos.length >= 4}
              onClick={() => photoInputRef.current?.click()}
              data-testid="social-photo-upload-btn"
            >
              <ImagePlus size={15} aria-hidden="true" />
              <span>{uploadingPhoto ? 'Đang tải ảnh...' : `Ảnh${uploadedPhotos.length > 0 ? ` (${uploadedPhotos.length}/4)` : ''}`}</span>
            </button>

            <select
              className={styles.privacySelect}
              aria-label="Phạm vi hiển thị bài viết"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as PrivacyMode)}
              data-testid="social-visibility-select"
            >
              <option value="FRIENDS">Bạn bè</option>
              <option value="PUBLIC">Công khai</option>
              <option value="PRIVATE">Chỉ mình tôi</option>
            </select>
          </div>

          <button
            type="submit"
            className={styles.postBtn}
            disabled={mutations.createPost.isPending || uploadingPhoto}
            data-testid="social-publish-btn"
          >
            {mutations.createPost.isPending ? 'Đang đăng...' : 'Đăng bài'}
          </button>
        </div>

        {feedback && (
          <div
            className={styles.statusBanner}
            role={feedback.kind === 'err' ? 'alert' : 'status'}
            data-testid="social-feedback-banner"
          >
            {feedback.text}
          </div>
        )}
      </form>

      {/* Feed Filter Bar: Bảng tin / Đã lưu */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }} role="tablist" aria-label="Lọc bảng tin">
        <button
          type="button"
          role="tab"
          aria-selected={feedTab === 'all'}
          className={styles.toolBtn}
          style={feedTab === 'all' ? { background: '#16324a', color: '#fff', fontWeight: 700 } : undefined}
          onClick={() => { setFeedTab('all'); setPage(1) }}
          data-testid="social-tab-all"
        >
          Bảng tin
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={feedTab === 'saved'}
          className={styles.toolBtn}
          style={feedTab === 'saved' ? { background: '#168c78', color: '#fff', fontWeight: 700 } : undefined}
          onClick={() => { setFeedTab('saved'); setPage(1) }}
          data-testid="social-tab-saved"
        >
          <Bookmark size={13} aria-hidden="true" />
          <span>Đã lưu</span>
        </button>
      </div>

      {/* Live Feed List */}
      {activeQuery.isLoading ? (
        <div data-testid="social-feed-loading">
          <LoadingSkeleton height={160} />
        </div>
      ) : activeQuery.isError ? (
        <div data-testid="social-feed-error">
          <ErrorBanner error={activeQuery.error} onRetry={() => void activeQuery.refetch()} />
        </div>
      ) : posts.length === 0 ? (
        <div
          className={styles.postCard}
          style={{ textAlign: 'center', padding: '28px 20px', color: '#475467' }}
          data-testid="social-feed-empty"
        >
          <strong>
            {feedTab === 'saved' ? 'Chưa có bài viết nào được lưu' : 'Chưa có bài viết nào trong bảng tin riêng tư'}
          </strong>
          <p style={{ margin: '6px 0 0', fontSize: 13 }}>
            {feedTab === 'saved'
              ? 'Bấm nút Lưu trên các bài viết bạn yêu thích để xem lại nhanh tại đây.'
              : 'Hãy đăng chia sẻ đầu tiên hoặc kết bạn trong trang Hồ sơ để cùng đồng hành nhé!'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }} data-testid="social-feed-list">
          {posts.map((post) => (
            <LivePostCard
              key={post.id}
              post={post}
              currentUserId={currentUserId}
              onFeedback={setFeedback}
              onOpenLightbox={(src, alt) => setLightbox({ src, alt })}
              onOpenShare={(p) => setSharePost(p)}
            />
          ))}
        </div>
      )}

      {sharePost && (
        <SharePostModal
          post={sharePost}
          onClose={() => setSharePost(null)}
          onSharedToFeed={() => setFeedback({ kind: 'ok', text: 'Đã chia sẻ bài viết lên bảng tin!' })}
        />
      )}

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh bài viết"
          data-testid="social-image-lightbox"
          onClick={() => setLightbox(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            background: 'rgba(15, 23, 42, 0.78)',
            display: 'grid',
            placeItems: 'center',
            padding: 20
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: 'min(920px, 92vw)',
              maxHeight: '84vh',
              background: '#fffdf9',
              borderRadius: 16,
              padding: 12
            }}
          >
            <button
              type="button"
              aria-label="Đóng xem ảnh"
              onClick={() => setLightbox(null)}
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                width: 32,
                height: 32,
                borderRadius: '50%',
                border: 'none',
                background: '#16324a',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>
            <img
              src={lightbox.src}
              alt={lightbox.alt}
              style={{ maxWidth: 'min(880px, 88vw)', maxHeight: '76vh', objectFit: 'contain', borderRadius: 10, display: 'block' }}
            />
          </div>
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '6px 4px',
            fontSize: 13,
            color: '#475467'
          }}
          data-testid="social-feed-pagination"
        >
          <button
            type="button"
            className={styles.toolBtn}
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Trang trước
          </button>
          <span>
            Trang {pagination.page} / {pagination.totalPages}
          </span>
          <button
            type="button"
            className={styles.toolBtn}
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Trang sau
          </button>
        </div>
      )}
    </div>
  )
}
