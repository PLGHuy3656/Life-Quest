import { create } from 'zustand'
import type { ViewerRelation } from '@/features/profile/profileFixtures'

/**
 * UI-FACING MODEL ONLY (not an existing Backend Prisma/API schema).
 * Represents the 7 core friendship/visibility states across Friends Hub,
 * Profile, Messenger, and Notifications.
 *
 * Group membership (`sharedGroupNames` / `isGroupMember`) is intentionally
 * modeled separately from `FriendRelation` per FE-16C architecture rules.
 */
export type FriendRelation = ViewerRelation

export type FriendAvatarTone = 'coral' | 'teal' | 'navy' | 'gold' | 'plum'

export interface FriendDirectoryPerson {
  id: string
  avatarUrl?: string | null
  slug: string
  displayName: string
  username: string
  initials: string
  avatarTone: FriendAvatarTone
  decorativeTitle: string
  level: number
  relation: Exclude<FriendRelation, 'SELF' | 'NOT_FOUND'>
  /** True when the current user blocked this person; false when blocked by the other user. */
  isBlocker?: boolean
  /** Group membership tracked independently from friendship state. */
  sharedGroupNames: string[]
  mutualFriendsCount: number
  mutualFriendsSample?: string
  sinceLabel?: string
  requestId?: string
  requestMessage?: string
  requestTimeLabel?: string
  suggestionReason?: string
  conversationId?: string
  /** All directory entries in FE-16C are local UI preview fixtures until Backend integration. */
  isPreviewFixture: true
}

export type FriendsActionFeedback = {
  id: number
  kind: 'success' | 'info' | 'error'
  message: string
  actionLabel?: string
  actionRoute?: string
}

export type FriendsNetworkPreviewMode = 'ready' | 'loading' | 'error' | 'offline'

