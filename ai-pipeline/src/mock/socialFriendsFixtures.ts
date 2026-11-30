import type { FriendProfileSnapshot, SocialPhotoItem } from '../domain/types.js'

export const MOCK_CURRENT_USER_PROFILE: FriendProfileSnapshot = {
  userId: 'u-self',
  username: 'khanh_dev',
  displayName: 'Khánh Nguyễn',
  avatarInitials: 'KN',
  timezone: 'Asia/Ho_Chi_Minh',
  preferredActiveHour: 20,
  level: 8,
  currentStreak: 12,
  goalTitles: ['Luyện thi IELTS 7.0', 'Hoàn thành đồ án CNPM', 'Chạy bộ 5km mỗi sáng'],
  questCategories: ['study', 'coding', 'sports'],
  friendIds: ['u-minh-anh', 'u-gia-bao', 'u-hoang-tung'],
  blockedUserIds: ['u-blocked-spam']
}

export const MOCK_FRIEND_CANDIDATES: FriendProfileSnapshot[] = [
  {
    userId: 'u-thao-vy',
    username: 'thaovy_ielts',
    displayName: 'Thảo Vy',
    avatarInitials: 'TV',
    timezone: 'Asia/Ho_Chi_Minh',
    preferredActiveHour: 20,
    level: 9,
    currentStreak: 14,
    goalTitles: ['Chinh phục IELTS 7.5', 'Đọc sách 20 phút mỗi tối'],
    questCategories: ['study', 'reading'],
    friendIds: ['u-minh-anh', 'u-gia-bao', 'u-khanh-ngan']
  },
  {
    userId: 'u-quoc-anh',
    username: 'quocanh_run',
    displayName: 'Quốc Anh',
    avatarInitials: 'QA',
    timezone: 'Asia/Ho_Chi_Minh',
    preferredActiveHour: 6,
    level: 7,
    currentStreak: 10,
    goalTitles: ['Chạy bộ 5km buổi sáng', 'Tập gym đều đặn'],
    questCategories: ['sports', 'health'],
    friendIds: ['u-hoang-tung', 'u-minh-anh']
  },
  {
    userId: 'u-linh-chi',
    username: 'linhchi_code',
    displayName: 'Linh Chi',
    avatarInitials: 'LC',
    timezone: 'Asia/Ho_Chi_Minh',
    preferredActiveHour: 21,
    level: 8,
    currentStreak: 11,
    goalTitles: ['Xây dựng đồ án CNPM TypeScript', 'Luyện thuật toán mỗi tối'],
    questCategories: ['coding', 'study'],
    friendIds: ['u-gia-bao']
  },
  {
    userId: 'u-nam-phong',
    username: 'namphong_art',
    displayName: 'Nam Phong',
    avatarInitials: 'NP',
    timezone: 'America/New_York',
    preferredActiveHour: 11,
    level: 2,
    currentStreak: 1,
    goalTitles: ['Vẽ ký họa phong cảnh'],
    questCategories: ['art'],
    friendIds: []
  },
  {
    userId: 'u-minh-anh',
    username: 'minhanh_study',
    displayName: 'Minh Anh',
    avatarInitials: 'MA',
    timezone: 'Asia/Ho_Chi_Minh',
    preferredActiveHour: 20,
    level: 8,
    currentStreak: 15,
    goalTitles: ['Luyện thi IELTS 7.0'],
    questCategories: ['study'],
    friendIds: ['u-self', 'u-gia-bao']
  },
  {
    userId: 'u-blocked-spam',
    username: 'spam_account',
    displayName: 'Tài khoản bị chặn',
    avatarInitials: 'SP',
    timezone: 'Asia/Ho_Chi_Minh',
    preferredActiveHour: 20,
    level: 8,
    currentStreak: 12,
    goalTitles: ['Luyện thi IELTS 7.0'],
    questCategories: ['study'],
    friendIds: ['u-minh-anh', 'u-gia-bao']
  }
]

export const MOCK_SOCIAL_MEMORIES_PHOTOS: SocialPhotoItem[] = [
  {
    postId: 'post-mem-1',
    mediaId: 'media-mem-1',
    authorId: 'u-self',
    authorName: 'Khánh Nguyễn',
    visibility: 'FRIENDS',
    caption: 'Hoàn thành 2 Pomodoro ôn thi CNPM!',
    questTitle: 'Focus 50 phút đồ án',
    createdAt: '2026-11-28T07:15:00.000Z',
    isFriendWithViewer: true
  },
  {
    postId: 'post-mem-2',
    mediaId: 'media-mem-2',
    authorId: 'u-minh-anh',
    authorName: 'Minh Anh',
    visibility: 'FRIENDS',
    caption: 'Góc học tập buổi sáng cùng ly trà đào',
    questTitle: 'Đọc 20 phút sách',
    createdAt: '2026-11-28T07:40:00.000Z',
    isFriendWithViewer: true
  },
  {
    postId: 'post-mem-3',
    mediaId: 'media-mem-3',
    authorId: 'u-hoang-tung',
    authorName: 'Hoàng Tùng',
    visibility: 'FRIENDS',
    caption: 'Chốt nhẹ 5km công viên sáng nay!',
    questTitle: 'Chạy bộ sáng 6h',
    createdAt: '2026-11-28T06:35:00.000Z',
    isFriendWithViewer: true
  },
  {
    postId: 'post-mem-4',
    mediaId: 'media-mem-4',
    authorId: 'u-gia-bao',
    authorName: 'Gia Bảo',
    visibility: 'FRIENDS',
    caption: 'Xong thiết kế giao diện Memories Cinema',
    questTitle: 'Code 1 giờ/ngày',
    createdAt: '2026-11-28T09:10:00.000Z',
    isFriendWithViewer: true
  },
  {
    postId: 'post-mem-5',
    mediaId: 'media-mem-5',
    authorId: 'u-minh-anh',
    authorName: 'Minh Anh',
    visibility: 'FRIENDS',
    caption: 'Check-in chuỗi 15 ngày không đứt!',
    questTitle: 'Luyện nghe IELTS',
    createdAt: '2026-11-28T13:20:00.000Z',
    isFriendWithViewer: true
  },
  {
    postId: 'post-mem-6',
    mediaId: 'media-mem-6',
    authorId: 'u-self',
    authorName: 'Khánh Nguyễn',
    visibility: 'PRIVATE',
    caption: 'Nhật ký cá nhân riêng tư - không chia sẻ ra bạn bè',
    questTitle: 'Ghi chép riêng tư',
    createdAt: '2026-11-28T14:00:00.000Z',
    isFriendWithViewer: true
  },
  {
    postId: 'post-mem-7',
    mediaId: 'media-mem-7',
    authorId: 'u-stranger-99',
    authorName: 'Người lạ chưa kết bạn',
    visibility: 'FRIENDS',
    caption: 'Ảnh từ người chưa kết bạn',
    questTitle: 'Chạy bộ chiều',
    createdAt: '2026-11-28T15:00:00.000Z',
    isFriendWithViewer: false
  }
]
