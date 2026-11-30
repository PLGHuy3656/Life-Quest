import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useInRouterContext } from 'react-router-dom'
import {
  Camera,
  Heart,
  Flag,
  ImagePlus,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Check,
  Pencil,
  Send,
  Share2,
  Smile,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { SOCIAL_MOCK_ASSETS } from '@/assets/social'
import { QUEST_TYPE_META } from '@/components/ui/questIconMeta'
import {
  type SocialFeedPost
} from '@/services/api/socialContracts'
import { useUiStore } from '@/stores/uiStore'
import type { PrivacyMode } from '@/types/domain'
import { SocialMediaGrid } from './media/SocialMediaGrid'
import {
  ALLOWED_IMAGE_ACCEPT,
  MAX_COMPOSER_IMAGES,
  validateImageFiles,
  type SocialMediaItem
} from './media/mediaValidation'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useAuthStore } from '@/stores/authStore'
import { useUserMeQuery } from '@/hooks/useDashboardData'
import { socialApi, type SocialCommentRecord, type SocialPostRecord } from '@/services/api/socialApi'
import { SocialCommentsModal, type UiSocialComment } from './SocialCommentsModal'
import { SocialShareDialog } from './SocialShareDialog'
import styles from './SocialFeedSection.module.css'

const SOCIAL_PREVIEW_POSTS: SocialFeedPost[] = [
  {
    id: 'social-feed-1',
    authorName: 'Minh Anh',
    authorTag: '@minhanh',
    avatarTone: 'teal',
    timeLabel: '24 phút trước',
    visibility: 'FRIENDS',
    questBadge: 'Focus 25p',
    questType: 'FOCUS',
    caption:
      'Hoàn thành phiên tập trung 25 phút đầu ngày cho môn Kiến trúc phần mềm — giữ chuỗi 6 ngày liên tiếp không bị ngắt quãng!',
    illustrationKey: 'study-corner',
    illustrationAlt: 'Minh họa góc học tập buổi sáng cùng sổ tay và đèn bàn',
    likeCount: 8,
    comments: [
      {
        id: 'c-1',
        author: 'Đức Khá',
        text: 'Đỉnh quá, giữ nhịp sáng sớm cực hiệu quả luôn!',
        timeLabel: '12 phút trước'
      }
    ],
    isPreviewFixture: true
  },
  {
    id: 'social-feed-2',
    authorName: 'Đức Khá',
    authorTag: '@duckha',
    avatarTone: 'coral',
    timeLabel: '1 giờ trước',
    visibility: 'FRIENDS',
    questBadge: 'Milestone ✓',
    questType: 'PROGRESS',
    caption:
      'Vừa chốt xong cột mốc API Auth & Today trên nhánh develop. Cảm giác tick xong checklist cuối cùng thật sự nhẹ cả người.',
    illustrationKey: 'milestone-moment',
    illustrationAlt: 'Minh họa hành trình hoàn thành cột mốc trên đỉnh đồi sáng sớm',
    likeCount: 12,
    comments: [
      {
        id: 'c-2',
        author: 'Lan Vy',
        text: 'Chúc mừng mốc mới nha! Chuẩn bị đồng bộ Social feed thôi.',
        timeLabel: '40 phút trước'
      }
    ],
    isPreviewFixture: true
  },
  {
    id: 'social-feed-3',
    authorName: 'Lan Vy',
    authorTag: '@lanvy',
    avatarTone: 'navy',
    timeLabel: '2 giờ trước',
    visibility: 'FRIENDS',
    questBadge: 'Chạy bộ 20p',
    questType: 'DURATION',
    caption:
      'Trời sáng nay mát lắm, chạy nhẹ 20 phút quanh công viên rồi về uống nước ấm. Một buổi sáng đầy năng lượng!',
    illustrationKey: 'morning-run',
    illustrationAlt: 'Minh họa cung đường chạy bộ công viên buổi sáng',
    likeCount: 15,
    comments: [],
    isPreviewFixture: true
  },
  {
    id: 'social-feed-4',
    authorName: 'Hoàng Nam',
    authorTag: '@hoangnam',
    avatarTone: 'gold',
    timeLabel: '3 giờ trước',
    visibility: 'PRIVATE',
    questBadge: '2.0 Lít nước',
    questType: 'QUANTITY',
    caption:
      'Nhật ký riêng tư: Đã uống đủ 1.5/2.0 lít nước trước 15h chiều — đặt bình nước ngay cạnh bàn học giúp nhớ uống đều hơn hẳn.',
    illustrationKey: 'hydration-habit',
    illustrationAlt: 'Minh họa thói quen uống đủ nước mỗi ngày với lá bạc hà',
    likeCount: 4,
    comments: [],
    isPreviewFixture: true
  }
]

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

const SOCIAL_AUTHOR_TO_SLUG: Record<string, string> = {
  '@minhanh': 'minh-anh-peer',
  'minh anh': 'minh-anh-peer',
  '@duckha': 'duc-kha',
  'đức khá': 'duc-kha',
  '@lanvy': 'lan-vy',
  'lan vy': 'lan-vy',
  '@hoangnam': 'hoang-nam',
  'hoàng nam': 'hoang-nam',
  'gia huy': 'gia-huy',
  'gia bảo': 'gia-bao',
  'thu hà': 'thu-ha',
}

function resolveSocialProfileRoute(authorName: string, authorTag?: string, authorId?: string): string {
  if (authorId) return `/profile/${encodeURIComponent(authorId)}`
  const byTag = authorTag ? SOCIAL_AUTHOR_TO_SLUG[authorTag.trim().toLowerCase()] : undefined
  if (byTag) return `/profile/${byTag}`
  const byName = SOCIAL_AUTHOR_TO_SLUG[authorName.trim().toLowerCase()]
  if (byName) return `/profile/${byName}`
  const slug = authorName
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return slug ? `/profile/${slug}` : '/profile'
}