export const INITIAL_FRIENDS_DIRECTORY: readonly FriendDirectoryPerson[] = [
  {
    id: 'user-giahuy',
    slug: 'gia-huy',
    displayName: 'Gia Huy',
    username: 'giahuy.books',
    initials: 'GH',
    avatarTone: 'teal',
    decorativeTitle: 'Pháp sư nhỏ',
    level: 9,
    relation: 'FRIEND',
    sharedGroupNames: ['Nhóm Chạy Bộ Sáng 6h'],
    mutualFriendsCount: 4,
    mutualFriendsSample: 'Gia Bảo, Thu Hà',
    sinceLabel: 'Bạn từ 08/2026',
    isPreviewFixture: true,
  },
  {
    id: 'user-giabao',
    slug: 'gia-bao',
    displayName: 'Gia Bảo',
    username: 'giabao.ui',
    initials: 'GB',
    avatarTone: 'gold',
    decorativeTitle: 'Kiến trúc sư Thói quen',
    level: 8,
    relation: 'FRIEND',
    sharedGroupNames: ['Nhóm Chạy Bộ Sáng 6h'],
    mutualFriendsCount: 3,
    mutualFriendsSample: 'Gia Huy, Hoàng Tùng',
    sinceLabel: 'Bạn từ 07/2026',
    conversationId: 'conv-gia-bao',
    isPreviewFixture: true,
  },
  {
    id: 'user-minhanh-peer',
    slug: 'minh-anh-peer',
    displayName: 'Minh Anh',
    username: 'minhanh.study',
    initials: 'MA',
    avatarTone: 'coral',
    decorativeTitle: 'Người giữ lửa trại',
    level: 7,
    relation: 'FRIEND',
    sharedGroupNames: ['Nhóm Chạy Bộ Sáng 6h'],
    mutualFriendsCount: 5,
    mutualFriendsSample: 'Gia Huy, Gia Bảo',
    sinceLabel: 'Bạn từ 06/2026',
    conversationId: 'conv-minh-anh',
    isPreviewFixture: true,
  },
  {
    id: 'user-thuha',
    slug: 'thu-ha',
    displayName: 'Thu Hà',
    username: 'thuha.run',
    initials: 'TH',
    avatarTone: 'coral',
    decorativeTitle: 'Người giữ lửa trại',
    level: 6,
    relation: 'PENDING_IN',
    sharedGroupNames: ['Nhóm Chạy Bộ Sáng 6h'],
    mutualFriendsCount: 1,
    mutualFriendsSample: 'Gia Huy',
    requestId: 'req-in-thuha',
    requestMessage: 'Mình cũng đang chạy Quest 10km nè, cùng tập nhé!',
    requestTimeLabel: '2 giờ trước',
    isPreviewFixture: true,
  },
  {
    id: 'user-thaovy',
    slug: 'thao-vy',
    displayName: 'Thảo Vy',
    username: 'thaovy.ielts',
    initials: 'TV',
    avatarTone: 'plum',
    decorativeTitle: 'Chiến binh IELTS',
    level: 5,
    relation: 'PENDING_IN',
    sharedGroupNames: ['Biệt Đội Ôn Thi IELTS'],
    mutualFriendsCount: 2,
    mutualFriendsSample: 'Khánh Ngân',
    requestId: 'req-in-thaovy',
    requestMessage: 'Cùng giữ chuỗi luyện Speaking mỗi tối 20h nhé!',
    requestTimeLabel: 'Hôm qua',
    isPreviewFixture: true,
  },
  {
    id: 'user-lanchi',
    slug: 'lan-chi',
    displayName: 'Lan Chi',
    username: 'lanchi.notes',
    initials: 'LC',
    avatarTone: 'plum',
    decorativeTitle: 'Nhà thám hiểm tiên phong',
    level: 4,
    relation: 'PENDING_OUT',
    sharedGroupNames: [],
    mutualFriendsCount: 1,
    mutualFriendsSample: 'Minh Anh',
    requestId: 'req-out-lanchi',
    requestTimeLabel: 'Đã gửi · 3 giờ trước',
    isPreviewFixture: true,
  },
  {
    id: 'user-minhkhoi',
    slug: 'minh-khoi',
    displayName: 'Minh Khôi',
    username: 'minhkhoi.dev',
    initials: 'MK',
    avatarTone: 'navy',
    decorativeTitle: 'Thợ săn Quest',
    level: 7,
    relation: 'NON_FRIEND',
    sharedGroupNames: [],
    mutualFriendsCount: 2,
    mutualFriendsSample: 'Gia Huy, Gia Bảo',
    suggestionReason: '2 bạn chung · Cùng mục tiêu học tập',
    isPreviewFixture: true,
  },
  {
    id: 'user-hoangtung',
    slug: 'hoang-tung',
    displayName: 'Hoàng Tùng',
    username: 'hoangtung.run',
    initials: 'HT',
    avatarTone: 'teal',
    decorativeTitle: 'Đội trưởng Đường chạy',
    level: 10,
    relation: 'NON_FRIEND',
    sharedGroupNames: ['Nhóm Chạy Bộ Sáng 6h'],
    mutualFriendsCount: 3,
    mutualFriendsSample: 'Gia Bảo, Gia Huy',
    suggestionReason: 'Cùng nhóm Chạy Bộ Sáng 6h',
    isPreviewFixture: true,
  },
  {
    id: 'user-khanhngan',
    slug: 'khanh-ngan',
    displayName: 'Khánh Ngân',
    username: 'khanhngan.speak',
    initials: 'KN',
    avatarTone: 'plum',
    decorativeTitle: 'Người dẫn đường IELTS',
    level: 8,
    relation: 'NON_FRIEND',
    sharedGroupNames: ['Biệt Đội Ôn Thi IELTS'],
    mutualFriendsCount: 2,
    mutualFriendsSample: 'Thảo Vy',
    suggestionReason: 'Cùng nhóm Biệt Đội Ôn Thi IELTS',
    isPreviewFixture: true,
  },
  {
    id: 'user-annguyen',
    slug: 'an-nguyen',
    displayName: 'An Nguyễn',
    username: 'an.nguyen',
    initials: 'AN',
    avatarTone: 'navy',
    decorativeTitle: 'Đồng hành Fox V2',
    level: 3,
    relation: 'BLOCKED',
    isBlocker: true,
    sharedGroupNames: [],
    mutualFriendsCount: 0,
    isPreviewFixture: true,
  },
]

