import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Camera,
  Flag,
  Heart,
  ImagePlus,
  Lock,
  MessageCircle,
  Send,
  Share2,
  Smile,
  Sparkles,
  Trash2
} from 'lucide-react'
import { SOCIAL_MOCK_ASSETS } from '@/assets/social'
import { QUEST_TYPE_META } from '@/components/ui/questIconMeta'
import { mediaApi } from '@/services/api/mediaApi'
import { messagesApi, type ConversationDto } from '@/services/api/messagesApi'
import {
  socialApi,
  type SocialCommentDto,
  type SocialPostDto
} from '@/services/api/socialApi'
import {
  SOCIAL_CAPABILITY_MATRIX,
  type SocialFeedPost
} from '@/services/api/socialContracts'
import { socketClient } from '@/services/socketClient'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import type { PrivacyMode } from '@/types/domain'
import { SocialMediaGrid } from './media/SocialMediaGrid'
import {
  SOCIAL_IMAGE_SHAPES,
  normalizeImageShape,
  type SocialImageShape
} from './media/imageShape'
import {
  ALLOWED_IMAGE_ACCEPT,
  MAX_COMPOSER_IMAGES,
  validateImageFiles,
  type SocialMediaItem
} from './media/mediaValidation'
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

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 60) return 'Vừa xong'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`
  return new Date(iso).toLocaleDateString('vi-VN')
}

export interface SocialFeedSectionProps {
  expandedWide: boolean
  userInitial: string
}

export function SocialFeedSection({ expandedWide, userInitial }: SocialFeedSectionProps) {
  const queryClient = useQueryClient()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const currentUserId = useAuthStore((s) => s.user?.id ?? '')
  const composerText = useUiStore((s) => s.socialComposerDraft)
  const setComposerText = useUiStore((s) => s.setSocialComposerDraft)

  const [composerPrivacy, setComposerPrivacy] = useState<PrivacyMode>('FRIENDS')
  const [selectedMood, setSelectedMood] = useState<string | null>(null)
  const [selectedMedia, setSelectedMedia] = useState<SocialMediaItem[]>([])
  const [composerShape, setComposerShape] = useState<SocialImageShape>('RECTANGLE')
  const [selectedFilesMap, setSelectedFilesMap] = useState<Record<string, File>>({})
  const [mediaErrors, setMediaErrors] = useState<string[]>([])
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null)
  const [submittingPost, setSubmittingPost] = useState(false)
  const [feedLimit, setFeedLimit] = useState(10)

  const [openComments, setOpenComments] = useState<Record<string, boolean>>({
    'social-feed-1': true
  })
  const [commentsByPost, setCommentsByPost] = useState<Record<string, SocialCommentDto[]>>({})
  const [commentDraftByPost, setCommentDraftByPost] = useState<Record<string, string>>({})
  const [forwardTargetPostId, setForwardTargetPostId] = useState<string | null>(null)
  const [reportTargetPostId, setReportTargetPostId] = useState<string | null>(null)
  const [reportReason, setReportReason] = useState('Ảnh không đúng chủ đề / gian lận')
  const [statusBanner, setStatusBanner] = useState<{
    status: 'PENDING' | 'UNAVAILABLE' | 'OK'
    text: string
  } | null>(null)

  const addFileInputRef = useRef<HTMLInputElement>(null)
  const replaceFileInputRef = useRef<HTMLInputElement>(null)
  const activeObjectUrlsRef = useRef<Set<string>>(new Set())
  const openCommentsRef = useRef(openComments)
  openCommentsRef.current = openComments

  const liveFeedQuery = useQuery({
    queryKey: ['social-feed', currentUserId, feedLimit],
    queryFn: () => socialApi.getFeed({ page: 1, limit: feedLimit }),
    enabled: isAuthenticated && Boolean(currentUserId)
  })

  useEffect(() => {
    if (!isAuthenticated) return
    const unsubNew = socketClient.on('social:post_new', () => {
      void queryClient.invalidateQueries({ queryKey: ['social-feed'] })
    })
    const unsubUpdated = socketClient.on<{ postId?: string }>('social:post_updated', (payload) => {
      void queryClient.invalidateQueries({ queryKey: ['social-feed'] })
      if (payload?.postId && openCommentsRef.current[payload.postId]) {
        const targetId = payload.postId
        void socialApi
          .getComments(targetId, { page: 1, limit: 20 })
          .then((list) => {
            setCommentsByPost((prev) => ({ ...prev, [targetId]: list }))
          })
          .catch(() => undefined)
      }
    })
    return () => {
      unsubNew()
      unsubUpdated()
    }
  }, [isAuthenticated, queryClient])

  const conversationsQuery = useQuery({
    queryKey: ['conversations'],
    queryFn: () => messagesApi.getConversations(),
    enabled: isAuthenticated && Boolean(forwardTargetPostId)
  })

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
      const nextFileEntries: Record<string, File> = {}
      const nextItems: SocialMediaItem[] = valid.map((file, idx) => {
        const id = `local-media-${Date.now()}-${idx}`
        const objectUrl = URL.createObjectURL(file)
        activeObjectUrlsRef.current.add(objectUrl)
        nextFileEntries[id] = file
        return {
          id,
          src: objectUrl,
          alt: composerText.trim() || `Ảnh đính kèm: ${file.name}`,
          isObjectUrl: true,
          fileName: file.name,
          fileSize: file.size
        }
      })
      setSelectedFilesMap((prev) => ({ ...prev, ...nextFileEntries }))
      setSelectedMedia((prev) => [...prev, ...nextItems])
    }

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

      setSelectedFilesMap((prev) => ({ ...prev, [replaceTargetId]: file }))
      setSelectedMedia((prev) =>
        prev.map((item) => {
          if (item.id !== replaceTargetId) return item
          if (item.isObjectUrl) revokeObjectUrl(item.src)
          return {
            ...item,
            src: newUrl,
            alt: composerText.trim() || `Ảnh đính kèm: ${file.name}`,
            isObjectUrl: true,
            fileName: file.name,
            fileSize: file.size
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
    setSelectedFilesMap((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    setMediaErrors([])
  }

  const handleClearAllMedia = () => {
    selectedMedia.forEach((item) => {
      if (item.isObjectUrl) revokeObjectUrl(item.src)
    })
    setSelectedMedia([])
    setSelectedFilesMap({})
    setMediaErrors([])
    setComposerShape('RECTANGLE')
  }

  const handleComposerSubmit = async (e: FormEvent) => {
    e.preventDefault()

    if (!isAuthenticated) {
      if (selectedMedia.length > 0) {
        const uploadCap = SOCIAL_CAPABILITY_MATRIX.photoUpload
        setStatusBanner({
          status: 'UNAVAILABLE',
          text: `${uploadCap.status}: Đã xem trước ${selectedMedia.length} ảnh cục bộ — ${uploadCap.note}`
        })
        return
      }
      const cap = SOCIAL_CAPABILITY_MATRIX.createPost
      setStatusBanner({
        status: 'PENDING',
        text: `${cap.status}: ${cap.label} (${cap.endpoint}) — ${cap.note}`
      })
      return
    }

    if (submittingPost) return
    setSubmittingPost(true)
    setStatusBanner(null)

    try {
      const uploadedMediaIds: string[] = []
      for (const item of selectedMedia) {
        const file = selectedFilesMap[item.id]
        if (!file) continue
        const uploaded = await mediaApi.uploadImage(file, 'social')
        if (uploaded.mediaId) uploadedMediaIds.push(uploaded.mediaId)
      }

      const captionWithMood = [composerText.trim(), selectedMood].filter(Boolean).join(' • ')

      const createdPost = await socialApi.createPost({
        postType: 'MANUAL',
        caption: captionWithMood || 'Đã chia sẻ một khoảnh khắc mới',
        visibility: composerPrivacy,
        ...(uploadedMediaIds.length > 0
          ? {
              sourceType: 'MEDIA',
              sourceId: uploadedMediaIds[0],
              mediaIds: uploadedMediaIds,
              ...(uploadedMediaIds.length === 1 ? { imageShape: composerShape } : {})
            }
          : {})
      })

      setComposerText('')
      setSelectedMood(null)
      handleClearAllMedia()
      queryClient.setQueryData<SocialPostDto[]>(
        ['social-feed', currentUserId, feedLimit],
        (old = []) => [createdPost, ...old.filter((p) => p.id !== createdPost.id)]
      )
      await queryClient.invalidateQueries({ queryKey: ['social-feed'] })
      await liveFeedQuery.refetch()
      setStatusBanner({
        status: 'OK',
        text: 'Đã đăng bài viết mới lên Bảng tin!'
      })
    } catch (err) {
      setStatusBanner({
        status: 'UNAVAILABLE',
        text: err instanceof Error ? err.message : 'Không thể đăng bài viết.'
      })
    } finally {
      setSubmittingPost(false)
    }
  }

  const handleCycleMood = () => {
    const moods = ['Tập trung ✨', 'Vượt mốc 🎯', 'Đầy năng lượng 🔥', null]
    const nextIdx = (moods.indexOf(selectedMood) + 1) % moods.length
    setSelectedMood(moods[nextIdx])
  }

  const showCapabilityStatus = (key: keyof typeof SOCIAL_CAPABILITY_MATRIX) => {
    const cap = SOCIAL_CAPABILITY_MATRIX[key]
    setStatusBanner({
      status: cap.status === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'PENDING',
      text: `${cap.status}: ${cap.label}${cap.endpoint ? ` (${cap.endpoint})` : ''} — ${cap.note}`
    })
  }

  const handleToggleLiveComments = async (postId: string) => {
    const nextOpen = !openComments[postId]
    setOpenComments((prev) => ({ ...prev, [postId]: nextOpen }))
    if (nextOpen && isAuthenticated) {
      try {
        const list = await socialApi.getComments(postId, { page: 1, limit: 20 })
        setCommentsByPost((prev) => ({ ...prev, [postId]: list }))
      } catch {
        // ignore
      }
    }
  }

  const handleLiveReaction = async (postId: string) => {
    try {
      await socialApi.toggleReaction(postId, 'LIKE')
      await queryClient.invalidateQueries({ queryKey: ['social-feed'] })
    } catch (err) {
      setStatusBanner({
        status: 'UNAVAILABLE',
        text: err instanceof Error ? err.message : 'Không thể thả cảm xúc.'
      })
    }
  }

  const handleLiveCommentSubmit = async (e: FormEvent, postId: string) => {
    e.preventDefault()
    const text = (commentDraftByPost[postId] ?? '').trim()
    if (!text) return
    try {
      const created = await socialApi.addComment(postId, text)
      setCommentDraftByPost((prev) => ({ ...prev, [postId]: '' }))
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] ?? []), created]
      }))
      await queryClient.invalidateQueries({ queryKey: ['social-feed'] })
    } catch (err) {
      setStatusBanner({
        status: 'UNAVAILABLE',
        text: err instanceof Error ? err.message : 'Không thể gửi bình luận.'
      })
    }
  }

  const handleForwardPost = async (postId: string, conversationId: string) => {
    try {
      await socialApi.forwardPost(postId, { conversationId })
      setForwardTargetPostId(null)
      setStatusBanner({
        status: 'OK',
        text: 'Đã chuyển tiếp bài viết vào phòng chat!'
      })
    } catch (err) {
      setStatusBanner({
        status: 'UNAVAILABLE',
        text: err instanceof Error ? err.message : 'Không thể chuyển tiếp bài viết.'
      })
    }
  }

  const handleReportPost = async (postId: string) => {
    try {
      const res = await socialApi.reportPost(postId, {
        reason: reportReason.trim() || 'Ảnh không đúng chủ đề / gian lận'
      })
      setReportTargetPostId(null)
      setStatusBanner({
        status: 'OK',
        text: res.flagged
          ? 'Đã gửi báo cáo. Bài viết đã vượt ngưỡng cảnh báo để Admin kiểm duyệt.'
          : 'Đã ghi nhận báo cáo vi phạm của bạn.'
      })
    } catch (err) {
      setStatusBanner({
        status: 'UNAVAILABLE',
        text: err instanceof Error ? err.message : 'Không thể gửi báo cáo.'
      })
    }
  }

  const canSubmit = composerText.trim().length > 0 || selectedMedia.length > 0
  const livePosts: SocialPostDto[] = liveFeedQuery.data ?? []

  return (
    <section
      className={`${styles.column} ${expandedWide ? styles.columnWide : ''}`.trim()}
      data-testid="social-feed-section"
      aria-label="Bảng tin Bạn bè LifeQuest"
    >
      <input
        ref={addFileInputRef}
        type="file"
        accept={ALLOWED_IMAGE_ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Chọn ảnh minh chứng từ thiết bị"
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

      <form
        className={styles.composerCard}
        onSubmit={(e) => void handleComposerSubmit(e)}
        data-testid="social-composer-card"
        data-has-media={selectedMedia.length > 0 ? '1' : '0'}
      >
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
            onChange={(e) => setComposerText(e.target.value)}
            placeholder="Bạn vừa hoàn thành gì? Chia sẻ khoảnh khắc cùng bạn bè..."
          />
          <button
            type="submit"
            className={styles.postBtn}
            disabled={!canSubmit || submittingPost}
            aria-label="Đăng bài chia sẻ"
          >
            <Send size={13} aria-hidden="true" />
            <span>{submittingPost ? 'Đang đăng...' : 'Đăng'}</span>
          </button>
        </div>

        {selectedMedia.length > 0 && (
          <div className={styles.mediaDrawer} data-testid="composer-media-drawer">
            <div className={styles.mediaDrawerHead}>
              <span className={styles.mediaDrawerLabel}>
                {isAuthenticated
                  ? `Ảnh đính kèm (${selectedMedia.length}/${MAX_COMPOSER_IMAGES})`
                  : `Xem trước cục bộ (${selectedMedia.length}/${MAX_COMPOSER_IMAGES} ảnh • chưa tải lên máy chủ)`}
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

            {selectedMedia.length === 1 && (
              <div
                role="radiogroup"
                aria-label="Chọn khung hình ảnh"
                data-testid="social-shape-picker"
                style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}
              >
                {SOCIAL_IMAGE_SHAPES.map((s) => {
                  const active = composerShape === s.id
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`social-shape-${s.id}`}
                      onClick={() => setComposerShape(s.id)}
                      style={{
                        border: active ? '1.5px solid #f26733' : '1px solid #e2d8c8',
                        background: active ? '#fff2e8' : '#fff',
                        color: active ? '#c2410c' : '#475569',
                        borderRadius: 999,
                        padding: '5px 11px',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {s.icon} {s.label}
                    </button>
                  )
                })}
              </div>
            )}

            <SocialMediaGrid
              items={selectedMedia}
              shape={composerShape}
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
              <span>Ảnh minh chứng</span>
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
                setComposerPrivacy((p) =>
                  p === 'FRIENDS' ? 'PUBLIC' : p === 'PUBLIC' ? 'PRIVATE' : 'FRIENDS'
                )
              }
              title="Chế độ hiển thị bài viết"
            >
              <Lock size={11} aria-hidden="true" />
              <span>
                {composerPrivacy === 'PUBLIC'
                  ? 'Công khai'
                  : composerPrivacy === 'FRIENDS'
                    ? 'Bạn bè'
                    : 'Riêng tư'}
              </span>
            </button>
          </div>

          {!isAuthenticated && (
            <span className={styles.previewTag} title={SOCIAL_CAPABILITY_MATRIX.friendsFeed.note}>
              <Sparkles size={10} aria-hidden="true" />
              <span>Xem trước • PENDING</span>
            </span>
          )}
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

      {isAuthenticated ? (
        <>
          <div className={styles.feedList}>
            {liveFeedQuery.isLoading ? (
              <div className={styles.postCard}>Đang tải bảng tin...</div>
            ) : liveFeedQuery.isError ? (
              <div className={styles.postCard} style={{ color: '#b91c1c' }}>
                <div>
                  Không thể tải bảng tin:{' '}
                  {liveFeedQuery.error instanceof Error
                    ? liveFeedQuery.error.message
                    : 'Lỗi kết nối máy chủ'}
                </div>
                <button
                  type="button"
                  className={styles.actionBtn}
                  style={{ marginTop: 8 }}
                  onClick={() => void liveFeedQuery.refetch()}
                >
                  Thử lại
                </button>
              </div>
            ) : livePosts.length === 0 ? (
              <div className={styles.postCard}>
                Chưa có bài viết nào trên bảng tin. Hãy đăng bài đầu tiên hoặc chia sẻ ảnh hoàn thành nhiệm vụ!
              </div>
            ) : (
              livePosts.map((post) => {
                const authorName =
                  post.user?.profile?.displayName?.trim() || post.user?.username || 'LifeQuest User'
                const authorTag = `@${post.user?.username || 'user'}`
                const commentsOpen = Boolean(openComments[post.id])
                const loadedComments = commentsByPost[post.id] ?? []
                const likeCount = post._count?.reactions ?? post.reactions?.length ?? 0
                const hasReacted = Boolean(post.reactions?.some((r) => r.userId === currentUserId))
                const commentCount = post._count?.comments ?? loadedComments.length
                const rawUrls =
                  Array.isArray(post.mediaUrls) && post.mediaUrls.length > 0
                    ? post.mediaUrls
                    : post.mediaUrl || post.media?.url
                      ? [post.mediaUrl || post.media!.url!]
                      : []
                const postMedia: SocialMediaItem[] = rawUrls.map((url, idx) => ({
                  id: `${post.id}-media-${idx}`,
                  src: url,
                  alt: post.caption || 'Ảnh minh chứng LifeQuest',
                  aspectRatio: 16 / 9
                }))

                return (
                  <article key={post.id} className={styles.postCard} data-testid="social-feed-post">
                    <div className={styles.postHead}>
                      <div className={styles.authorRow}>
                        <span className={`${styles.avatar} ${styles.avatar_teal}`} aria-hidden="true">
                          {getInitials(authorName)}
                        </span>
                        <div>
                          <div className={styles.authorLine}>
                            <span className={styles.authorName}>{authorName}</span>
                            <span className={styles.authorTag}>{authorTag}</span>
                          </div>
                          <div className={styles.metaLine}>
                            <span>{formatRelativeTime(post.createdAt)}</span>
                            <span>•</span>
                            <span className={styles.privacyTag}>
                              <Lock size={10} aria-hidden="true" />
                              <span>
                                {post.visibility === 'PUBLIC'
                                  ? 'Công khai'
                                  : post.visibility === 'FRIENDS'
                                    ? 'Bạn bè'
                                    : 'Riêng tư'}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {post.questTitle && (
                        <span
                          className={styles.questBadge}
                          style={{ background: '#ecfdf5', color: '#0f766e' }}
                        >
                          <Sparkles size={12} aria-hidden="true" />
                          <span>{post.questTitle}</span>
                        </span>
                      )}
                    </div>

                    {post.caption && <p className={styles.caption}>{post.caption}</p>}

                    {postMedia.length > 0 && (
                      <SocialMediaGrid
                        items={postMedia}
                        shape={normalizeImageShape(post.imageShape)}
                      />
                    )}

                    <div className={styles.actionRow}>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        style={hasReacted ? { color: '#dc2626', fontWeight: 700 } : undefined}
                        onClick={() => void handleLiveReaction(post.id)}
                      >
                        <Heart
                          size={15}
                          aria-hidden="true"
                          fill={hasReacted ? '#dc2626' : 'none'}
                        />
                        <span>{likeCount} Cổ vũ</span>
                      </button>

                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => void handleToggleLiveComments(post.id)}
                        aria-expanded={commentsOpen}
                      >
                        <MessageCircle size={15} aria-hidden="true" />
                        <span>{commentCount} Bình luận</span>
                      </button>

                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() =>
                          setForwardTargetPostId((prev) => (prev === post.id ? null : post.id))
                        }
                      >
                        <Share2 size={15} aria-hidden="true" />
                        <span>Chia sẻ</span>
                      </button>

                      {post.userId !== currentUserId && (
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() =>
                            setReportTargetPostId((prev) => (prev === post.id ? null : post.id))
                          }
                          title="Báo cáo ảnh sai chủ đề / gian lận"
                        >
                          <Flag size={14} aria-hidden="true" />
                          <span>Báo cáo</span>
                        </button>
                      )}
                    </div>

                    {forwardTargetPostId === post.id && (
                      <div className={styles.commentsBox}>
                        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                          Chuyển tiếp bài viết vào phòng chat:
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {(conversationsQuery.data ?? []).map((conv: ConversationDto) => {
                            const label =
                              conv.type === 'GROUP'
                                ? conv.name || 'Nhóm chat'
                                : conv.members.find((m) => m.userId !== currentUserId)?.user?.username ||
                                  'Chat 1-1'
                            return (
                              <button
                                key={conv.id}
                                type="button"
                                className={styles.drawerToolBtn}
                                onClick={() => void handleForwardPost(post.id, conv.id)}
                              >
                                {conv.type === 'GROUP' ? '👥 ' : '💬 '}
                                {label}
                              </button>
                            )
                          })}
                          {(conversationsQuery.data ?? []).length === 0 && (
                            <span style={{ fontSize: 12, color: '#64748b' }}>
                              Chưa có phòng chat nào.
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {reportTargetPostId === post.id && (
                      <div className={styles.commentsBox}>
                        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                          Báo cáo bài viết / ảnh gian lận:
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            className={styles.commentInput}
                            value={reportReason}
                            onChange={(e) => setReportReason(e.target.value)}
                            placeholder="Lý do báo cáo..."
                          />
                          <button
                            type="button"
                            className={styles.commentSendBtn}
                            onClick={() => void handleReportPost(post.id)}
                          >
                            Gửi báo cáo
                          </button>
                        </div>
                      </div>
                    )}

                    {commentsOpen && (
                      <div className={styles.commentsBox}>
                        {loadedComments.map((c) => (
                          <div key={c.id} className={styles.commentItem}>
                            <span className={styles.commentAuthor}>
                              {c.user?.profile?.displayName || c.user?.username || 'Bạn'}
                            </span>
                            <span className={styles.commentText}>{c.content}</span>
                            <span className={styles.commentTime}>
                              {formatRelativeTime(c.createdAt)}
                            </span>
                          </div>
                        ))}
                        <form
                          className={styles.commentForm}
                          onSubmit={(e) => void handleLiveCommentSubmit(e, post.id)}
                        >
                          <input
                            className={styles.commentInput}
                            value={commentDraftByPost[post.id] ?? ''}
                            onChange={(e) =>
                              setCommentDraftByPost((prev) => ({
                                ...prev,
                                [post.id]: e.target.value
                              }))
                            }
                            placeholder="Viết bình luận..."
                            aria-label={`Bình luận cho bài của ${authorName}`}
                          />
                          <button type="submit" className={styles.commentSendBtn}>
                            Gửi
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                )
              })
            )}
          </div>

          <div className={styles.paginationWrap}>
            <button
              type="button"
              className={styles.loadMoreBtn}
              onClick={() => setFeedLimit((n) => n + 10)}
            >
              Tải thêm bài viết
            </button>
          </div>
        </>
      ) : (
        <>
          <div className={styles.feedList}>
            {SOCIAL_PREVIEW_POSTS.map((post) => {
              const asset = SOCIAL_MOCK_ASSETS[post.illustrationKey]
              const typeMeta = QUEST_TYPE_META[post.questType]
              const TypeIcon = typeMeta.Icon
              const commentsOpen = Boolean(openComments[post.id])

              const postMedia: SocialMediaItem[] = [
                {
                  id: `${post.id}-media-0`,
                  src: asset.src,
                  alt: post.illustrationAlt,
                  aspectRatio: 2,
                  isPreviewFixture: true
                }
              ]

              return (
                <article key={post.id} className={styles.postCard} data-testid="social-feed-post">
                  <div className={styles.postHead}>
                    <div className={styles.authorRow}>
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
                            <span>{post.visibility === 'FRIENDS' ? 'Chỉ bạn bè' : 'Riêng tư'}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={styles.questBadge}
                      style={{ background: typeMeta.softBg, color: typeMeta.color }}
                    >
                      <TypeIcon size={12} strokeWidth={2.25} aria-hidden="true" />
                      <span>{post.questBadge}</span>
                    </span>
                  </div>

                  <p className={styles.caption}>{post.caption}</p>

                  <SocialMediaGrid items={postMedia} />

                  <div className={styles.actionRow}>
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => showCapabilityStatus('reactions')}
                    >
                      <Heart size={15} aria-hidden="true" />
                      <span>{post.likeCount} Cổ vũ</span>
                    </button>

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() =>
                        setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                      }
                      aria-expanded={commentsOpen}
                    >
                      <MessageCircle size={15} aria-hidden="true" />
                      <span>{post.comments.length} Bình luận</span>
                    </button>

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => showCapabilityStatus('sharePost')}
                    >
                      <Share2 size={15} aria-hidden="true" />
                      <span>Chia sẻ</span>
                    </button>
                  </div>

                  {commentsOpen && (
                    <div className={styles.commentsBox}>
                      {post.comments.map((c) => (
                        <div key={c.id} className={styles.commentItem}>
                          <span className={styles.commentAuthor}>{c.author}</span>
                          <span className={styles.commentText}>{c.text}</span>
                          <span className={styles.commentTime}>{c.timeLabel}</span>
                        </div>
                      ))}
                      <form
                        className={styles.commentForm}
                        onSubmit={(e) => {
                          e.preventDefault()
                          showCapabilityStatus('comments')
                        }}
                      >
                        <input
                          className={styles.commentInput}
                          placeholder="Bình luận sẽ mở khi đồng bộ Social API (PENDING)..."
                          aria-label={`Bình luận cho bài của ${post.authorName}`}
                        />
                        <button type="submit" className={styles.commentSendBtn}>
                          Gửi
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              )
            })}
          </div>

          <div className={styles.paginationWrap}>
            <button
              type="button"
              className={styles.loadMoreBtn}
              onClick={() => showCapabilityStatus('friendsFeed')}
            >
              Tải thêm bài viết (PENDING • Cursor Pagination)
            </button>
          </div>
        </>
      )}
    </section>
  )
}