function getTimeLabel(value: string): string {
  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000))
  if (elapsedMinutes < 1) return 'Vừa xong'
  if (elapsedMinutes < 60) return `${elapsedMinutes} phút trước`
  const elapsedHours = Math.floor(elapsedMinutes / 60)
  if (elapsedHours < 24) return `${elapsedHours} giờ trước`
  return new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric' }).format(new Date(value))
}

function mapPostRecord(post: SocialPostRecord, viewerId?: string, mediaUrls: Record<string, string> = {}): SocialFeedPost {
  const authorName = post.user.profile?.displayName?.trim() || post.user.username
  return {
    id: post.id,
    authorId: post.userId,
    authorName,
    authorTag: `@${post.user.username}`,
    avatarTone: 'teal',
    timeLabel: getTimeLabel(post.createdAt),
    visibility: post.visibility,
    questBadge: post.postType === 'MANUAL' ? 'Chia sẻ' : post.postType.replaceAll('_', ' '),
    questType: 'PROGRESS',
    caption: post.caption ?? '',
    illustrationKey: 'study-corner',
    illustrationAlt: '',
    likeCount: post._count?.reactions ?? post.reactions?.length ?? 0,
    commentCount: post._count?.comments ?? 0,
    reactedByMe: Boolean(post.reactions?.some((reaction) => reaction.userId === viewerId && reaction.reactionType === 'LIKE')),
    comments: [],
    media: post.media?.map((item) => ({
      id: item.id,
      mediaId: item.mediaId,
      src: mediaUrls[`${post.id}:${item.mediaId}`] ?? '',
      alt: item.media.originalName ?? 'Ảnh trong bài viết',
    })) ?? [],
  }
}

function mapCommentRecord(comment: SocialCommentRecord): UiSocialComment {
  return {
    id: comment.id,
    authorId: comment.userId,
    author: comment.user.profile?.displayName?.trim() || comment.user.username,
    text: comment.content,
    timeLabel: getTimeLabel(comment.createdAt),
    likes: 0,
    replies: [],
  }
}

function SafeProfileLink({
  to,
  children,
  className,
  style,
  ariaLabel,
  testId,
}: {
  to: string
  children: ReactNode
  className?: string
  style?: CSSProperties
  ariaLabel?: string
  testId?: string
}) {
  const inRouter = useInRouterContext()
  if (inRouter) {
    return (
      <Link to={to} className={className} style={style} aria-label={ariaLabel} data-testid={testId}>
        {children}
      </Link>
    )
  }
  return (
    <a href={to} className={className} style={style} aria-label={ariaLabel} data-testid={testId}>
      {children}
    </a>
  )
}

export interface SocialFeedSectionProps {
  expandedWide: boolean
  userInitial: string
}

/**
 * Approved Social-First Home Dashboard feed (FE-03.5I + FE-03.5J adaptive local media).
 * - Compact composer before media selection; expands smoothly when editing local images.
 * - Instant URL.createObjectURL previews with guaranteed URL.revokeObjectURL cleanup.
 * - Reuses SocialMediaGrid + SocialMediaLightbox for both composer & demonstration posts.
 * - Never fabricates Backend upload or post creation success.
 */