const MESSENGER_CONVERSATION_TO_PROFILE_SLUG: Record<string, string> = {
  'conv-minh-anh': 'minh-anh-peer',
  'conv-gia-bao': 'gia-bao',
}

const MESSENGER_MEMBER_TO_PROFILE_SLUG: Record<string, string> = {
  'u-minh-anh': 'minh-anh-peer',
  'u-gia-bao': 'gia-bao',
  'u-hoang-tung': 'hoang-tung',
  'u-khanh-ngan': 'khanh-ngan',
  'u-thao-vy': 'thao-vy',
}

export function resolveProfileRouteForConversation(
  conversationId: string,
  peerMemberId?: string
): string {
  const fromConv = MESSENGER_CONVERSATION_TO_PROFILE_SLUG[conversationId]
  if (fromConv) return `/profile/${fromConv}`
  if (peerMemberId && MESSENGER_MEMBER_TO_PROFILE_SLUG[peerMemberId]) {
    return `/profile/${MESSENGER_MEMBER_TO_PROFILE_SLUG[peerMemberId]}`
  }
  return '/profile'
}

export function isGroupMemberPerson(person: Pick<FriendDirectoryPerson, 'sharedGroupNames'>): boolean {
  return person.sharedGroupNames.length > 0
}

function cloneInitialDirectory(): FriendDirectoryPerson[] {
  return INITIAL_FRIENDS_DIRECTORY.map((p) => ({
    ...p,
    sharedGroupNames: [...p.sharedGroupNames],
  }))
}

export interface FriendsStoreState {
  people: FriendDirectoryPerson[]
  dismissedSuggestionIds: string[]
  inFlightIds: Record<string, boolean>
  networkPreviewMode: FriendsNetworkPreviewMode
  feedback: FriendsActionFeedback | null
  feedbackSeq: number

  sendRequest: (userId: string) => void
  acceptRequest: (userId: string) => void
  declineRequest: (userId: string) => void
  cancelRequest: (userId: string) => void
  unfriend: (userId: string) => void
  blockUser: (userId: string) => void
  unblockUser: (userId: string) => void
  dismissSuggestion: (userId: string) => void
  restoreSuggestions: () => void
  setNetworkPreviewMode: (mode: FriendsNetworkPreviewMode) => void
  clearFeedback: () => void
  resetDemoState: () => void
}

