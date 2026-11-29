import { create } from 'zustand'
import {
  BACKEND_REWARD_PLACEHOLDER,
  CONDITION_TYPE_META,
  DEMO_BUSINESS_TIMEZONE,
  formatDemoBusinessDayKey,
  PROVISIONAL_GROUP_STREAK_RULES_SUMMARY,
  type ChallengeActionResult,
  type ChallengeActivitySource,
  type ChallengeItem,
  type ChallengeNetworkMode,
  type ChallengeOutcome,
  type ChallengeStatus,
  type CreateChallengeDraft,
} from '@/features/challenges/challengeTypes'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useNotificationsStore } from '@/stores/notificationsStore'

export interface ChallengeActionFeedback {
  id: number
  kind: 'success' | 'info' | 'error'
  message: string
}

export const DEMO_TODAY_KEY = '2026-11-28'

const TERMINAL_STATUSES: ReadonlySet<ChallengeStatus> = new Set([
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
  'FAILED',
])

const INITIAL_DEMO_CHALLENGES: readonly ChallengeItem[] = [
  {
    id: 'ch-duo-reading',
    mode: 'COOP_DUO',
    activitySource: 'HABIT',
    title: 'Đọc sách 20 phút mỗi tối',
    description:
      'Cùng Gia Huy duy trì thói quen đọc sách 20 phút mỗi tối trong 7 ngày liên tiếp để nuôi ngọn lửa Duo.',
    status: 'PENDING_INVITE',
    outcome: null,
    conditionType: 'STREAK_DAYS',
    targetValue: 7,
    unitLabel: 'ngày',
    startAt: '2026-11-28',
    endAt: '2026-12-05',
    durationDays: 7,
    daysRemainingLabel: 'Bắt đầu ngay khi chấp nhận',
    inviterId: 'user-giahuy',
    inviterName: 'Gia Huy',
    isViewerOrganizer: false,
    viewerMembership: 'INVITED',
    participants: [
      {
        userId: 'user-giahuy',
        slug: 'gia-huy',
        displayName: 'Gia Huy',
        initials: 'GH',
        avatarTone: 'teal',
        role: 'ORGANIZER',
        inviteStatus: 'ACCEPTED',
        currentValue: 0,
        targetValue: 7,
        qualifiedToday: false,
        qualifiedDayKeys: [],
      },
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'MEMBER',
        inviteStatus: 'PENDING',
        currentValue: 0,
        targetValue: 7,
        qualifiedToday: false,
        qualifiedDayKeys: [],
      },
    ],
    streak: {
      days: 0,
      bestDays: 0,
      state: 'NOT_STARTED',
      timezone: DEMO_BUSINESS_TIMEZONE,
      evaluatedDayKeys: [],
      isProvisional: false,
      provisionalRulesNote: 'Duo Streak theo hợp đồng /api/v1/duos (xem trước cục bộ).',
      freezeSupported: false,
      recoverySupported: false,
    },
    activities: [
      {
        id: 'act-read-1',
        actorName: 'Gia Huy',
        message: 'đã gửi lời mời Duo Đồng hành “Đọc sách 20 phút mỗi tối”.',
        timeLabel: '5 giờ trước',
        kind: 'JOINED',
      },
    ],
    rewardNote: BACKEND_REWARD_PLACEHOLDER,
    source: 'DEMO',
  },
  {
    id: 'ch-duo-pomodoro',
    mode: 'COOP_DUO',
    activitySource: 'QUEST',
    title: 'Giữ nhịp 2 phiên tập trung mỗi ngày',
    description:
      'Duo đồng hành cùng Minh Anh giữ chuỗi tập trung hằng ngày. Mỗi người chỉ cần hoàn thành 1 hoạt động hợp lệ/ngày.',
    status: 'ACTIVE',
    outcome: null,
    conditionType: 'STREAK_DAYS',
    targetValue: 14,
    unitLabel: 'ngày',
    startAt: '2026-11-17',
    endAt: '2026-12-01',
    durationDays: 14,
    daysRemainingLabel: 'Còn 3 ngày',
    conversationId: 'conv-minh-anh',
    inviterId: 'user-minhanh-peer',
    inviterName: 'Minh Anh',
    isViewerOrganizer: false,
    viewerMembership: 'ACTIVE',
    participants: [
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 12,
        targetValue: 14,
        qualifiedToday: false,
        qualifiedDayKeys: ['2026-11-27'],
        lastQualifiedLabel: 'Hôm qua · 21:15',
      },
      {
        userId: 'user-minhanh-peer',
        slug: 'minh-anh-peer',
        displayName: 'Minh Anh',
        initials: 'MA',
        avatarTone: 'coral',
        role: 'ORGANIZER',
        inviteStatus: 'ACCEPTED',
        currentValue: 12,
        targetValue: 14,
        qualifiedToday: true,
        qualifiedDayKeys: ['2026-11-27', DEMO_TODAY_KEY],
        lastQualifiedLabel: 'Hôm nay · 20:11',
        explicitlySharedCaption: 'Đã xong 2 Pomodoro tối nay!',
      },
    ],
    streak: {
      days: 12,
      bestDays: 12,
      state: 'ACTIVE',
      timezone: DEMO_BUSINESS_TIMEZONE,
      evaluatedDayKeys: ['2026-11-27'],
      isProvisional: false,
      provisionalRulesNote: 'Duo Streak theo hợp đồng /api/v1/duos (xem trước cục bộ).',
      freezeSupported: false,
      recoverySupported: false,
    },
    activities: [
      {
        id: 'act-pomo-2',
        actorName: 'Minh Anh',
        message: 'đã hoàn thành mục tiêu hôm nay (12/14 ngày).',
        timeLabel: '2 phút trước',
        kind: 'QUALIFIED',
      },
      {
        id: 'act-pomo-1',
        actorName: 'Cặp đôi Duo',
        message: 'đã đạt mốc chuỗi 12 ngày liên tiếp!',
        timeLabel: 'Hôm qua',
        kind: 'STREAK',
      },
    ],
    rewardNote: BACKEND_REWARD_PLACEHOLDER,
    source: 'DEMO',
  },
  {
    id: 'ch-duo-1v1-code',
    mode: 'COMPETITIVE_DUO',
    activitySource: 'QUEST',
    title: 'Đua 1v1: 180 phút tập trung tuần này',
    description:
      'Thi đua lành mạnh 1v1 cùng Gia Bảo tích lũy phút tập trung trong 7 ngày — không cược Xu, chỉ so tổng phút hợp lệ.',
    status: 'ACTIVE',
    outcome: null,
    conditionType: 'FOCUS_MINUTES',
    targetValue: 180,
    unitLabel: 'phút',
    startAt: '2026-11-24',
    endAt: '2026-12-01',
    durationDays: 7,
    daysRemainingLabel: 'Còn 3 ngày',
    conversationId: 'conv-gia-bao',
    inviterId: 'user-self',
    inviterName: 'Bạn',
    isViewerOrganizer: true,
    viewerMembership: 'ACTIVE',
    participants: [
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'ORGANIZER',
        inviteStatus: 'ACCEPTED',
        currentValue: 145,
        targetValue: 180,
        qualifiedToday: true,
        qualifiedDayKeys: [DEMO_TODAY_KEY],
        lastQualifiedLabel: 'Hôm nay · 19:20',
      },
      {
        userId: 'user-giabao',
        slug: 'gia-bao',
        displayName: 'Gia Bảo',
        initials: 'GB',
        avatarTone: 'gold',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 130,
        targetValue: 180,
        qualifiedToday: true,
        qualifiedDayKeys: [DEMO_TODAY_KEY],
        lastQualifiedLabel: 'Hôm nay · 18:05',
      },
    ],
    streak: {
      days: 4,
      bestDays: 4,
      state: 'MAINTAINED_TODAY',
      timezone: DEMO_BUSINESS_TIMEZONE,
      evaluatedDayKeys: [DEMO_TODAY_KEY],
      isProvisional: true,
      provisionalRulesNote: PROVISIONAL_GROUP_STREAK_RULES_SUMMARY,
      freezeSupported: false,
      recoverySupported: false,
    },
    activities: [
      {
        id: 'act-code-2',
        actorName: 'Bạn',
        message: 'đang dẫn trước nhẹ với 145/180 phút tập trung.',
        timeLabel: '1 giờ trước',
        kind: 'MILESTONE',
      },
      {
        id: 'act-code-1',
        actorName: 'Gia Bảo',
        message: 'vừa hoàn thành phiên tập trung hôm nay (130/180 phút).',
        timeLabel: '2 giờ trước',
        kind: 'QUALIFIED',
      },
    ],
    rewardNote: BACKEND_REWARD_PLACEHOLDER,
    source: 'DEMO',
  },
  {
    id: 'ch-group-run-15km',
    mode: 'GROUP',
    activitySource: 'TASK',
    title: 'Nhóm tích lũy 20 buổi vận động sáng',
    description:
      'Thử thách của Nhóm Chạy Bộ Sáng 6h: cả nhóm cùng duy trì vận động và giữ chuỗi nhóm (tạm tính).',
    status: 'ACTIVE',
    outcome: null,
    conditionType: 'TASK_COUNT',
    targetValue: 20,
    unitLabel: 'buổi',
    startAt: '2026-11-22',
    endAt: '2026-12-06',
    durationDays: 14,
    daysRemainingLabel: 'Còn 8 ngày',
    conversationId: 'conv-group-run',
    groupName: 'Nhóm Chạy Bộ Sáng 6h',
    inviterId: 'user-hoangtung',
    inviterName: 'Hoàng Tùng',
    isViewerOrganizer: false,
    viewerMembership: 'ACTIVE',
    participants: [
      {
        userId: 'user-hoangtung',
        slug: 'hoang-tung',
        displayName: 'Hoàng Tùng',
        initials: 'HT',
        avatarTone: 'teal',
        role: 'ORGANIZER',
        inviteStatus: 'ACCEPTED',
        currentValue: 6,
        targetValue: 20,
        qualifiedToday: true,
        qualifiedDayKeys: [DEMO_TODAY_KEY],
        lastQualifiedLabel: 'Hôm nay · 06:35',
      },
      {
        userId: 'user-giabao',
        slug: 'gia-bao',
        displayName: 'Gia Bảo',
        initials: 'GB',
        avatarTone: 'gold',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 5,
        targetValue: 20,
        qualifiedToday: true,
        qualifiedDayKeys: [DEMO_TODAY_KEY],
        lastQualifiedLabel: 'Hôm nay · 06:50',
      },
      {
        userId: 'user-minhanh-peer',
        slug: 'minh-anh-peer',
        displayName: 'Minh Anh',
        initials: 'MA',
        avatarTone: 'coral',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 4,
        targetValue: 20,
        qualifiedToday: true,
        qualifiedDayKeys: [DEMO_TODAY_KEY],
        lastQualifiedLabel: 'Hôm nay · 07:10',
      },
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 3,
        targetValue: 20,
        qualifiedToday: false,
        qualifiedDayKeys: ['2026-11-27'],
        lastQualifiedLabel: 'Hôm qua · 06:45',
      },
    ],
    streak: {
      days: 5,
      bestDays: 7,
      state: 'AT_RISK',
      timezone: DEMO_BUSINESS_TIMEZONE,
      evaluatedDayKeys: ['2026-11-27'],
      isProvisional: true,
      provisionalRulesNote: PROVISIONAL_GROUP_STREAK_RULES_SUMMARY,
      freezeSupported: false,
      recoverySupported: false,
    },
    activities: [
      {
        id: 'act-run-2',
        actorName: 'Hoàng Tùng',
        message: 'đã hoàn thành buổi vận động hôm nay · Cả nhóm đạt 18/20 buổi.',
        timeLabel: '18 phút trước',
        kind: 'QUALIFIED',
      },
      {
        id: 'act-run-1',
        actorName: 'Chuỗi nhóm (Tạm tính)',
        message: 'Còn 1 thành viên chưa điểm danh hôm nay để giữ chuỗi 5 ngày!',
        timeLabel: '1 giờ trước',
        kind: 'STREAK',
      },
    ],
    rewardNote: BACKEND_REWARD_PLACEHOLDER,
    source: 'DEMO',
  },
  {
    id: 'ch-group-run-hydrate',
    mode: 'GROUP',
    activitySource: 'HABIT',
    title: 'Uống đủ nước 7 ngày cùng Nhóm Chạy Bộ',
    description:
      'Thử thách song song thứ hai trong cùng Nhóm Chạy Bộ Sáng 6h — minh họa một nhóm chat có thể có nhiều thử thách cùng lúc.',
    status: 'UPCOMING',
    outcome: null,
    conditionType: 'STREAK_DAYS',
    targetValue: 7,
    unitLabel: 'ngày',
    startAt: '2026-12-01',
    endAt: '2026-12-08',
    durationDays: 7,
    daysRemainingLabel: 'Bắt đầu sau 3 ngày',
    conversationId: 'conv-group-run',
    groupName: 'Nhóm Chạy Bộ Sáng 6h',
    inviterId: 'user-self',
    inviterName: 'Bạn',
    isViewerOrganizer: true,
    viewerMembership: 'ACTIVE',
    participants: [
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'ORGANIZER',
        inviteStatus: 'ACCEPTED',
        currentValue: 0,
        targetValue: 7,
        qualifiedToday: false,
        qualifiedDayKeys: [],
      },
      {
        userId: 'user-hoangtung',
        slug: 'hoang-tung',
        displayName: 'Hoàng Tùng',
        initials: 'HT',
        avatarTone: 'teal',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 0,
        targetValue: 7,
        qualifiedToday: false,
        qualifiedDayKeys: [],
      },
      {
        userId: 'user-giabao',
        slug: 'gia-bao',
        displayName: 'Gia Bảo',
        initials: 'GB',
        avatarTone: 'gold',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 0,
        targetValue: 7,
        qualifiedToday: false,
        qualifiedDayKeys: [],
      },
    ],
    streak: {
      days: 0,
      bestDays: 0,
      state: 'NOT_STARTED',
      timezone: DEMO_BUSINESS_TIMEZONE,
      evaluatedDayKeys: [],
      isProvisional: true,
      provisionalRulesNote: PROVISIONAL_GROUP_STREAK_RULES_SUMMARY,
      freezeSupported: false,
      recoverySupported: false,
    },
    activities: [
      {
        id: 'act-hyd-1',
        actorName: 'Bạn',
        message: 'đã tạo thử thách mới cho Nhóm Chạy Bộ Sáng 6h.',
        timeLabel: 'Hôm qua',
        kind: 'JOINED',
      },
    ],
    rewardNote: BACKEND_REWARD_PLACEHOLDER,
    source: 'DEMO',
  },
  {
    id: 'ch-group-ielts-vocab',
    mode: 'GROUP',
    activitySource: 'TASK',
    title: '30 phiên luyện Speaking & Từ vựng IELTS',
    description:
      'Khánh Ngân mời bạn tham gia thử thách nhóm của Biệt Đội Ôn Thi IELTS (thành viên nhóm độc lập với danh sách bạn bè).',
    status: 'PENDING_INVITE',
    outcome: null,
    conditionType: 'TASK_COUNT',
    targetValue: 30,
    unitLabel: 'phiên',
    startAt: '2026-11-28',
    endAt: '2026-12-13',
    durationDays: 14,
    daysRemainingLabel: 'Đang chờ xác nhận',
    conversationId: 'conv-group-ielts',
    groupName: 'Biệt Đội Ôn Thi IELTS',
    inviterId: 'user-khanhngan',
    inviterName: 'Khánh Ngân',
    isViewerOrganizer: false,
    viewerMembership: 'INVITED',
    participants: [
      {
        userId: 'user-khanhngan',
        slug: 'khanh-ngan',
        displayName: 'Khánh Ngân',
        initials: 'KN',
        avatarTone: 'plum',
        role: 'ORGANIZER',
        inviteStatus: 'ACCEPTED',
        currentValue: 4,
        targetValue: 30,
        qualifiedToday: true,
        qualifiedDayKeys: [DEMO_TODAY_KEY],
      },
      {
        userId: 'user-thaovy',
        slug: 'thao-vy',
        displayName: 'Thảo Vy',
        initials: 'TV',
        avatarTone: 'coral',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 3,
        targetValue: 30,
        qualifiedToday: false,
        qualifiedDayKeys: [],
      },
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'MEMBER',
        inviteStatus: 'PENDING',
        currentValue: 0,
        targetValue: 30,
        qualifiedToday: false,
        qualifiedDayKeys: [],
      },
    ],
    streak: {
      days: 2,
      bestDays: 2,
      state: 'ACTIVE',
      timezone: DEMO_BUSINESS_TIMEZONE,
      evaluatedDayKeys: ['2026-11-27'],
      isProvisional: true,
      provisionalRulesNote: PROVISIONAL_GROUP_STREAK_RULES_SUMMARY,
      freezeSupported: false,
      recoverySupported: false,
    },
    activities: [
      {
        id: 'act-ielts-1',
        actorName: 'Khánh Ngân',
        message: 'đã mời bạn tham gia thử thách nhóm Biệt Đội Ôn Thi IELTS.',
        timeLabel: 'Hôm qua',
        kind: 'JOINED',
      },
    ],
    rewardNote: BACKEND_REWARD_PLACEHOLDER,
    source: 'DEMO',
  },
  {
    id: 'ch-hist-win-sprint',
    mode: 'COMPETITIVE_DUO',
    activitySource: 'TASK',
    title: 'Sprint 7 ngày hoàn thành 10 nhiệm vụ',
    description: 'Cuộc đua 1v1 cùng Gia Bảo trong tuần trước.',
    status: 'COMPLETED',
    outcome: 'WIN',
    conditionType: 'TASK_COUNT',
    targetValue: 10,
    unitLabel: 'nhiệm vụ',
    startAt: '2026-11-14',
    endAt: '2026-11-21',
    durationDays: 7,
    daysRemainingLabel: 'Đã kết thúc · 21/11',
    conversationId: 'conv-gia-bao',
    inviterId: 'user-giabao',
    inviterName: 'Gia Bảo',
    isViewerOrganizer: false,
    viewerMembership: 'ACTIVE',
    participants: [
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 12,
        targetValue: 10,
        qualifiedToday: true,
        qualifiedDayKeys: ['2026-11-21'],
      },
      {
        userId: 'user-giabao',
        slug: 'gia-bao',
        displayName: 'Gia Bảo',
        initials: 'GB',
        avatarTone: 'gold',
        role: 'ORGANIZER',
        inviteStatus: 'ACCEPTED',
        currentValue: 10,
        targetValue: 10,
        qualifiedToday: true,
        qualifiedDayKeys: ['2026-11-21'],
      },
    ],
    streak: {
      days: 7,
      bestDays: 7,
      state: 'MILESTONE_REACHED',
      timezone: DEMO_BUSINESS_TIMEZONE,
      evaluatedDayKeys: ['2026-11-21'],
      isProvisional: false,
      provisionalRulesNote: 'Hoàn tất chuỗi 7 ngày.',
      freezeSupported: false,
      recoverySupported: false,
    },
    activities: [
      {
        id: 'act-win-1',
        actorName: 'Tổng kết',
        message: 'Bạn về nhất với 12 nhiệm vụ — cả hai đều vượt mục tiêu đề ra!',
        timeLabel: '7 ngày trước',
        kind: 'RESULT',
      },
    ],
    rewardNote: BACKEND_REWARD_PLACEHOLDER,
    source: 'DEMO',
  },
  {
    id: 'ch-hist-group-focus',
    mode: 'GROUP',
    activitySource: 'HABIT',
    title: 'Tuần lễ Tập trung Sáng sớm',
    description: 'Nhóm Chạy Bộ Sáng 6h hoàn thành trọn vẹn 7 ngày tập trung đầu ngày.',
    status: 'COMPLETED',
    outcome: 'TEAM_COMPLETED',
    conditionType: 'STREAK_DAYS',
    targetValue: 7,
    unitLabel: 'ngày',
    startAt: '2026-11-08',
    endAt: '2026-11-15',
    durationDays: 7,
    daysRemainingLabel: 'Đã kết thúc · 15/11',
    conversationId: 'conv-group-run',
    groupName: 'Nhóm Chạy Bộ Sáng 6h',
    inviterId: 'user-hoangtung',
    inviterName: 'Hoàng Tùng',
    isViewerOrganizer: false,
    viewerMembership: 'ACTIVE',
    participants: [
      {
        userId: 'user-hoangtung',
        slug: 'hoang-tung',
        displayName: 'Hoàng Tùng',
        initials: 'HT',
        avatarTone: 'teal',
        role: 'ORGANIZER',
        inviteStatus: 'ACCEPTED',
        currentValue: 7,
        targetValue: 7,
        qualifiedToday: true,
        qualifiedDayKeys: ['2026-11-15'],
      },
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 7,
        targetValue: 7,
        qualifiedToday: true,
        qualifiedDayKeys: ['2026-11-15'],
      },
      {
        userId: 'user-minhanh-peer',
        slug: 'minh-anh-peer',
        displayName: 'Minh Anh',
        initials: 'MA',
        avatarTone: 'coral',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 7,
        targetValue: 7,
        qualifiedToday: true,
        qualifiedDayKeys: ['2026-11-15'],
      },
    ],
    streak: {
      days: 7,
      bestDays: 7,
      state: 'MILESTONE_REACHED',
      timezone: DEMO_BUSINESS_TIMEZONE,
      evaluatedDayKeys: ['2026-11-15'],
      isProvisional: true,
      provisionalRulesNote: PROVISIONAL_GROUP_STREAK_RULES_SUMMARY,
      freezeSupported: false,
      recoverySupported: false,
    },
    activities: [
      {
        id: 'act-grp-win-1',
        actorName: 'Nhóm Chạy Bộ Sáng 6h',
        message: 'Cả nhóm hoàn thành xuất sắc mục tiêu 7 ngày liên tiếp!',
        timeLabel: '2 tuần trước',
        kind: 'RESULT',
      },
    ],
    rewardNote: BACKEND_REWARD_PLACEHOLDER,
    source: 'DEMO',
  },
  {
    id: 'ch-hist-cancelled',
    mode: 'GROUP',
    activitySource: 'HABIT',
    title: 'Thử thách Dậy sớm 5h (Đã hủy)',
    description: 'Người tạo đã hủy thử thách trước khi bắt đầu để đổi khung giờ phù hợp hơn.',
    status: 'CANCELLED',
    outcome: 'CANCELLED',
    conditionType: 'STREAK_DAYS',
    targetValue: 5,
    unitLabel: 'ngày',
    startAt: '2026-11-01',
    endAt: '2026-11-06',
    durationDays: 5,
    daysRemainingLabel: 'Đã hủy',
    inviterId: 'user-self',
    inviterName: 'Bạn',
    isViewerOrganizer: true,
    viewerMembership: 'ACTIVE',
    participants: [
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'ORGANIZER',
        inviteStatus: 'ACCEPTED',
        currentValue: 0,
        targetValue: 5,
        qualifiedToday: false,
        qualifiedDayKeys: [],
      },
      {
        userId: 'user-giahuy',
        slug: 'gia-huy',
        displayName: 'Gia Huy',
        initials: 'GH',
        avatarTone: 'teal',
        role: 'MEMBER',
        inviteStatus: 'ACCEPTED',
        currentValue: 0,
        targetValue: 5,
        qualifiedToday: false,
        qualifiedDayKeys: [],
      },
    ],
    streak: {
      days: 0,
      bestDays: 0,
      state: 'BROKEN',
      timezone: DEMO_BUSINESS_TIMEZONE,
      evaluatedDayKeys: [],
      isProvisional: true,
      provisionalRulesNote: PROVISIONAL_GROUP_STREAK_RULES_SUMMARY,
      freezeSupported: false,
      recoverySupported: false,
    },
    activities: [
      {
        id: 'act-can-1',
        actorName: 'Bạn',
        message: 'đã hủy thử thách này.',
        timeLabel: '3 tuần trước',
        kind: 'RESULT',
      },
    ],
    rewardNote: BACKEND_REWARD_PLACEHOLDER,
    source: 'DEMO',
  },
]

