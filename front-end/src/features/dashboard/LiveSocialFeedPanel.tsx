import { useSearchParams } from 'react-router-dom'
import { useState, type FormEvent } from 'react'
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
  Users
} from 'lucide-react'
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { NOTIFICATION_TARGET_ID, formatNotificationTimestamp } from '@/features/notifications/notificationPresentation'
import {
  usePostCommentsQuery,
  useSocialFeedQuery,
  useSocialPostQuery,
  useSocialMutations
} from '@/hooks/useSocialData'
import type { LiveSocialPost } from '@/services/api/socialApi'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import { PrivateAvatar } from '@/components/ui/PrivateAvatar'
import { useUserMeQuery } from '@/hooks/useDashboardData'
import type { PrivacyMode } from '@/types/domain'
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

interface LivePostCardProps {
  post: LiveSocialPost
  currentUserId: string
  onFeedback: (msg: { kind: 'ok' | 'err' | 'pending'; text: string }) => void
}

function LivePostCard({ post, currentUserId, onFeedback }: LivePostCardProps) {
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
        <span className={`${styles.postAvatar} ${styles.toneTeal}`} aria-hidden="true">
          <PrivateAvatar pointer={post.user.profile?.avatarUrl} initials={getInitials(authorName)} />
        </span>
        <div className={styles.postMeta}>
          <div className={styles.postAuthorLine}>
            <strong className={styles.postAuthor}>{authorName}</strong>
            <span className={styles.postHandle}>@{post.user.username}</span>
            <span className={styles.postDot} aria-hidden="true">
              ·
            </span>
            <time className={styles.postTime} dateTime={post.createdAt}>
              {formatNotificationTimestamp(post.createdAt)}
            </time>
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
          onClick={() =>
            onFeedback({
              kind: 'pending',
              text: 'Chia sẻ lại bài viết chưa có API trên Backend — nội dung luôn giữ nguyên quyền riêng tư gốc.'
            })
          }
          data-testid="post-share-btn"
        >
          <Share2 size={15} aria-hidden="true" />
          <span>Chia sẻ</span>
        </button>

        <button
          type="button"
          className={styles.actionBtn}
          onClick={() =>
            onFeedback({
              kind: 'pending',
              text: 'Tính năng lưu bài viết vào Album hiện đang hoàn thiện cùng hệ thống Media dùng chung.'
            })
          }
          data-testid="post-save-btn"
        >
          <Bookmark size={15} aria-hidden="true" />
          <span>Lưu</span>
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
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err' | 'pending'; text: string } | null>(
    null
  )

  const feedQuery = useSocialFeedQuery(page, 20)
  const mutations = useSocialMutations()

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    const trimmed = composerText.trim()
    if (!trimmed) {
      setFeedback({ kind: 'err', text: 'Hãy nhập nội dung chia sẻ trước khi đăng bài.' })
      return
    }
    try {
      await mutations.createPost.mutateAsync({
        caption: trimmed,
        visibility
      })
      setComposerText('')
      setPage(1)
      setFeedback({ kind: 'ok', text: 'Đã đăng bài viết vào bảng tin riêng tư!' })
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể đăng bài viết.'
      })
    }
  }

  const posts = (feedQuery.data?.posts ?? []).filter((post) => post.id !== postId)
  const pagination = feedQuery.data?.pagination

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
            <LivePostCard post={targetPost} currentUserId={currentUserId} onFeedback={setFeedback} />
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

        <div className={styles.composerFooter}>
          <div className={styles.composerTools}>
            <button
              type="button"
              className={styles.toolBtn}
              onClick={() =>
                setFeedback({
                  kind: 'pending',
                  text: 'Đính kèm ảnh vào bài viết hiện chưa mở trên máy chủ. Bạn vẫn có thể đăng bài viết văn bản.'
                })
              }
              data-testid="social-media-pending-btn"
            >
              <ImagePlus size={15} aria-hidden="true" />
              <span>Ảnh</span>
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
            disabled={mutations.createPost.isPending}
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

      {/* Live Feed List */}
      {feedQuery.isLoading ? (
        <div data-testid="social-feed-loading">
          <LoadingSkeleton height={160} />
        </div>
      ) : feedQuery.isError ? (
        <div data-testid="social-feed-error">
          <ErrorBanner error={feedQuery.error} onRetry={() => void feedQuery.refetch()} />
        </div>
      ) : posts.length === 0 ? (
        <div
          className={styles.postCard}
          style={{ textAlign: 'center', padding: '28px 20px', color: '#475467' }}
          data-testid="social-feed-empty"
        >
          <strong>Chưa có bài viết nào trong bảng tin riêng tư</strong>
          <p style={{ margin: '6px 0 0', fontSize: 13 }}>
            Hãy đăng chia sẻ đầu tiên hoặc kết bạn trong trang Hồ sơ để cùng đồng hành nhé!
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
            />
          ))}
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
