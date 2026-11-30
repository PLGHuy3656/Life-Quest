import type { SocialIllustrationKey } from '@/assets/social'
import type { PrivacyMode, QuestType } from '@/types/domain'

export type SocialCapabilityStatus = 'LIVE' | 'PENDING' | 'UNAVAILABLE'

export interface SocialCapabilityDescriptor {
  id: string
  label: string
  status: SocialCapabilityStatus
  endpoint: string | null
  note: string
}

/**
 * Factual Social & Friends capability matrix verified against:
 * - Current backend routes and validation in backend/src/modules/social
 */
export const SOCIAL_CAPABILITY_MATRIX: Record<string, SocialCapabilityDescriptor> = {
  pinnedQuests: {
    id: 'pinnedQuests',
    label: 'Bảng ghim nhiệm vụ',
    status: 'LIVE',
    endpoint: 'GET /api/v1/quests & POST/DELETE /api/v1/quests/:id/pin',
    note: 'Đang hoạt động trực tiếp trên nhánh develop.'
  },
  quickCreateQuest: {
    id: 'quickCreateQuest',
    label: 'Tạo nhiệm vụ nhanh',
    status: 'LIVE',
    endpoint: 'POST /api/v1/quests',
    note: 'Ghi dữ liệu thật khi đã đăng nhập.'
  },
  defaultPrivacy: {
    id: 'defaultPrivacy',
    label: 'Cài đặt quyền riêng tư mặc định',
    status: 'LIVE',
    endpoint: 'GET/PATCH /api/v1/users/me/settings',
    note: 'Hỗ trợ PUBLIC / FRIENDS / PRIVATE.'
  },
  friendsFeed: {
    id: 'friendsFeed',
    label: 'Bảng tin bạn bè & phân trang cursor',
    status: 'LIVE',
    endpoint: 'GET /api/v1/feed?page=1&limit=20',
    note: 'Đang tải bài viết công khai, của bạn và của bạn bè đã kết nối.'
  },
  createPost: {
    id: 'createPost',
    label: 'Đăng bài chia sẻ hành trình',
    status: 'LIVE',
    endpoint: 'POST /api/v1/posts',
    note: 'Lưu bài viết chữ và ảnh đã tải lên trong cùng bài viết.'
  },
  reportPost: {
    id: 'reportPost',
    label: 'Báo cáo bài viết',
    status: 'LIVE',
    endpoint: 'POST /api/v1/reports',
    note: 'Báo cáo được lưu ở trạng thái chờ quản trị viên xử lý.'
  },
  reactions: {
    id: 'reactions',
    label: 'Cổ vũ / Thả cảm xúc bài viết',
    status: 'LIVE',
    endpoint: 'POST/DELETE /api/v1/posts/:postId/reactions',
    note: 'FE đang dùng reaction LIKE qua toggle endpoint.'
  },
  comments: {
    id: 'comments',
    label: 'Bình luận bài viết',
    status: 'LIVE',
    endpoint: 'GET/POST /api/v1/posts/:postId/comments',
    note: 'Hỗ trợ đọc và tạo bình luận chữ; chưa có reply/comment reaction.'
  },
  photoUpload: {
    id: 'photoUpload',
    label: 'Tải ảnh bài viết',
    status: 'LIVE',
    endpoint: 'POST /api/v1/media/uploads; GET /api/v1/posts/:postId/media/:mediaId/content',
    note: 'Ảnh được lưu cục bộ theo thư mục social/posts và gắn với bài viết.'
  },
  sharePost: {
    id: 'sharePost',
    label: 'Chia sẻ lại bài viết',
    status: 'UNAVAILABLE',
    endpoint: null,
    note: 'Chưa có API chia sẻ; không gian Social ưu tiên riêng tư trong nhóm bạn bè.'
  }
}

export interface SocialFeedComment {
  id: string
  author: string
  text: string
  timeLabel: string
}

export interface SocialFeedPost {
  id: string
  authorId?: string
  authorName: string
  authorTag: string
  avatarTone: 'teal' | 'coral' | 'navy' | 'gold'
  timeLabel: string
  visibility: PrivacyMode
  questBadge: string
  questType: QuestType
  caption: string
  illustrationKey: SocialIllustrationKey
  illustrationAlt: string
  likeCount: number
  commentCount?: number
  reactedByMe?: boolean
  comments: SocialFeedComment[]
  isPreviewFixture?: boolean
  media?: Array<{ id: string; mediaId: string; src: string; alt: string; isObjectUrl?: boolean }>
}

/** Future Profile & Album compatibility boundary (Phase 6 — not implemented in FE-03.5I) */
export interface ProfileSectionBoundary {
  id: 'personal-posts' | 'personal-albums' | 'friends-albums' | 'quest-evidence' | 'privacy-controls'
  title: string
  description: string
  status: SocialCapabilityStatus
}

export const FUTURE_PROFILE_BOUNDARIES: ProfileSectionBoundary[] = [
  {
    id: 'personal-posts',
    title: 'Bài viết cá nhân',
    description: 'Nhật ký hành trình và các cột mốc bạn đã chia sẻ.',
    status: 'PENDING'
  },
  {
    id: 'personal-albums',
    title: 'Album cá nhân',
    description: 'Lưu giữ bộ sưu tập ảnh theo chủ đề mục tiêu và thói quen.',
    status: 'UNAVAILABLE'
  },
  {
    id: 'friends-albums',
    title: 'Album của bạn bè',
    description: 'Xem album được bạn bè chia sẻ riêng tư trong vòng kết nối.',
    status: 'UNAVAILABLE'
  },
  {
    id: 'quest-evidence',
    title: 'Ảnh minh chứng nhiệm vụ',
    description: 'Thư viện minh chứng hình ảnh gắn liền với từng Quest đã hoàn thành.',
    status: 'UNAVAILABLE'
  },
  {
    id: 'privacy-controls',
    title: 'Kiểm soát quyền riêng tư',
    description: 'Quản lý chế độ PUBLIC / FRIENDS / PRIVATE đồng bộ với UserSettings API.',
    status: 'LIVE'
  }
]