function cloneInitialChallenges(): ChallengeItem[] {
  return INITIAL_DEMO_CHALLENGES.map((c) => ({
    ...c,
    participants: c.participants.map((p) => ({
      ...p,
      qualifiedDayKeys: [...p.qualifiedDayKeys],
    })),
    streak: {
      ...c.streak,
      evaluatedDayKeys: [...c.streak.evaluatedDayKeys],
    },
    activities: c.activities.map((a) => ({ ...a })),
  }))
}

function inferDefaultSource(conditionType: CreateChallengeDraft['conditionType']): ChallengeActivitySource {
  if (conditionType === 'TASK_COUNT') return 'TASK'
  if (conditionType === 'FOCUS_MINUTES') return 'QUEST'
  return 'HABIT'
}

export interface ChallengesStoreState {
  challenges: ChallengeItem[]
  networkMode: ChallengeNetworkMode
  feedback: ChallengeActionFeedback | null
  feedbackSeq: number

  acceptInvite: (challengeId: string) => ChallengeActionResult
  declineInvite: (challengeId: string) => ChallengeActionResult
  createChallenge: (
    draft: CreateChallengeDraft,
    todayKey?: string
  ) => ChallengeActionResult<ChallengeItem>
  inviteParticipant: (challengeId: string, targetUserId: string) => ChallengeActionResult
  startChallengeDemo: (challengeId: string, currentDayKey?: string) => ChallengeActionResult
  recordDemoCheckIn: (
    challengeId: string,
    options?: { userId?: string; dayKey?: string }
  ) => ChallengeActionResult
  leaveChallenge: (challengeId: string) => ChallengeActionResult
  cancelChallenge: (challengeId: string) => ChallengeActionResult
  completeChallengeDemo: (
    challengeId: string,
    outcome: Exclude<ChallengeOutcome, null>
  ) => ChallengeActionResult
  setNetworkMode: (mode: ChallengeNetworkMode) => void
  clearFeedback: () => void
  resetDemoState: () => void
}

