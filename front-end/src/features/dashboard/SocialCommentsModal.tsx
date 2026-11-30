import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useInRouterContext } from 'react-router-dom'
import {
  Camera,
  ChevronDown,
  Heart,
  Lock,
  MessageCircle,
  Send,
  Share2,
  Smile,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react'
import { SOCIAL_MOCK_ASSETS } from '@/assets/social'
import { QUEST_TYPE_META } from '@/components/ui/questIconMeta'
import type { SocialFeedPost } from '@/services/api/socialContracts'
import { PROFILE_AVATAR_PRESETS, useMockProfileStore } from '@/stores/mockProfileStore'
import { SocialMediaGrid } from './media/SocialMediaGrid'
import type { SocialMediaItem } from './media/mediaValidation'
import styles from './SocialFeedSection.module.css'

export interface UiSocialComment {
  id: string
  authorId?: string
  author: string
  text: string
  timeLabel: string
  likes: number
  likedByMe?: boolean
  imageUrl?: string
  isLocalPreview?: boolean
  replies?: UiSocialComment[]
}

export interface SocialCommentsModalProps {
  post: SocialFeedPost | null
  comments: UiSocialComment[]
  commentsLoading?: boolean
  commentStatusMessage?: string
  viewerName?: string
  viewerId?: string
  likedPost: boolean
  likeCount: number
  resolveProfileRoute: (authorName: string, authorTag?: string, authorId?: string) => string
  onToggleLikePost: () => void
  onSharePost: (post: SocialFeedPost) => void
  onAddComment: (payload: {
    postId: string
    text: string
    replyToCommentId?: string
    imageUrl?: string
  }) => void | boolean | Promise<void | boolean>
  onToggleLikeComment: (postId: string, commentId: string) => void
  onDeleteComment?: (payload: { postId: string; commentId: string }) => void
  onClose: () => void
}

const QUICK_EMOJIS = ['🔥', '👏', '❤️', '🎉', '😊', '🦊'] as const

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function ModalProfileLink({
  to,
  className,
  children,
}: {
  to: string
  className?: string
  children: React.ReactNode
}) {
  const inRouter = useInRouterContext()
  if (inRouter) {
    return (
      <Link to={to} className={className} style={{ textDecoration: 'none', color: 'inherit' }}>
        {children}
      </Link>
    )
  }
  return (
    <a href={to} className={className} style={{ textDecoration: 'none', color: 'inherit' }}>
      {children}
    </a>
  )
}

export function SocialCommentsModal({
  post,
  comments,
  commentsLoading = false,
  commentStatusMessage,
  viewerName,
  viewerId,
  likedPost,
  likeCount,
  resolveProfileRoute,
  onToggleLikePost,
  onSharePost,
  onAddComment,
  onToggleLikeComment,
  onDeleteComment,
  onClose,
}: SocialCommentsModalProps) {
  const mockProfile = useMockProfileStore((s) => s.profile)
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')
  const [draft, setDraft] = useState('')
  const [replyTarget, setReplyTarget] = useState<{ id: string; author: string } | null>(null)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [draftImage, setDraftImage] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!post) return
    setDraft('')
    setReplyTarget(null)
    setEmojiOpen(false)
    setDraftImage(null)
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('keydown', onKey)
      triggerRef.current?.focus()
    }
  }, [post, onClose])

  if (!post) return null

  const asset = SOCIAL_MOCK_ASSETS[post.illustrationKey]
  const typeMeta = QUEST_TYPE_META[post.questType]
  const TypeIcon = typeMeta.Icon
  const postMedia: SocialMediaItem[] = post.isPreviewFixture ? [
    {
      id: `${post.id}-modal-media-0`,
      src: asset.src,
      alt: post.illustrationAlt,
      aspectRatio: 2,
      isPreviewFixture: true,
    },
  ] : (post.media ?? []).filter((item) => item.src).map((item) => ({
    id: item.id,
    src: item.src,
    alt: item.alt,
  }))

  const authorDisplayName = viewerName || mockProfile.displayName
  const ownAvatarSrc = post.isPreviewFixture
    ? mockProfile.customAvatarUrl ||
      PROFILE_AVATAR_PRESETS.find((p) => p.id === mockProfile.avatarPresetId)?.src ||
      null
    : null

  const displayedComments = sortOrder === 'newest' ? [...comments].reverse() : comments
  const totalCommentsCount = comments.reduce((acc, c) => acc + 1 + (c.replies?.length ?? 0), 0)

  const handleAttachPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setDraftImage(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed && !draftImage) return
    const submitted = await onAddComment({
      postId: post.id,
      text: trimmed,
      replyToCommentId: replyTarget?.id,
      imageUrl: draftImage ?? undefined,
    })
    if (submitted === false) return
    setDraft('')
    setReplyTarget(null)
    setDraftImage(null)
    setEmojiOpen(false)
  }

  return (
    <div
      className={styles.fbCommentBackdrop}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        className={styles.fbCommentDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fb-comment-modal-title"
        tabIndex={-1}
        data-testid="social-comments-modal"
      >
        {/* Top Centered Header (Facebook Style) */}
        <div className={styles.fbCommentHeader}>
          <span className={styles.fbCommentHeaderSpacer} aria-hidden="true" />
          <h2 id="fb-comment-modal-title" className={styles.fbCommentTitle}>
            Bài viết của {post.authorName}
          </h2>
          <button
            type="button"
            className={styles.shareCloseBtn}
            onClick={onClose}
            aria-label="Đóng cửa sổ bình luận"
            data-testid="social-comments-close-btn"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Post + Comments Feed */}
        <div className={styles.fbCommentBody}>
          {/* Original Post Header */}
          <div className={styles.postHead} style={{ marginBottom: 8 }}>
            <div className={styles.authorRow}>
              <ModalProfileLink to={resolveProfileRoute(post.authorName, post.authorTag, post.authorId)}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <span
                    className={`${styles.avatar} ${styles[`avatar_${post.avatarTone}`]}`}
                    aria-hidden="true"
                  >
                    {getInitials(post.authorName)}
                  </span>
                  <div>
                    <div className={styles.authorLine}>
                      <span className={styles.authorName}>{post.authorName}</span>
                      <span className={styles.authorTag}>{post.authorTag}</span>
                    </div>
                    <div className={styles.metaLine}>
                      <span>{post.timeLabel}</span>
                      <span>•</span>
                      <span className={styles.privacyTag}>
                        <Lock size={10} aria-hidden="true" />
                        <span>{post.visibility === 'FRIENDS' ? 'Chỉ bạn bè' : post.visibility === 'PUBLIC' ? 'Công khai' : 'Riêng tư'}</span>
                      </span>
                    </div>
                  </div>
                </div>
              </ModalProfileLink>
            </div>
            {post.isPreviewFixture && <span
              className={styles.questBadge}
              style={{ background: typeMeta.softBg, color: typeMeta.color }}
            >
              <TypeIcon size={12} strokeWidth={2.25} aria-hidden="true" />
              <span>{post.questBadge}</span>
            </span>}
          </div>

          <p className={styles.caption} style={{ marginBottom: 10 }}>
            {post.caption}
          </p>

          <SocialMediaGrid items={postMedia} />

          {/* Stats & Action Bar (Facebook Style) */}
          <div className={styles.fbStatsBar}>
            <div className={styles.fbStatsLeft}>
              <span className={styles.fbReactBadge} aria-hidden="true">
                <Heart size={11} fill="#FFFFFF" color="#FFFFFF" />
              </span>
              <span>{likeCount} Cổ vũ</span>
            </div>
            <div className={styles.fbStatsRight}>
              <span>{totalCommentsCount} bình luận</span>
            </div>
          </div>

          <div className={styles.fbActionBar}>
            <button
              type="button"
              className={`${styles.fbActionBtn} ${likedPost ? styles.fbActionBtnActive : ''}`.trim()}
              onClick={onToggleLikePost}
            >
              <Heart
                size={16}
                fill={likedPost ? '#F26B3A' : 'none'}
                color={likedPost ? '#F26B3A' : 'currentColor'}
                aria-hidden="true"
              />
              <span>Cổ vũ</span>
            </button>
            <button
              type="button"
              className={styles.fbActionBtn}
              onClick={() => inputRef.current?.focus()}
            >
              <MessageCircle size={16} aria-hidden="true" />
              <span>Bình luận</span>
            </button>
            <button
              type="button"
              className={styles.fbActionBtn}
              onClick={() => onSharePost(post)}
            >
              <Share2 size={16} aria-hidden="true" />
              <span>Chia sẻ</span>
            </button>
          </div>

          {/* Sort Bar */}
          <div className={styles.fbSortRow}>
            <button
              type="button"
              className={styles.fbSortBtn}
              onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
            >
              <span>{sortOrder === 'newest' ? 'Mới nhất' : 'Cũ nhất'}</span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
          <span className={styles.fbLocalHint}>
            {post.isPreviewFixture ? 'Xem trước cục bộ' : commentsLoading ? 'Đang tải bình luận...' : 'Đã đồng bộ'}
          </span>
          </div>

          {/* Threaded Comments List */}
          {commentsLoading ? (
            <div className={styles.fbCommentsEmpty} role="status">Đang tải bình luận...</div>
          ) : displayedComments.length === 0 ? (
            <div className={styles.fbCommentsEmpty}>
              Chưa có bình luận nào. Hãy là người đầu tiên cổ vũ {post.authorName}!
            </div>
          ) : (
            <div className={styles.fbCommentList}>
              {displayedComments.map((comment) => (
                <div key={comment.id} className={styles.fbCommentThread}>
                  <div className={styles.fbCommentRow}>
                    <ModalProfileLink to={resolveProfileRoute(comment.author, undefined, comment.authorId)}>
                      <span className={styles.fbCommentAvatar} aria-hidden="true">
                        {getInitials(comment.author)}
                      </span>
                    </ModalProfileLink>

                    <div className={styles.fbCommentContentCol}>
                      <div className={styles.fbCommentBubble}>
                        <div className={styles.fbCommentBubbleHead}>
                          <ModalProfileLink
                            to={resolveProfileRoute(comment.author, undefined, comment.authorId)}
                            className={styles.fbCommentAuthorName}
                          >
                            {comment.author}
                          </ModalProfileLink>
                          <span className={styles.fbCommentTime}>· {comment.timeLabel}</span>
                        </div>
                        {comment.text && <p className={styles.fbCommentText}>{comment.text}</p>}
                      </div>

                      {comment.imageUrl && (
                        <img
                          src={comment.imageUrl}
                          alt="Ảnh bình luận"
                          className={styles.fbCommentAttachImg}
                        />
                      )}

                      <div className={styles.fbCommentMetaActions}>
                        <button
                          type="button"
                          className={`${styles.fbTinyAction} ${comment.likedByMe ? styles.fbTinyActionActive : ''}`.trim()}
                          disabled={!post.isPreviewFixture}
                          onClick={() => onToggleLikeComment(post.id, comment.id)}
                        >
                          <ThumbsUp size={12} aria-hidden="true" />
                          <span>Thích{comment.likes > 0 ? ` (${comment.likes})` : ''}</span>
                        </button>
                        <button
                          type="button"
                          className={styles.fbTinyAction}
                          disabled={!post.isPreviewFixture}
                          onClick={() => {
                            setReplyTarget({ id: comment.id, author: comment.author })
                            inputRef.current?.focus()
                          }}
                        >
                          Trả lời
                        </button>
                        <button
                          type="button"
                          className={styles.fbTinyAction}
                          onClick={() => onSharePost(post)}
                        >
                          Chia sẻ
                        </button>
                        {!post.isPreviewFixture && onDeleteComment &&
                          (comment.authorId === viewerId || post.authorId === viewerId) && (
                            <button
                              type="button"
                              className={styles.fbTinyAction}
                              aria-label="Xóa bình luận"
                              onClick={() => onDeleteComment({ postId: post.id, commentId: comment.id })}
                            >
                              <Trash2 size={12} aria-hidden="true" /> Xóa
                            </button>
                          )}
                      </div>

                      {/* Replies */}
                      {comment.replies && comment.replies.length > 0 && (
                        <div className={styles.fbRepliesWrap}>
                          {comment.replies.map((reply) => (
                            <div key={reply.id} className={styles.fbCommentRow}>
                              <ModalProfileLink to={resolveProfileRoute(reply.author)}>
                                <span
                                  className={`${styles.fbCommentAvatar} ${styles.fbCommentAvatarSm}`}
                                  aria-hidden="true"
                                >
                                  {getInitials(reply.author)}
                                </span>
                              </ModalProfileLink>
                              <div className={styles.fbCommentContentCol}>
                                <div className={styles.fbCommentBubble}>
                                  <div className={styles.fbCommentBubbleHead}>
                                    <ModalProfileLink
                                      to={resolveProfileRoute(reply.author)}
                                      className={styles.fbCommentAuthorName}
                                    >
                                      {reply.author}
                                    </ModalProfileLink>
                                    <span className={styles.fbCommentTime}>· {reply.timeLabel}</span>
                                  </div>
                                  {reply.text && (
                                    <p className={styles.fbCommentText}>{reply.text}</p>
                                  )}
                                </div>
                                {reply.imageUrl && (
                                  <img
                                    src={reply.imageUrl}
                                    alt="Ảnh trả lời"
                                    className={styles.fbCommentAttachImg}
                                  />
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Bottom Facebook-Style Composer */}
        <form className={styles.fbComposerFooter} onSubmit={handleSubmit}>
          {replyTarget && (
            <div className={styles.fbReplyBanner}>
              <span>
                Đang trả lời <strong>{replyTarget.author}</strong>
              </span>
              <button
                type="button"
                className={styles.fbTinyAction}
                onClick={() => setReplyTarget(null)}
              >
                Hủy
              </button>
            </div>
          )}

          {draftImage && (
            <div className={styles.fbDraftImgPreview}>
              <img src={draftImage} alt="Ảnh đính kèm bình luận" />
              <button
                type="button"
                className={styles.fbDraftImgRemove}
                onClick={() => setDraftImage(null)}
                aria-label="Xóa ảnh đính kèm"
              >
                <X size={12} aria-hidden="true" />
              </button>
            </div>
          )}

          {commentStatusMessage && (
            <div className={styles.fbCommentsEmpty} role="alert">{commentStatusMessage}</div>
          )}

          <div className={styles.fbComposerRow}>
            <span className={styles.fbComposerAvatar} aria-hidden="true">
              {ownAvatarSrc ? (
                <img src={ownAvatarSrc} alt="" />
              ) : (
                getInitials(authorDisplayName)
              )}
            </span>

            <div className={styles.fbComposerBox}>
              <input
                ref={inputRef}
                type="text"
                className={styles.fbComposerInput}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  replyTarget
                    ? `Trả lời ${replyTarget.author}...`
                    : `Viết bình luận dưới tên ${authorDisplayName}...`
                }
                aria-label="Viết bình luận"
                data-testid="social-modal-comment-input"
              />

              <div className={styles.fbComposerTools}>
                <div className={styles.fbComposerToolLeft}>
                  {post.isPreviewFixture && (
                    <>
                      <button
                        type="button"
                        className={styles.fbToolIconBtn}
                        onClick={() => setEmojiOpen((v) => !v)}
                        aria-label="Chọn biểu tượng cảm xúc"
                        title="Biểu tượng cảm xúc"
                      >
                        <Smile size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.fbToolIconBtn}
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="Đính kèm ảnh vào bình luận"
                        title="Đính kèm ảnh"
                      >
                        <Camera size={16} aria-hidden="true" />
                      </button>
                    </>
                  )}
                  {post.isPreviewFixture && <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleAttachPhoto}
                    style={{ display: 'none' }}
                  />}
                  {emojiOpen && (
                    <div className={styles.fbEmojiBar}>
                      {QUICK_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          className={styles.fbEmojiBtn}
                          onClick={() => setDraft((prev) => `${prev}${em}`)}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className={styles.fbSendIconBtn}
                  disabled={!draft.trim() && !draftImage}
                  aria-label="Gửi bình luận"
                  data-testid="social-modal-comment-submit"
                >
                  <Send size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