export const useFriendsStore = create<FriendsStoreState>((set, get) => ({
  people: cloneInitialDirectory(),
  dismissedSuggestionIds: [],
  inFlightIds: {},
  networkPreviewMode: 'ready',
  feedback: null,
  feedbackSeq: 0,

  sendRequest: (userId) => {
    const state = get()
    if (state.inFlightIds[userId]) return
    const target = state.people.find((p) => p.id === userId)
    if (!target) return
    // Duplicate-request & privacy guard
    if (target.relation !== 'NON_FRIEND') return

    const nextSeq = state.feedbackSeq + 1
    set({
      people: state.people.map((p) =>
        p.id === userId
          ? {
              ...p,
              relation: 'PENDING_OUT',
              requestId: `req-out-${p.slug}`,
              requestTimeLabel: 'Vừa gửi · Xem trước cục bộ',
            }
          : p
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'success',
        message: `Đã gửi lời mời kết bạn tới ${target.displayName} (Xem trước cục bộ).`,
      },
    })
  },

  acceptRequest: (userId) => {
    const state = get()
    if (state.inFlightIds[userId]) return
    const target = state.people.find((p) => p.id === userId)
    if (!target || target.relation !== 'PENDING_IN') return

    const nextSeq = state.feedbackSeq + 1
    set({
      people: state.people.map((p) =>
        p.id === userId
          ? {
              ...p,
              relation: 'FRIEND',
              sinceLabel: 'Vừa trở thành bạn bè',
              requestId: undefined,
              requestMessage: undefined,
              requestTimeLabel: undefined,
            }
          : p
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'success',
        message: `Bạn và ${target.displayName} đã trở thành bạn bè (Xem trước cục bộ).`,
        actionLabel: 'Xem hồ sơ',
        actionRoute: `/profile/${target.slug}`,
      },
    })
  },

  declineRequest: (userId) => {
    const state = get()
    if (state.inFlightIds[userId]) return
    const target = state.people.find((p) => p.id === userId)
    if (!target || target.relation !== 'PENDING_IN') return

    const nextSeq = state.feedbackSeq + 1
    set({
      people: state.people.map((p) =>
        p.id === userId
          ? {
              ...p,
              relation: 'NON_FRIEND',
              requestId: undefined,
              requestMessage: undefined,
              requestTimeLabel: undefined,
            }
          : p
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'info',
        message: `Đã từ chối lời mời kết bạn từ ${target.displayName} (Xem trước cục bộ).`,
      },
    })
  },

  cancelRequest: (userId) => {
    const state = get()
    if (state.inFlightIds[userId]) return
    const target = state.people.find((p) => p.id === userId)
    if (!target || target.relation !== 'PENDING_OUT') return

    const nextSeq = state.feedbackSeq + 1
    set({
      people: state.people.map((p) =>
        p.id === userId
          ? {
              ...p,
              relation: 'NON_FRIEND',
              requestId: undefined,
              requestTimeLabel: undefined,
            }
          : p
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'info',
        message: `Đã hủy lời mời gửi tới ${target.displayName} (Xem trước cục bộ).`,
      },
    })
  },

  unfriend: (userId) => {
    const state = get()
    if (state.inFlightIds[userId]) return
    const target = state.people.find((p) => p.id === userId)
    if (!target || target.relation !== 'FRIEND') return

    const nextSeq = state.feedbackSeq + 1
    set({
      people: state.people.map((p) =>
        p.id === userId
          ? {
              ...p,
              relation: 'NON_FRIEND',
              sinceLabel: undefined,
            }
          : p
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'info',
        message: `Đã hủy kết bạn với ${target.displayName}. Nội dung chỉ dành cho bạn bè đã được khóa lại.`,
      },
    })
  },

  blockUser: (userId) => {
    const state = get()
    if (state.inFlightIds[userId]) return
    const target = state.people.find((p) => p.id === userId)
    if (!target || target.relation === 'BLOCKED') return

    const nextSeq = state.feedbackSeq + 1
    set({
      people: state.people.map((p) =>
        p.id === userId
          ? {
              ...p,
              relation: 'BLOCKED',
              isBlocker: true,
              sinceLabel: undefined,
              requestId: undefined,
              requestMessage: undefined,
              requestTimeLabel: undefined,
            }
          : p
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'info',
        message: `Đã chặn ${target.displayName}. Quan hệ bạn bè và lời mời đã được gỡ (Xem trước cục bộ).`,
      },
    })
  },

  unblockUser: (userId) => {
    const state = get()
    if (state.inFlightIds[userId]) return
    const target = state.people.find((p) => p.id === userId)
    if (!target || target.relation !== 'BLOCKED') return

    const nextSeq = state.feedbackSeq + 1
    set({
      people: state.people.map((p) =>
        p.id === userId
          ? {
              ...p,
              relation: 'NON_FRIEND',
              isBlocker: false,
            }
          : p
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'success',
        message: `Đã bỏ chặn ${target.displayName}. Bạn có thể gửi lại lời mời kết bạn nếu muốn.`,
      },
    })
  },

  dismissSuggestion: (userId) => {
    const state = get()
    if (state.dismissedSuggestionIds.includes(userId)) return
    set({
      dismissedSuggestionIds: [...state.dismissedSuggestionIds, userId],
    })
  },

  restoreSuggestions: () => {
    set({ dismissedSuggestionIds: [] })
  },

  setNetworkPreviewMode: (mode) => {
    set({ networkPreviewMode: mode })
  },

  clearFeedback: () => set({ feedback: null }),

  resetDemoState: () =>
    set({
      people: cloneInitialDirectory(),
      dismissedSuggestionIds: [],
      inFlightIds: {},
      networkPreviewMode: 'ready',
      feedback: null,
    }),
}))