export function SocialFeedSection({ expandedWide, userInitial }: SocialFeedSectionProps) {
  const composerText = useUiStore((s) => s.socialComposerDraft)
  const setComposerText = useUiStore((s) => s.setSocialComposerDraft)
  const ownDisplayName = useMockProfileStore((s) => s.profile.displayName)
  const authenticated = useAuthStore((state) => Boolean(state.accessToken.trim()))
  const viewerId = useAuthStore((state) => state.user?.id)
  const userMeQuery = useUserMeQuery()
  const liveDisplayName = userMeQuery.data?.source === 'LIVE'
    ? userMeQuery.data.data.profile?.displayName?.trim() || userMeQuery.data.data.username
    : ownDisplayName
  const queryClient = useQueryClient()
  const feedQuery = useInfiniteQuery({
    queryKey: ['social', 'feed'],
    queryFn: ({ pageParam }) => socialApi.getFeed(pageParam, 20),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => lastPage.length === 20 ? pages.length + 1 : undefined,
    enabled: authenticated,
    retry: false,
  })
  const createPostMutation = useMutation({
    mutationFn: (input: { caption: string; visibility: PrivacyMode; mediaIds?: string[] }) =>
      input.mediaIds?.length
        ? socialApi.createPostWithMedia({ ...input, mediaIds: input.mediaIds })
        : socialApi.createPost({ caption: input.caption, visibility: input.visibility }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
  })
  const reactionMutation = useMutation({
    mutationFn: (postId: string) => socialApi.toggleReaction(postId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
  })
  const commentMutation = useMutation({
    mutationFn: ({ postId, content }: { postId: string; content: string }) => socialApi.createComment(postId, content),
    onSuccess: (_comment, variables) => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['social', 'comments', variables.postId] }),
      queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
    ]),
  })
  const updatePostMutation = useMutation({
    mutationFn: ({ postId, caption, visibility }: { postId: string; caption?: string; visibility: PrivacyMode }) =>
      socialApi.updatePost(postId, { ...(caption !== undefined ? { caption } : {}), visibility }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
  })
  const deletePostMutation = useMutation({
    mutationFn: socialApi.deletePost,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
  })
  const deleteCommentMutation = useMutation({
    mutationFn: ({ commentId }: { commentId: string; postId: string }) => socialApi.deleteComment(commentId),
    onSuccess: (_result, variables) => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['social', 'comments', variables.postId] }),
      queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
    ]),
  })
  const reportPostMutation = useMutation({
    mutationFn: ({ postId, reason, description }: { postId: string; reason: string; description: string }) =>
      socialApi.reportPost(postId, reason, description || undefined),
  })

  const [composerPrivacy, setComposerPrivacy] = useState<PrivacyMode>('FRIENDS')
  const [selectedMood, setSelectedMood] = useState<string | null>(null)
  const [selectedMedia, setSelectedMedia] = useState<SocialMediaItem[]>([])
  const [mediaErrors, setMediaErrors] = useState<string[]>([])
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null)
  const [commentsByPost, setCommentsByPost] = useState<Record<string, UiSocialComment[]>>(() =>
    Object.fromEntries(
      SOCIAL_PREVIEW_POSTS.map((p) => [
        p.id,
        p.comments.map((c) => ({
          id: c.id,
          author: c.author,
          text: c.text,
          timeLabel: c.timeLabel,
          likes: 1,
          replies: [],
        })),
      ])
    )
  )
  const [likedPosts, setLikedPosts] = useState<Record<string, boolean>>({})
  const [commentModalPostId, setCommentModalPostId] = useState<string | null>(null)
  const [editingPostId, setEditingPostId] = useState<string | null>(null)
  const [editingCaption, setEditingCaption] = useState('')
  const [openPostMenuId, setOpenPostMenuId] = useState<string | null>(null)
  const [shareTargetPost, setShareTargetPost] = useState<SocialFeedPost | null>(null)
  const [reportTargetPost, setReportTargetPost] = useState<SocialFeedPost | null>(null)
  const [reportReason, setReportReason] = useState('INAPPROPRIATE_CONTENT')
  const [reportDescription, setReportDescription] = useState('')
  const [postMediaUrls, setPostMediaUrls] = useState<Record<string, string>>({})
  const [isPublishingPost, setIsPublishingPost] = useState(false)
  const [statusBanner, setStatusBanner] = useState<{
    status: 'PENDING' | 'UNAVAILABLE' | 'SUCCESS' | 'ERROR'
    text: string
  } | null>(null)

  const addFileInputRef = useRef<HTMLInputElement>(null)
  const replaceFileInputRef = useRef<HTMLInputElement>(null)
  const activeObjectUrlsRef = useRef<Set<string>>(new Set())

  // Revoke every remaining object URL on unmount to guarantee zero memory leaks
  useEffect(() => {
    const urls = activeObjectUrlsRef.current
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
      urls.clear()
    }
  }, [])

  const revokeObjectUrl = (url: string) => {
    if (activeObjectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url)
      activeObjectUrlsRef.current.delete(url)
    }
  }

  const handleAddFilesChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const { valid, errors } = validateImageFiles(files, selectedMedia.length)
    setMediaErrors(errors)

    if (valid.length > 0) {
      const nextItems: SocialMediaItem[] = valid.map((file, idx) => {
        const objectUrl = URL.createObjectURL(file)
        activeObjectUrlsRef.current.add(objectUrl)
        return {
          id: `local-media-${Date.now()}-${idx}`,
          src: objectUrl,
          alt: composerText.trim() || `Ảnh xem trước: ${file.name}`,
          isObjectUrl: true,
          fileName: file.name,
          fileSize: file.size,
          file
        }
      })
      setSelectedMedia((prev) => [...prev, ...nextItems])
    }

    // Reset input value so selecting the same file again triggers onChange
    e.target.value = ''
  }

  const handleRequestReplace = (id: string) => {
    setReplaceTargetId(id)
    replaceFileInputRef.current?.click()
  }

  const handleReplaceFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0 || !replaceTargetId) return

    const { valid, errors } = validateImageFiles([files[0]], 0)
    setMediaErrors(errors)

    if (valid.length > 0) {
      const file = valid[0]
      const newUrl = URL.createObjectURL(file)
      activeObjectUrlsRef.current.add(newUrl)

      setSelectedMedia((prev) =>
        prev.map((item) => {
          if (item.id !== replaceTargetId) return item
          if (item.isObjectUrl) revokeObjectUrl(item.src)
          return {
            ...item,
            src: newUrl,
            alt: composerText.trim() || `Ảnh xem trước: ${file.name}`,
            isObjectUrl: true,
            fileName: file.name,
            fileSize: file.size,
            file
          }
        })
      )
    }

    setReplaceTargetId(null)
    e.target.value = ''
  }

  const handleRemoveMedia = (id: string) => {
    setSelectedMedia((prev) => {
      const target = prev.find((item) => item.id === id)
      if (target?.isObjectUrl) revokeObjectUrl(target.src)
      return prev.filter((item) => item.id !== id)
    })
    setMediaErrors([])
  }

  const handleClearAllMedia = () => {
    selectedMedia.forEach((item) => {
      if (item.isObjectUrl) revokeObjectUrl(item.src)
    })
    setSelectedMedia([])
    setMediaErrors([])
  }

  const handleComposerSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!authenticated) {
      setStatusBanner({ status: 'PENDING', text: 'Đăng nhập để lưu bài viết lên bảng tin.' })
      return
    }
    const uploadedMediaIds: string[] = []
    setIsPublishingPost(true)
    setStatusBanner({ status: 'PENDING', text: 'Đang tải ảnh và đăng bài viết...' })
    try {
      for (const item of selectedMedia) {
        if (!item.file) throw new Error(`Không tìm thấy tệp ảnh ${item.fileName ?? ''}. Vui lòng chọn lại ảnh.`)
        const media = await socialApi.uploadPostMedia(item.file)
        uploadedMediaIds.push(media.id)
      }
      await createPostMutation.mutateAsync({
        caption: composerText.trim(),
        visibility: composerPrivacy,
        ...(uploadedMediaIds.length ? { mediaIds: uploadedMediaIds } : {}),
      })
      setComposerText('')
      handleClearAllMedia()
      setStatusBanner({ status: 'SUCCESS', text: 'Đã đăng bài viết và ảnh lên bảng tin.' })
    } catch (error) {
      await Promise.all(uploadedMediaIds.map((mediaId) => socialApi.deleteUploadedMedia(mediaId).catch(() => null)))
      setStatusBanner({
        status: 'ERROR',
        text: error instanceof Error ? error.message : 'Không thể đăng bài lúc này.',
      })
    } finally {
      setIsPublishingPost(false)
    }
  }

  const handleCycleMood = () => {
    const moods = ['Tập trung ✨', 'Vượt mốc 🎯', 'Đầy năng lượng 🔥', null]
    const nextIdx = (moods.indexOf(selectedMood) + 1) % moods.length
    setSelectedMood(moods[nextIdx])
  }

  const canSubmit = composerText.trim().length > 0 || selectedMedia.length > 0

  const handleReportPostSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!reportTargetPost) return
    try {
      await reportPostMutation.mutateAsync({
        postId: reportTargetPost.id,
        reason: reportReason,
        description: reportDescription.trim(),
      })
      setReportTargetPost(null)
      setReportDescription('')
      setStatusBanner({ status: 'SUCCESS', text: 'Đã gửi báo cáo bài viết để quản trị viên xem xét.' })
    } catch (error) {
      setStatusBanner({
        status: 'ERROR',
        text: error instanceof Error ? error.message : 'Không thể gửi báo cáo bài viết.',
      })
    }
  }

  const rawFeedPosts = useMemo(() => feedQuery.data?.pages.flat() ?? [], [feedQuery.data])
  const mediaRequestItems = useMemo(() => rawFeedPosts.flatMap((post) => (post.media ?? []).map((item) => ({
    postId: post.id,
    mediaId: item.mediaId,
  }))), [rawFeedPosts])

  useEffect(() => {
    let cancelled = false
    const objectUrls: string[] = []
    if (!authenticated || mediaRequestItems.length === 0) {
      setPostMediaUrls({})
      return
    }
    void Promise.all(mediaRequestItems.map(async ({ postId, mediaId }) => {
      const blob = await socialApi.getPostMediaContent(postId, mediaId)
      const src = URL.createObjectURL(blob)
      objectUrls.push(src)
      return [`${postId}:${mediaId}`, src] as const
    })).then((entries) => {
      if (cancelled) {
        objectUrls.forEach((url) => URL.revokeObjectURL(url))
        return
      }
      setPostMediaUrls(Object.fromEntries(entries))
    }).catch(() => {
      if (!cancelled) setPostMediaUrls({})
    })
    return () => {
      cancelled = true
      objectUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [authenticated, mediaRequestItems])

  const feedPosts = authenticated
    ? rawFeedPosts.map((post) => mapPostRecord(post, viewerId, postMediaUrls))
    : SOCIAL_PREVIEW_POSTS

  const activeCommentPost = commentModalPostId
    ? feedPosts.find((post) => post.id === commentModalPostId) ?? null
    : null
  const commentsQuery = useQuery({
    queryKey: ['social', 'comments', activeCommentPost?.id],
    queryFn: () => socialApi.getComments(activeCommentPost!.id, 1, 50),
    enabled: Boolean(authenticated && activeCommentPost && !activeCommentPost.isPreviewFixture),
    retry: false,
  })
  const postDetailQuery = useQuery({
    queryKey: ['social', 'post', activeCommentPost?.id],
    queryFn: () => socialApi.getPostById(activeCommentPost!.id),
    enabled: Boolean(authenticated && activeCommentPost && !activeCommentPost.isPreviewFixture),
    retry: false,
  })
  const modalPost = postDetailQuery.data
    ? mapPostRecord(postDetailQuery.data, viewerId, postMediaUrls)
    : activeCommentPost
  const activeComments = authenticated && activeCommentPost && !activeCommentPost.isPreviewFixture
    ? (commentsQuery.data ?? []).map(mapCommentRecord)
    : activeCommentPost ? commentsByPost[activeCommentPost.id] ?? [] : []

  const handleToggleLikePost = (postId: string) => {
    const post = feedPosts.find((item) => item.id === postId)
    if (authenticated && post && !post.isPreviewFixture) {
      void reactionMutation.mutateAsync(postId).catch((error: unknown) => setStatusBanner({
        status: 'ERROR',
        text: error instanceof Error ? error.message : 'Không thể cập nhật reaction.',
      }))
      return
    }
    setLikedPosts((prev) => ({ ...prev, [postId]: !prev[postId] }))
  }

  const handleAddComment = async ({
    postId,
    text,
    replyToCommentId,
    imageUrl,
  }: {
    postId: string
    text: string
    replyToCommentId?: string
    imageUrl?: string
  }): Promise<boolean> => {
    const post = feedPosts.find((item) => item.id === postId)
    if (authenticated && post && !post.isPreviewFixture) {
      if (replyToCommentId || imageUrl) {
        setStatusBanner({
          status: 'UNAVAILABLE',
          text: imageUrl ? 'Bình luận bằng ảnh chưa được hỗ trợ.' : 'Trả lời theo chuỗi chưa được backend hỗ trợ.',
        })
        return false
      }
      try {
        await commentMutation.mutateAsync({ postId, content: text.trim() })
        setStatusBanner(null)
        return true
      } catch (error) {
        setStatusBanner({
          status: 'ERROR',
          text: error instanceof Error ? error.message : 'Không thể gửi bình luận lúc này.',
        })
        return false
      }
    }
    const newComment: UiSocialComment = {
      id: `local-c-${Date.now()}`,
      author: ownDisplayName || 'Bạn',
      text,
      timeLabel: 'Vừa xong',
      likes: 0,
      imageUrl,
      isLocalPreview: true,
      replies: [],
    }
    setCommentsByPost((prev) => {
      const current = prev[postId] ?? []
      if (replyToCommentId) {
        return {
          ...prev,
          [postId]: current.map((c) =>
            c.id === replyToCommentId
              ? { ...c, replies: [...(c.replies ?? []), newComment] }
              : c
          ),
        }
      }
      return { ...prev, [postId]: [...current, newComment] }
    })
    return true
  }

  const handleToggleLikeComment = (postId: string, commentId: string) => {
    setCommentsByPost((prev) => ({
      ...prev,
      [postId]: (prev[postId] ?? []).map((c) =>
        c.id === commentId
          ? {
              ...c,
              likedByMe: !c.likedByMe,
              likes: c.likedByMe ? Math.max(0, c.likes - 1) : c.likes + 1,
            }
          : c
      ),
    }))
  }

  return (
    <section
      className={`${styles.column} ${expandedWide ? styles.columnWide : ''}`.trim()}
      data-testid="social-feed-section"
      aria-label="Bảng tin Bạn bè LifeQuest"
    >
      {/* Hidden accessible file inputs for Add & Replace */}
      <input
        ref={addFileInputRef}
        type="file"
        accept={ALLOWED_IMAGE_ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Chọn ảnh cho bài viết từ thiết bị"
        data-testid="social-media-file-input"
        onChange={handleAddFilesChange}
      />
      <input
        ref={replaceFileInputRef}
        type="file"
        accept={ALLOWED_IMAGE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label="Thay thế ảnh minh chứng"
        data-testid="social-media-replace-input"
        onChange={handleReplaceFileChange}
      />

      {/* Approved Compact 2-Row Facebook-Style Composer (expands only while editing media) */}
      <form
        className={styles.composerCard}
        onSubmit={handleComposerSubmit}
        data-testid="social-composer-card"
        data-has-media={selectedMedia.length > 0 ? '1' : '0'}
      >
        {selectedMedia.length > 0 ? (
          <div className={styles.composerCaptionRow}>
            <span className={`${styles.composerAvatar} ${styles.avatar_teal}`} aria-hidden="true">
              {userInitial}
            </span>
            <label htmlFor="lq-social-composer" className="sr-only">
              Viết nội dung kèm ảnh cho bài đăng
            </label>
            <textarea
              id="lq-social-composer"
              className={styles.composerCaptionInput}
              value={composerText}
              onChange={(event) => setComposerText(event.target.value)}
              placeholder="Viết nội dung cho ảnh này..."
              maxLength={2000}
              rows={3}
              data-testid="social-composer-caption"
            />
            <button
              type="submit"
              className={styles.postBtn}
              disabled={!canSubmit || isPublishingPost}
              aria-label="Đăng bài chia sẻ"
            >
              <Send size={13} aria-hidden="true" />
              <span>{isPublishingPost ? 'Đang đăng...' : 'Đăng'}</span>
            </button>
          </div>
        ) : (
          <div className={styles.composerRow}>
            <span className={`${styles.composerAvatar} ${styles.avatar_teal}`} aria-hidden="true">
              {userInitial}
            </span>
            <label htmlFor="lq-social-composer" className="sr-only">
              Chia sẻ khoảnh khắc hoàn thành nhiệm vụ cùng bạn bè
            </label>
            <input
              id="lq-social-composer"
              className={styles.composerInput}
              value={composerText}
              onChange={(event) => setComposerText(event.target.value)}
              placeholder="Bạn vừa hoàn thành gì? Chia sẻ khoảnh khắc cùng bạn bè..."
              maxLength={2000}
            />
            <button
              type="submit"
              className={styles.postBtn}
              disabled={!canSubmit || isPublishingPost}
              aria-label="Đăng bài chia sẻ"
            >
              <Send size={13} aria-hidden="true" />
              <span>{isPublishingPost ? 'Đang đăng...' : 'Đăng'}</span>
            </button>
          </div>
        )}

        {/* Expanded local media preview drawer (only shown when user selects image(s)) */}
        {selectedMedia.length > 0 && (
          <div className={styles.mediaDrawer} data-testid="composer-media-drawer">
            <div className={styles.mediaDrawerHead}>
              <span className={styles.mediaDrawerLabel}>
                Xem trước cục bộ ({selectedMedia.length}/{MAX_COMPOSER_IMAGES} ảnh • chưa tải lên máy chủ)
              </span>
              <div className={styles.mediaDrawerTools}>
                {selectedMedia.length < MAX_COMPOSER_IMAGES && (
                  <button
                    type="button"
                    className={styles.drawerToolBtn}
                    onClick={() => addFileInputRef.current?.click()}
                  >
                    <ImagePlus size={12} aria-hidden="true" />
                    <span>Thêm ảnh</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`${styles.drawerToolBtn} ${styles.drawerClearBtn}`.trim()}
                  onClick={handleClearAllMedia}
                >
                  <Trash2 size={12} aria-hidden="true" />
                  <span>Xóa tất cả</span>
                </button>
              </div>
            </div>

            <SocialMediaGrid
              items={selectedMedia}
              editable
              onRemoveItem={handleRemoveMedia}
              onReplaceItem={handleRequestReplace}
            />
          </div>
        )}

        {mediaErrors.length > 0 && (
          <div className={styles.mediaErrorBox} role="alert" data-testid="social-media-error">
            {mediaErrors.map((msg) => (
              <div key={msg}>{msg}</div>
            ))}
          </div>
        )}

        <div className={styles.composerToolbar}>
          <div className={styles.toolbarLeft}>
            <button
              type="button"
              className={`${styles.toolChip} ${selectedMedia.length > 0 ? styles.toolChipActive : ''}`.trim()}
              onClick={() => addFileInputRef.current?.click()}
              data-testid="composer-add-photo-btn"
            >
              <Camera size={13} color="#168C78" aria-hidden="true" />
              <span>Ảnh bài viết</span>
            </button>

            <button
              type="button"
              className={`${styles.toolChip} ${selectedMood ? styles.toolChipActive : ''}`.trim()}
              onClick={handleCycleMood}
            >
              <Smile size={13} color="#D49400" aria-hidden="true" />
              <span>{selectedMood ?? 'Cảm xúc'}</span>
            </button>

            <button
              type="button"
              className={styles.privacyChip}
              onClick={() =>
                setComposerPrivacy((privacy) =>
                  privacy === 'FRIENDS' ? 'PRIVATE' : privacy === 'PRIVATE' ? 'PUBLIC' : 'FRIENDS'
                )
              }
              title="Chế độ hiển thị bài viết"
            >
              <Lock size={11} aria-hidden="true" />
              <span>{composerPrivacy === 'FRIENDS' ? 'Bạn bè' : composerPrivacy === 'PUBLIC' ? 'Công khai' : 'Riêng tư'}</span>
            </button>
          </div>

          <span className={styles.previewTag} title={authenticated ? 'Bảng tin đang lấy dữ liệu trực tiếp từ máy chủ.' : 'Dữ liệu mẫu để xem trước khi đăng nhập.'}>
            <Sparkles size={10} aria-hidden="true" />
            <span>{authenticated ? 'Đã kết nối' : 'Xem trước'}</span>
          </span>
        </div>
      </form>

      {statusBanner && (
        <div
          className={`${styles.toast} ${
            statusBanner.status === 'UNAVAILABLE' ? styles.toastUnavailable : ''
          }`.trim()}
          role="status"
          data-testid="social-capability-status"
        >
          {statusBanner.text}
        </div>
      )}

      {authenticated && feedQuery.isLoading && <div className={styles.toast} role="status">Đang tải bảng tin...</div>}
      {authenticated && feedQuery.isError && (
        <div className={`${styles.toast} ${styles.toastUnavailable}`} role="alert">
          Không thể tải bảng tin. Vui lòng thử tải lại trang.
        </div>
      )}

      {authenticated && !feedQuery.isLoading && !feedQuery.isError && feedPosts.length === 0 && (
        <div className={styles.toast} role="status">Bảng tin chưa có bài viết nào.</div>
      )}

      {/* Central Social Feed Cards reusing SocialMediaGrid + SocialMediaLightbox */}
      <div className={styles.feedList}>
        {feedPosts.map((post) => {
          const asset = SOCIAL_MOCK_ASSETS[post.illustrationKey]
          const typeMeta = QUEST_TYPE_META[post.questType]
          const TypeIcon = typeMeta.Icon
          const postComments = post.isPreviewFixture ? commentsByPost[post.id] ?? [] : []
          const totalCommentsCount = postComments.reduce(
            (acc, c) => acc + 1 + (c.replies?.length ?? 0),
            0
          )
          const latestComment = postComments[postComments.length - 1]
          const isLiked = post.isPreviewFixture
            ? Boolean(likedPosts[post.id])
            : Boolean(post.reactedByMe)
          const displayLikes = post.isPreviewFixture
            ? post.likeCount + (isLiked ? 1 : 0)
            : post.likeCount

          const postMedia: SocialMediaItem[] = post.isPreviewFixture ? [
            {
              id: `${post.id}-media-0`,
              src: asset.src,
              alt: post.illustrationAlt,
              aspectRatio: 2, // 360x180 original SVG illustration
              isPreviewFixture: true
            }
          ] : (post.media ?? []).filter((item) => item.src).map((item) => ({
            id: item.id,
            src: item.src,
            alt: item.alt,
          }))

          return (
            <article key={post.id} className={styles.postCard} data-testid="social-feed-post">
              <div className={styles.postHead}>
                <div className={styles.authorRow}>
                  <SafeProfileLink
                    to={resolveSocialProfileRoute(post.authorName, post.authorTag, post.authorId)}
                    ariaLabel={`Xem trang cá nhân của ${post.authorName}`}
                    testId={`social-author-link-${post.id}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 10,
                      textDecoration: 'none',
                      color: 'inherit',
                    }}
                  >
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
                  </SafeProfileLink>
                </div>

                <div className={styles.postHeaderRight}>
                  <span
                    className={styles.questBadge}
                    style={{ background: typeMeta.softBg, color: typeMeta.color }}
                  >
                    <TypeIcon size={12} strokeWidth={2.25} aria-hidden="true" />
                    <span>{post.questBadge}</span>
                  </span>
                  {authenticated && !post.isPreviewFixture && (
                    <div className={styles.postMenuWrap}>
                        <button
                          type="button"
                          className={styles.postMoreButton}
                          aria-label="Tùy chọn bài viết"
                          aria-haspopup="menu"
                          aria-expanded={openPostMenuId === post.id}
                          data-testid={`social-post-menu-btn-${post.id}`}
                          onClick={() => setOpenPostMenuId((currentId) => currentId === post.id ? null : post.id)}
                        >
                          <MoreHorizontal size={18} aria-hidden="true" />
                        </button>
                        {openPostMenuId === post.id && (
                          <div className={styles.postMenu} role="menu" aria-label="Tùy chọn bài viết">
                            {post.authorId === viewerId ? (
                              <>
                                <button
                                  type="button"
                                  className={styles.postMenuItem}
                                  role="menuitem"
                                  onClick={() => {
                                    setEditingPostId(post.id)
                                    setEditingCaption(post.caption)
                                    setOpenPostMenuId(null)
                                  }}
                                >
                                  <Pencil size={15} aria-hidden="true" /> Chỉnh sửa bài viết
                                </button>
                                <button
                                  type="button"
                                  className={styles.postMenuItem}
                                  role="menuitem"
                                  onClick={() => {
                                    const nextVisibility: PrivacyMode = post.visibility === 'FRIENDS'
                                      ? 'PRIVATE'
                                      : post.visibility === 'PRIVATE' ? 'PUBLIC' : 'FRIENDS'
                                    setOpenPostMenuId(null)
                                    void updatePostMutation.mutateAsync({
                                      postId: post.id,
                                      visibility: nextVisibility,
                                    }).then(() => setStatusBanner({
                                      status: 'SUCCESS',
                                      text: `Đã đổi quyền riêng tư thành ${nextVisibility === 'FRIENDS' ? 'Bạn bè' : nextVisibility === 'PUBLIC' ? 'Công khai' : 'Riêng tư'}.`,
                                    })).catch((error: unknown) => setStatusBanner({
                                      status: 'ERROR',
                                      text: error instanceof Error ? error.message : 'Không thể đổi quyền riêng tư.',
                                    }))
                                  }}
                                >
                                  <Lock size={15} aria-hidden="true" /> Đổi quyền riêng tư
                                  <span className={styles.postMenuHint}>{post.visibility === 'FRIENDS' ? 'Bạn bè' : post.visibility === 'PUBLIC' ? 'Công khai' : 'Riêng tư'}</span>
                                </button>
                                <button
                                  type="button"
                                  className={`${styles.postMenuItem} ${styles.postMenuDanger}`}
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenPostMenuId(null)
                                    if (!window.confirm('Bạn có chắc muốn xóa bài viết này?')) return
                                    void deletePostMutation.mutateAsync(post.id).then(() => {
                                      setStatusBanner({ status: 'SUCCESS', text: 'Đã xóa bài viết.' })
                                    }).catch((error: unknown) => setStatusBanner({
                                      status: 'ERROR',
                                      text: error instanceof Error ? error.message : 'Không thể xóa bài viết.',
                                    }))
                                  }}
                                >
                                  <Trash2 size={15} aria-hidden="true" /> Xóa bài viết
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className={`${styles.postMenuItem} ${styles.postMenuDanger}`}
                                role="menuitem"
                                onClick={() => {
                                  setOpenPostMenuId(null)
                                  setReportTargetPost(post)
                                  setReportReason('INAPPROPRIATE_CONTENT')
                                  setReportDescription('')
                                }}
                                data-testid={`social-report-btn-${post.id}`}
                              >
                                <Flag size={15} aria-hidden="true" /> Báo cáo bài viết
                              </button>
                            )}
                          </div>
                        )}
                    </div>
                  )}
                </div>
              </div>

              {editingPostId === post.id ? (
                <div className={styles.editPostBox}>
                  <textarea
                    value={editingCaption}
                    onChange={(event) => setEditingCaption(event.target.value)}
                    maxLength={2000}
                    aria-label="Nội dung bài viết"
                    className={styles.editPostCaption}
                  />
                  <div className={styles.editPostActions}>
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => setEditingPostId(null)}
                    >
                      <X size={14} aria-hidden="true" /> Hủy
                    </button>
                    <button
                      type="button"
                      className={styles.postBtn}
                      disabled={!editingCaption.trim() || updatePostMutation.isPending}
                      onClick={() => void updatePostMutation.mutateAsync({
                        postId: post.id,
                        caption: editingCaption.trim(),
                        visibility: post.visibility,
                      }).then(() => {
                        setEditingPostId(null)
                        setStatusBanner({ status: 'SUCCESS', text: 'Đã cập nhật bài viết.' })
                      }).catch((error: unknown) => setStatusBanner({
                        status: 'ERROR',
                        text: error instanceof Error ? error.message : 'Không thể cập nhật bài viết.',
                      }))}
                    >
                      <Check size={14} aria-hidden="true" /> Lưu thay đổi
                    </button>
                  </div>
                </div>
              ) : (
                <p className={styles.caption}>{post.caption}</p>
              )}

              <SocialMediaGrid items={postMedia} />

              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.actionBtn}
                  onClick={() => handleToggleLikePost(post.id)}
                  style={isLiked ? { color: '#F26B3A', fontWeight: 700 } : undefined}
                >
                  <Heart
                    size={15}
                    fill={isLiked ? '#F26B3A' : 'none'}
                    color={isLiked ? '#F26B3A' : 'currentColor'}
                    aria-hidden="true"
                  />
                  <span>{displayLikes} Cổ vũ</span>
                </button>

                <button
                  type="button"
                  className={styles.actionBtn}
                  onClick={() => setCommentModalPostId(post.id)}
                  data-testid={`social-comment-btn-${post.id}`}
                >
                  <MessageCircle size={15} aria-hidden="true" />
                  <span>{post.isPreviewFixture ? totalCommentsCount : post.commentCount ?? 0} Bình luận</span>
                </button>

                <button
                  type="button"
                  className={styles.actionBtn}
                  onClick={() => setShareTargetPost(post)}
                  data-testid={`social-share-btn-${post.id}`}
                >
                  <Share2 size={15} aria-hidden="true" />
                  <span>Chia sẻ</span>
                </button>

              </div>

              {latestComment && (
                <div className={styles.fbInlineCommentPreview}>
                  <button
                    type="button"
                    className={styles.fbViewAllCommentsBtn}
                    onClick={() => setCommentModalPostId(post.id)}
                  >
                    {totalCommentsCount > 1
                      ? `Xem tất cả ${totalCommentsCount} bình luận`
                      : 'Xem bình luận & trả lời'}
                  </button>
                  <div className={styles.commentItem}>
                    <SafeProfileLink
                      to={resolveSocialProfileRoute(latestComment.author)}
                      className={styles.commentAuthor}
                      style={{ textDecoration: 'none', color: 'inherit' }}
                    >
                      {latestComment.author}
                    </SafeProfileLink>
                    <span className={styles.commentText}>{latestComment.text}</span>
                    <span className={styles.commentTime}>{latestComment.timeLabel}</span>
                  </div>
                </div>
              )}
            </article>
          )
        })}
      </div>

      {authenticated && feedQuery.hasNextPage && (
        <div className={styles.paginationWrap}>
          <button
          type="button"
          className={styles.loadMoreBtn}
          disabled={feedQuery.isFetchingNextPage}
          onClick={() => void feedQuery.fetchNextPage()}
        >
            {feedQuery.isFetchingNextPage ? 'Đang tải...' : 'Tải thêm bài viết'}
        </button>
        </div>
      )}

      <SocialCommentsModal
        post={modalPost}
        comments={activeComments}
        commentsLoading={commentsQuery.isLoading}
        commentStatusMessage={statusBanner?.status === 'ERROR' || statusBanner?.status === 'UNAVAILABLE' ? statusBanner.text : undefined}
        viewerName={liveDisplayName}
        viewerId={viewerId}
        likedPost={activeCommentPost
          ? activeCommentPost.isPreviewFixture
            ? Boolean(likedPosts[activeCommentPost.id])
            : Boolean(activeCommentPost.reactedByMe)
          : false}
        likeCount={
          activeCommentPost
            ? activeCommentPost.isPreviewFixture
              ? activeCommentPost.likeCount + (likedPosts[activeCommentPost.id] ? 1 : 0)
              : activeCommentPost.likeCount
            : 0
        }
        resolveProfileRoute={resolveSocialProfileRoute}
        onToggleLikePost={() => {
          if (activeCommentPost) handleToggleLikePost(activeCommentPost.id)
        }}
        onSharePost={(p) => setShareTargetPost(p)}
        onAddComment={handleAddComment}
        onToggleLikeComment={handleToggleLikeComment}
        onDeleteComment={({ postId, commentId }) => {
          void deleteCommentMutation.mutateAsync({ postId, commentId }).then(() => {
            setStatusBanner({ status: 'SUCCESS', text: 'Đã xóa bình luận.' })
          }).catch((error: unknown) => setStatusBanner({
            status: 'ERROR',
            text: error instanceof Error ? error.message : 'Không thể xóa bình luận.',
          }))
        }}
        onClose={() => setCommentModalPostId(null)}
      />

      <SocialShareDialog post={shareTargetPost} onClose={() => setShareTargetPost(null)} />

      {reportTargetPost && (
        <div className={styles.shareBackdrop} role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setReportTargetPost(null)
        }}>
          <form className={styles.shareDialog} onSubmit={handleReportPostSubmit} aria-label="Báo cáo bài viết">
            <div className={styles.shareHeader}>
              <div className={styles.shareTitleWrap}>
                <span className={styles.shareTitleIcon}><Flag size={16} aria-hidden="true" /></span>
                <div>
                  <h2 className={styles.shareTitle}>Báo cáo bài viết</h2>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: '#6b7f8f' }}>Báo cáo sẽ được gửi đến quản trị viên xem xét.</p>
                </div>
              </div>
              <button type="button" className={styles.actionBtn} onClick={() => setReportTargetPost(null)} aria-label="Đóng báo cáo">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
              Lý do báo cáo
              <select value={reportReason} onChange={(event) => setReportReason(event.target.value)} required style={{ minHeight: 40, padding: '0 10px', borderRadius: 10, border: '1px solid #d7dee4', font: 'inherit' }}>
                <option value="INAPPROPRIATE_CONTENT">Nội dung không phù hợp</option>
                <option value="SPAM">Spam hoặc quảng cáo</option>
                <option value="HARASSMENT">Quấy rối hoặc bắt nạt</option>
                <option value="SCAM">Lừa đảo</option>
                <option value="OTHER">Lý do khác</option>
              </select>
            </label>
            <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700 }}>
              Mô tả thêm (không bắt buộc)
              <textarea value={reportDescription} onChange={(event) => setReportDescription(event.target.value)} maxLength={1000} rows={4} placeholder="Cho chúng tôi biết thêm về vấn đề..." style={{ padding: 10, borderRadius: 10, border: '1px solid #d7dee4', resize: 'vertical', font: 'inherit' }} />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className={styles.actionBtn} onClick={() => setReportTargetPost(null)}>Hủy</button>
              <button type="submit" className={styles.postBtn} disabled={reportPostMutation.isPending}>
                {reportPostMutation.isPending ? 'Đang gửi...' : 'Gửi báo cáo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