export const useChallengesStore = create<ChallengesStoreState>((set, get) => ({
  challenges: cloneInitialChallenges(),
  networkMode: 'ready',
  feedback: null,
  feedbackSeq: 0,

  acceptInvite: (challengeId) => {
    const state = get()
    const target = state.challenges.find((c) => c.id === challengeId)
    if (!target) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy thử thách.' }
    }
    if (TERMINAL_STATUSES.has(target.status)) {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Không thể chấp nhận lời mời khi thử thách đã kết thúc, hết hạn hoặc đã hủy.',
      }
    }
    if (target.viewerMembership === 'ACTIVE') {
      return {
        ok: false,
        code: 'ALREADY_ACCEPTED',
        message: 'Bạn đã chấp nhận lời mời thử thách này trước đó.',
      }
    }
    if (target.viewerMembership !== 'INVITED') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Lời mời không còn ở trạng thái chờ phản hồi.',
      }
    }

    const nextStatus: ChallengeStatus = target.startAt > DEMO_TODAY_KEY ? 'UPCOMING' : 'ACTIVE'
    const nextSeq = state.feedbackSeq + 1
    set({
      challenges: state.challenges.map((c) =>
        c.id !== challengeId
          ? c
          : {
              ...c,
              status: nextStatus,
              viewerMembership: 'ACTIVE',
              daysRemainingLabel:
                nextStatus === 'UPCOMING' ? `Bắt đầu ${c.startAt}` : `Còn ${c.durationDays} ngày`,
              participants: c.participants.map((p) =>
                p.userId === 'user-self' ? { ...p, inviteStatus: 'ACCEPTED' } : p
              ),
              streak: {
                ...c.streak,
                state: c.streak.days > 0 ? 'ACTIVE' : 'NOT_STARTED',
              },
              activities: [
                {
                  id: `act-acc-${challengeId}`,
                  actorName: 'Bạn',
                  message: `đã chấp nhận lời mời tham gia “${c.title}”.`,
                  timeLabel: 'Vừa xong',
                  kind: 'JOINED',
                },
                ...c.activities,
              ],
            }
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'success',
        message: `Đã chấp nhận thử thách “${target.title}” (Xem trước cục bộ).`,
      },
    })

    // Stable notification ID prevents duplicate notifications on repeated actions
    useNotificationsStore.getState().pushNotification({
      id: `notif-ch-accepted-${challengeId}`,
      category: 'CHALLENGES',
      eventType: target.mode === 'COOP_DUO' ? 'duo.accepted' : 'challenge.invite',
      isBackendSupportedEvent: true,
      source: 'DEMO',
      title: `Bạn đã tham gia “${target.title}”`,
      body:
        nextStatus === 'UPCOMING'
          ? `Thử thách sẽ bắt đầu vào ${target.startAt} (xem trước cục bộ).`
          : 'Thử thách đã chuyển sang trạng thái Đang diễn ra (xem trước cục bộ).',
      createdAt: new Date().toISOString(),
      relativeTimeLabel: 'Vừa xong',
      timeGroup: 'TODAY',
      readAt: null,
      challengeId,
      destination: {
        route: `/challenges/${challengeId}`,
        status: 'SUPPORTED',
        label: 'Mở thử thách',
      },
    })

    return { ok: true }
  },

  declineInvite: (challengeId) => {
    const state = get()
    const target = state.challenges.find((c) => c.id === challengeId)
    if (!target) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy thử thách.' }
    }
    if (TERMINAL_STATUSES.has(target.status)) {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Không thể từ chối lời mời khi thử thách đã kết thúc hoặc bị hủy.',
      }
    }
    if (target.viewerMembership !== 'INVITED') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Lời mời không ở trạng thái chờ phản hồi.',
      }
    }

    const nextSeq = state.feedbackSeq + 1
    set({
      challenges: state.challenges.map((c) =>
        c.id !== challengeId
          ? c
          : {
              ...c,
              viewerMembership: 'DECLINED',
              participants: c.participants.map((p) =>
                p.userId === 'user-self' ? { ...p, inviteStatus: 'DECLINED' } : p
              ),
            }
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'info',
        message: `Đã từ chối lời mời “${target.title}”.`,
      },
    })

    return { ok: true }
  },

  createChallenge: (draft, todayKey = DEMO_TODAY_KEY) => {
    const state = get()
    const trimmedTitle = draft.title.trim()
    if (!trimmedTitle || trimmedTitle.length > 200) {
      return {
        ok: false,
        code: 'INVALID_TITLE',
        message: 'Tên thử thách phải từ 1 đến 200 ký tự.',
      }
    }
    if (!draft.startAt || !draft.endAt || draft.endAt <= draft.startAt) {
      return {
        ok: false,
        code: 'INVALID_DATE_RANGE',
        message: 'Ngày kết thúc phải sau ngày bắt đầu.',
      }
    }

    // Reject duplicate participant IDs or self-invite
    const rawIds = draft.participantUserIds
    const uniqueIds = Array.from(new Set(rawIds))
    if (uniqueIds.length !== rawIds.length || uniqueIds.includes('user-self')) {
      return {
        ok: false,
        code: 'DUPLICATE_PARTICIPANT',
        message: 'Không thể mời trùng cùng một người hoặc tự mời chính mình.',
      }
    }

    const people = useFriendsStore.getState().people
    const resolvedPeers = uniqueIds.map((id) => people.find((p) => p.id === id))
    if (resolvedPeers.some((p) => !p)) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: 'Một số người được chọn không tồn tại trong danh sách xem trước.',
      }
    }
    const validPeers = resolvedPeers as NonNullable<(typeof resolvedPeers)[number]>[]

    // Blocked users can NEVER be invited regardless of mode
    if (validPeers.some((p) => p.relation === 'BLOCKED')) {
      return {
        ok: false,
        code: 'BLOCKED_USER_FORBIDDEN',
        message: 'Không thể mời người dùng đang nằm trong danh sách chặn.',
      }
    }

    // Cooperative Duo strictly requires ACCEPTED friendship (aligned with Backend /api/v1/duos)
    if (draft.mode === 'COOP_DUO' && validPeers.some((p) => p.relation !== 'FRIEND')) {
      return {
        ok: false,
        code: 'DUO_REQUIRES_FRIEND',
        message: 'Duo Đồng hành chỉ hỗ trợ giữa những người đã là Bạn bè (cùng nhóm không tự động là bạn bè).',
      }
    }

    if (draft.mode === 'GROUP' && validPeers.length < 2) {
      return {
        ok: false,
        code: 'INSUFFICIENT_PARTICIPANTS',
        message: 'Thử thách Nhóm cần ít nhất 2 thành viên khác.',
      }
    }
    if (draft.mode !== 'GROUP' && validPeers.length !== 1) {
      return {
        ok: false,
        code: 'INSUFFICIENT_PARTICIPANTS',
        message: 'Thử thách Duo cần chọn đúng 1 người tham gia.',
      }
    }

    // Reject duplicate active/pending Duo invitation with the same partner & mode
    if (draft.mode !== 'GROUP') {
      const partnerId = validPeers[0].id
      const duplicateDuo = state.challenges.find(
        (c) =>
          c.mode === draft.mode &&
          !TERMINAL_STATUSES.has(c.status) &&
          c.viewerMembership !== 'LEFT' &&
          c.viewerMembership !== 'DECLINED' &&
          c.participants.some((p) => p.userId === partnerId && p.inviteStatus !== 'DECLINED' && p.inviteStatus !== 'LEFT')
      )
      if (duplicateDuo) {
        return {
          ok: false,
          code: 'DUPLICATE_DUO_INVITE',
          message: `Bạn đã có thử thách ${draft.mode === 'COOP_DUO' ? 'Duo Đồng hành' : 'Duo 1v1'} đang mở hoặc chờ duyệt cùng ${validPeers[0].displayName}.`,
        }
      }
    }

    const condMeta = CONDITION_TYPE_META[draft.conditionType]
    const activitySource = draft.activitySource ?? inferDefaultSource(draft.conditionType)
    const msDiff = Math.max(
      1,
      Math.round((new Date(draft.endAt).getTime() - new Date(draft.startAt).getTime()) / 86400000)
    )
    const id = `ch-demo-${Date.now()}-${state.feedbackSeq + 1}`
    // Future-start challenges start as UPCOMING (aligned with Backend createChallengeWithCreator)
    const initialStatus: ChallengeStatus = draft.startAt > todayKey ? 'UPCOMING' : 'ACTIVE'

    const newItem: ChallengeItem = {
      id,
      mode: draft.mode,
      activitySource,
      title: trimmedTitle,
      description: draft.description.trim() || `Thử thách ${condMeta.label.toLowerCase()} cùng đồng đội.`,
      status: initialStatus,
      outcome: null,
      conditionType: draft.conditionType,
      targetValue: Math.max(1, Math.floor(draft.targetValue)),
      unitLabel: condMeta.unitLabel,
      startAt: draft.startAt,
      endAt: draft.endAt,
      durationDays: msDiff,
      daysRemainingLabel:
        initialStatus === 'UPCOMING' ? `Bắt đầu ${draft.startAt}` : `Còn ${msDiff} ngày`,
      conversationId: draft.conversationId,
      groupName: draft.groupName,
      inviterId: 'user-self',
      inviterName: 'Bạn',
      isViewerOrganizer: true,
      viewerMembership: 'ACTIVE',
      participants: [
        {
          userId: 'user-self',
          slug: 'me',
          displayName: 'Bạn',
          initials: 'LQ',
          avatarTone: 'navy',
          role: 'ORGANIZER',
          inviteStatus: 'ACCEPTED',
          currentValue: 0,
          targetValue: Math.max(1, Math.floor(draft.targetValue)),
          qualifiedToday: false,
          qualifiedDayKeys: [],
        },
        ...validPeers.map((peer) => ({
          userId: peer.id,
          slug: peer.slug,
          displayName: peer.displayName,
          initials: peer.initials,
          avatarTone: peer.avatarTone,
          role: 'MEMBER' as const,
          inviteStatus: 'PENDING' as const,
          currentValue: 0,
          targetValue: Math.max(1, Math.floor(draft.targetValue)),
          qualifiedToday: false,
          qualifiedDayKeys: [],
        })),
      ],
      streak: {
        days: 0,
        bestDays: 0,
        state: 'NOT_STARTED',
        timezone: DEMO_BUSINESS_TIMEZONE,
        evaluatedDayKeys: [],
        isProvisional: draft.mode !== 'COOP_DUO',
        provisionalRulesNote:
          draft.mode === 'COOP_DUO'
            ? 'Duo Streak theo hợp đồng /api/v1/duos (xem trước cục bộ).'
            : PROVISIONAL_GROUP_STREAK_RULES_SUMMARY,
        freezeSupported: false,
        recoverySupported: false,
      },
      activities: [
        {
          id: `act-create-${id}`,
          actorName: 'Bạn',
          message: `đã tạo thử thách “${trimmedTitle}” và gửi lời mời đến ${validPeers.length} người.`,
          timeLabel: 'Vừa xong',
          kind: 'JOINED',
        },
      ],
      rewardNote: BACKEND_REWARD_PLACEHOLDER,
      source: 'DEMO',
    }

    const nextSeq = state.feedbackSeq + 1
    set({
      challenges: [newItem, ...state.challenges],
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'success',
        message: `Đã tạo thử thách “${trimmedTitle}” (Xem trước cục bộ).`,
      },
    })

    // Sync inline Messenger challenge card if linked to a conversation (prevents duplicate cards)
    if (draft.conversationId) {
      useMessengerStore.getState().appendChallengeCardMessage(draft.conversationId, {
        id: `card-${id}`,
        challengeId: id,
        mode: draft.mode === 'GROUP' ? 'GROUP' : 'DUO',
        title: trimmedTitle,
        challengerName: 'Bạn',
        goalLabel: `Mục tiêu: ${newItem.targetValue} ${newItem.unitLabel}`,
        durationLabel: `${msDiff} ngày`,
        progressLabel: newItem.daysRemainingLabel,
        status: initialStatus === 'ACTIVE' ? 'ACTIVE' : 'PENDING',
      })
    }

    useNotificationsStore.getState().pushNotification({
      id: `notif-ch-created-${id}`,
      category: 'CHALLENGES',
      eventType: draft.mode === 'COOP_DUO' ? 'duo.invite' : 'challenge.invite',
      isBackendSupportedEvent: true,
      source: 'DEMO',
      title: `Đã gửi lời mời “${trimmedTitle}”`,
      body: `Lời mời xem trước đã gửi đến ${validPeers.map((p) => p.displayName).join(', ')}.`,
      createdAt: new Date().toISOString(),
      relativeTimeLabel: 'Vừa xong',
      timeGroup: 'TODAY',
      readAt: null,
      challengeId: id,
      destination: {
        route: `/challenges/${id}`,
        status: 'SUPPORTED',
        label: 'Mở thử thách',
      },
    })

    return { ok: true, data: newItem }
  },

  inviteParticipant: (challengeId, targetUserId) => {
    const state = get()
    const target = state.challenges.find((c) => c.id === challengeId)
    if (!target) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy thử thách.' }
    }
    if (!target.isViewerOrganizer) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Chỉ người tạo mới có quyền mời thêm thành viên.' }
    }
    if (TERMINAL_STATUSES.has(target.status)) {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Không thể mời thêm thành viên vào thử thách đã kết thúc hoặc bị hủy.',
      }
    }
    if (targetUserId === 'user-self') {
      return { ok: false, code: 'DUPLICATE_PARTICIPANT', message: 'Không thể tự mời chính mình.' }
    }

    const existing = target.participants.find((p) => p.userId === targetUserId)
    if (existing?.inviteStatus === 'ACCEPTED') {
      return {
        ok: false,
        code: 'ALREADY_ACCEPTED',
        message: 'Người này đã tham gia thử thách — không thể gửi lại lời mời.',
      }
    }
    if (existing?.inviteStatus === 'PENDING') {
      return {
        ok: false,
        code: 'ALREADY_INVITED',
        message: 'Lời mời đã được gửi tới người này trước đó.',
      }
    }

    const peer = useFriendsStore.getState().people.find((p) => p.id === targetUserId)
    if (!peer) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy người dùng.' }
    }
    if (peer.relation === 'BLOCKED') {
      return { ok: false, code: 'BLOCKED_USER_FORBIDDEN', message: 'Không thể mời người đang bị chặn.' }
    }
    if (target.mode === 'COOP_DUO' && peer.relation !== 'FRIEND') {
      return { ok: false, code: 'DUO_REQUIRES_FRIEND', message: 'Duo Đồng hành yêu cầu quan hệ Bạn bè.' }
    }
    if (target.mode !== 'GROUP' && target.participants.length >= 2) {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Thử thách Duo chỉ hỗ trợ tối đa 2 người tham gia.',
      }
    }

    set({
      challenges: state.challenges.map((c) =>
        c.id !== challengeId
          ? c
          : {
              ...c,
              participants: [
                ...c.participants.filter((p) => p.userId !== targetUserId),
                {
                  userId: peer.id,
                  slug: peer.slug,
                  displayName: peer.displayName,
                  initials: peer.initials,
                  avatarTone: peer.avatarTone,
                  role: 'MEMBER',
                  inviteStatus: 'PENDING',
                  currentValue: 0,
                  targetValue: c.targetValue,
                  qualifiedToday: false,
                  qualifiedDayKeys: [],
                },
              ],
            }
      ),
    })

    return { ok: true }
  },

  startChallengeDemo: (challengeId, currentDayKey = DEMO_TODAY_KEY) => {
    const state = get()
    const target = state.challenges.find((c) => c.id === challengeId)
    if (!target) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy thử thách.' }
    }
    if (target.status !== 'UPCOMING') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Chỉ thử thách ở trạng thái Sắp bắt đầu (UPCOMING) mới có thể khởi động.',
      }
    }
    const acceptedCount = target.participants.filter((p) => p.inviteStatus === 'ACCEPTED').length
    if (acceptedCount < 2 || currentDayKey < target.startAt) {
      return {
        ok: false,
        code: 'START_CONDITIONS_NOT_MET',
        message: 'Chưa đủ điều kiện bắt đầu (cần đạt ngày bắt đầu và tối thiểu 2 thành viên đã chấp nhận).',
      }
    }

    set({
      challenges: state.challenges.map((c) =>
        c.id !== challengeId
          ? c
          : {
              ...c,
              status: 'ACTIVE',
              daysRemainingLabel: `Còn ${c.durationDays} ngày`,
            }
      ),
    })

    return { ok: true }
  },

  recordDemoCheckIn: (challengeId, options) => {
    const state = get()
    const target = state.challenges.find((c) => c.id === challengeId)
    if (!target) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy thử thách.' }
    }
    if (target.status !== 'ACTIVE' || target.viewerMembership !== 'ACTIVE') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Chỉ có thể ghi nhận tiến độ cho thử thách đang diễn ra.',
      }
    }

    const actorId = options?.userId ?? 'user-self'
    const dayKey = options?.dayKey ?? formatDemoBusinessDayKey(new Date(`${DEMO_TODAY_KEY}T12:00:00+07:00`))
    const actor = target.participants.find((p) => p.userId === actorId)
    if (!actor || actor.inviteStatus !== 'ACCEPTED') {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Thành viên chưa tham gia hợp lệ vào thử thách này.',
      }
    }

    // Strict per-(member, businessDay) idempotency guard
    if (actor.qualifiedDayKeys.includes(dayKey)) {
      const nextSeq = state.feedbackSeq + 1
      set({
        feedbackSeq: nextSeq,
        feedback: {
          id: nextSeq,
          kind: 'info',
          message: `${actor.displayName} đã ghi nhận hoạt động hợp lệ cho ngày ${dayKey} rồi — không cộng trùng tiến độ.`,
        },
      })
      return {
        ok: false,
        code: 'ALREADY_QUALIFIED_TODAY',
        message: `Đã điểm danh ngày ${dayKey} — mỗi thành viên chỉ tính 1 lần/ngày.`,
      }
    }

    const step = target.conditionType === 'FOCUS_MINUTES' ? 25 : 1
    const nextSeq = state.feedbackSeq + 1

    set({
      challenges: state.challenges.map((c) => {
        if (c.id !== challengeId) return c
        const nextParticipants = c.participants.map((p) =>
          p.userId === actorId
            ? {
                ...p,
                currentValue: Math.min(p.targetValue, p.currentValue + step),
                qualifiedToday: dayKey === DEMO_TODAY_KEY ? true : p.qualifiedToday,
                qualifiedDayKeys: [...p.qualifiedDayKeys, dayKey],
                lastQualifiedLabel: `${dayKey} · Vừa xong`,
              }
            : p
        )
        const allAcceptedQualifiedForDay = nextParticipants
          .filter((p) => p.inviteStatus === 'ACCEPTED')
          .every((p) => p.qualifiedDayKeys.includes(dayKey))

        const dayAlreadyEvaluated = c.streak.evaluatedDayKeys.includes(dayKey)
        const shouldIncrementStreak = allAcceptedQualifiedForDay && !dayAlreadyEvaluated
        const nextDays = shouldIncrementStreak ? c.streak.days + 1 : c.streak.days
        const hitMilestone = [3, 7, 14, 30].includes(nextDays) && nextDays > c.streak.days

        return {
          ...c,
          participants: nextParticipants,
          streak: {
            ...c.streak,
            days: nextDays,
            bestDays: Math.max(c.streak.bestDays, nextDays),
            evaluatedDayKeys: shouldIncrementStreak
              ? [...c.streak.evaluatedDayKeys, dayKey]
              : c.streak.evaluatedDayKeys,
            state: hitMilestone
              ? 'MILESTONE_REACHED'
              : allAcceptedQualifiedForDay
                ? 'MAINTAINED_TODAY'
                : c.streak.state,
          },
          activities: [
            {
              id: `act-chk-${challengeId}-${actorId}-${dayKey}`,
              actorName: actor.displayName,
              message: `vừa ghi nhận +${step} ${c.unitLabel} ngày ${dayKey} (Xem trước cục bộ — không thay đổi chuỗi tài khoản thật).`,
              timeLabel: 'Vừa xong',
              kind: hitMilestone ? 'STREAK' : 'QUALIFIED',
            },
            ...c.activities,
          ],
        }
      }),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'success',
        message: 'Đã ghi nhận tiến độ xem trước hôm nay (không thay đổi dữ liệu chuỗi thật).',
      },
    })

    return { ok: true }
  },

  leaveChallenge: (challengeId) => {
    const state = get()
    const target = state.challenges.find((c) => c.id === challengeId)
    if (!target) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy thử thách.' }
    }
    if (target.viewerMembership !== 'ACTIVE') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Bạn không đang tham gia thử thách này.',
      }
    }

    const nextSeq = state.feedbackSeq + 1
    // Leaving does NOT rewrite past streak history!
    set({
      challenges: state.challenges.map((c) =>
        c.id !== challengeId
          ? c
          : {
              ...c,
              viewerMembership: 'LEFT',
              participants: c.participants.map((p) =>
                p.userId === 'user-self' ? { ...p, inviteStatus: 'LEFT' } : p
              ),
            }
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'info',
        message: `Bạn đã rời khỏi “${target.title}”. Lịch sử chuỗi cũ vẫn được giữ nguyên.`,
      },
    })

    return { ok: true }
  },

  cancelChallenge: (challengeId) => {
    const state = get()
    const target = state.challenges.find((c) => c.id === challengeId)
    if (!target) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy thử thách.' }
    }
    if (!target.isViewerOrganizer) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'Chỉ người tạo mới có thể hủy thử thách.' }
    }
    if (target.status === 'COMPLETED') {
      return {
        ok: false,
        code: 'CANNOT_CANCEL_COMPLETED',
        message: 'Không thể hủy thử thách đã hoàn thành và chốt kết quả.',
      }
    }
    if (target.status === 'CANCELLED') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Thử thách đã bị hủy trước đó.',
      }
    }

    const nextSeq = state.feedbackSeq + 1
    set({
      challenges: state.challenges.map((c) =>
        c.id !== challengeId
          ? c
          : {
              ...c,
              status: 'CANCELLED',
              outcome: 'CANCELLED',
              daysRemainingLabel: 'Đã hủy',
              activities: [
                {
                  id: `act-cncl-${challengeId}`,
                  actorName: 'Bạn',
                  message: 'đã hủy thử thách này.',
                  timeLabel: 'Vừa xong',
                  kind: 'RESULT',
                },
                ...c.activities,
              ],
            }
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'info',
        message: `Đã hủy thử thách “${target.title}”.`,
      },
    })

    useNotificationsStore.getState().pushNotification({
      id: `notif-ch-cancelled-${challengeId}`,
      category: 'CHALLENGES',
      eventType: 'ui.challenge.cancelled',
      isBackendSupportedEvent: false,
      source: 'DEMO',
      title: `Thử thách “${target.title}” đã bị hủy`,
      body: 'Người tạo đã dừng thử thách này (xem trước cục bộ).',
      createdAt: new Date().toISOString(),
      relativeTimeLabel: 'Vừa xong',
      timeGroup: 'TODAY',
      readAt: null,
      challengeId,
      destination: {
        route: `/challenges/${challengeId}`,
        status: 'SUPPORTED',
        label: 'Xem chi tiết',
      },
    })

    return { ok: true }
  },

  completeChallengeDemo: (challengeId, outcome) => {
    const state = get()
    const target = state.challenges.find((c) => c.id === challengeId)
    if (!target) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy thử thách.' }
    }
    if (target.status === 'COMPLETED') {
      return {
        ok: false,
        code: 'CANNOT_UPDATE_FINALIZED',
        message: 'Kết quả thử thách đã được chốt — không thể sửa đổi sau khi hoàn tất.',
      }
    }
    if (target.status !== 'ACTIVE') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Chỉ thử thách đang diễn ra mới có thể chốt kết quả.',
      }
    }

    const nextSeq = state.feedbackSeq + 1
    set({
      challenges: state.challenges.map((c) =>
        c.id !== challengeId
          ? c
          : {
              ...c,
              status: 'COMPLETED',
              outcome,
              daysRemainingLabel: 'Đã hoàn thành',
              activities: [
                {
                  id: `act-done-${challengeId}`,
                  actorName: 'Tổng kết',
                  message: 'Thử thách đã khép lại — xem bảng tổng kết kết quả.',
                  timeLabel: 'Vừa xong',
                  kind: 'RESULT',
                },
                ...c.activities,
              ],
            }
      ),
      feedbackSeq: nextSeq,
      feedback: {
        id: nextSeq,
        kind: 'success',
        message: `Đã hoàn tất xem trước kết quả “${target.title}”.`,
      },
    })

    useNotificationsStore.getState().pushNotification({
      id: `notif-ch-completed-${challengeId}`,
      category: 'CHALLENGES',
      eventType: 'challenge.completed',
      isBackendSupportedEvent: true,
      source: 'DEMO',
      title: `Thử thách “${target.title}” đã kết thúc`,
      body: 'Mở trang chi tiết để xem bảng tổng kết và phản ứng Fox V2.',
      createdAt: new Date().toISOString(),
      relativeTimeLabel: 'Vừa xong',
      timeGroup: 'TODAY',
      readAt: null,
      challengeId,
      destination: {
        route: `/challenges/${challengeId}`,
        status: 'SUPPORTED',
        label: 'Xem tổng kết',
      },
    })

    return { ok: true }
  },

  setNetworkMode: (mode) => set({ networkMode: mode }),
  clearFeedback: () => set({ feedback: null }),
  resetDemoState: () =>
    set({
      challenges: cloneInitialChallenges(),
      networkMode: 'ready',
      feedback: null,
      feedbackSeq: 0,
    }),
}))
