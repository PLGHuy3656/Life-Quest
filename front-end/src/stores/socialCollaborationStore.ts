import { create } from 'zustand'
import { DEMO_TODAY_KEY } from '@/stores/challengesStore'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import {
  computeRequiredSocialStreakMembers,
  type CollabActionResult,
  type CollaborationInvitation,
  type HabitDuel,
  type HabitDuelDurationDays,
  type HabitDuelOutcome,
  type QuestProject,
  type QuestProjectRole,
  type QuestProjectTask,
  type QuestProjectTaskStatus,
  type SharedActivitySourceType,
  type SharedCompletedActivityEvent,
  type SocialStreak,
  type TaskCollaboration,
} from '@/features/collaboration/collaborationTypes'

const APPROVER_ROLES: ReadonlySet<QuestProjectRole> = new Set(['OWNER', 'MAINTAINER'])

const VALID_DUEL_DURATIONS: ReadonlySet<number> = new Set([7, 14, 30])

function dayDiffIso(fromDayKey: string, toDayKey: string): number {
  const from = new Date(`${fromDayKey}T00:00:00Z`).getTime()
  const to = new Date(`${toDayKey}T00:00:00Z`).getTime()
  return Math.round((to - from) / 86400000)
}

function addDaysIso(dayKey: string, days: number): string {
  const d = new Date(`${dayKey}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const INITIAL_INVITATIONS: readonly CollaborationInvitation[] = [
  {
    id: 'inv-task-reading-duo',
    domainKind: 'TASK_COLLAB',
    targetEntityId: 'tcol-reading-duo',
    inviterId: 'user-giahuy',
    inviterName: 'Gia Huy',
    inviteeIds: ['user-self'],
    conversationId: 'conv-minh-anh',
    status: 'PENDING',
    previewTitle: 'Đọc 20 trang Kiến trúc phần mềm',
    previewSummary: 'Gia Huy mời bạn cùng đồng hành hoàn thành nhiệm vụ này (Duo · DEMO).',
    startAt: DEMO_TODAY_KEY,
    createdAt: '2026-11-28T16:00:00+07:00',
    dataOrigin: 'DEMO',
  },
  {
    id: 'inv-duel-morning-water',
    domainKind: 'HABIT_DUEL',
    targetEntityId: 'duel-water-1v1',
    inviterId: 'user-giabao',
    inviterName: 'Gia Bảo',
    inviteeIds: ['user-self'],
    conversationId: 'conv-gia-bao',
    status: 'PENDING',
    previewTitle: 'Thách đấu Habit 1v1: Uống đủ 2L nước',
    previewSummary: '7 ngày từ 2026-11-28 · Tính từ ngày bắt đầu chung · Hỗ trợ kết quả Hòa.',
    startAt: DEMO_TODAY_KEY,
    endAt: '2026-12-05',
    createdAt: '2026-11-28T17:30:00+07:00',
    dataOrigin: 'DEMO',
  },
]

const INITIAL_TASK_COLLABS: readonly TaskCollaboration[] = [
  {
    id: 'tcol-reading-duo',
    sourceTaskId: 'q-3',
    mode: 'DUO',
    title: 'Đọc 20 trang Kiến trúc phần mềm',
    ownerId: 'user-giahuy',
    conversationId: 'conv-minh-anh',
    invitationId: 'inv-task-reading-duo',
    status: 'PENDING',
    participants: [
      {
        userId: 'user-giahuy',
        slug: 'gia-huy',
        displayName: 'Gia Huy',
        initials: 'GH',
        avatarTone: 'teal',
        role: 'OWNER',
        status: 'ACCEPTED',
        completed: false,
      },
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'COLLABORATOR',
        status: 'PENDING',
        completed: false,
      },
    ],
    proofVisibility: 'PRIVATE',
    createdAt: '2026-11-28T16:00:00+07:00',
    dataOrigin: 'DEMO',
  },
]

const INITIAL_QUEST_PROJECTS: readonly QuestProject[] = [
  {
    id: 'qproj-ielts-sprint',
    linkedGoalId: 'goal-1',
    title: 'Dự án chung: Chinh phục IELTS 7.0',
    description:
      'Một Quest Project chung duy nhất (kiểu Jira) — không nhân bản cho từng thành viên. Mọi Task được phân công và duyệt chung.',
    conversationId: 'conv-group-ielts',
    members: [
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'OWNER',
        membershipStatus: 'ACCEPTED',
        isFriend: false,
      },
      {
        userId: 'user-giabao',
        slug: 'gia-bao',
        displayName: 'Gia Bảo',
        initials: 'GB',
        avatarTone: 'gold',
        role: 'MAINTAINER',
        membershipStatus: 'ACCEPTED',
        isFriend: true,
      },
      {
        userId: 'user-minhanh-peer',
        slug: 'minh-anh-peer',
        displayName: 'Minh Anh',
        initials: 'MA',
        avatarTone: 'coral',
        role: 'MEMBER',
        membershipStatus: 'ACCEPTED',
        isFriend: true,
      },
      {
        userId: 'user-hoangtung',
        slug: 'hoang-tung',
        displayName: 'Hoàng Tùng',
        initials: 'HT',
        avatarTone: 'teal',
        role: 'VIEWER',
        membershipStatus: 'ACCEPTED',
        isFriend: false,
      },
    ],
    milestones: [
      { id: 'ms-1', title: 'Chặng 1: Nền tảng Từ vựng & Listening', position: 1, dueDate: '2026-12-05' },
      { id: 'ms-2', title: 'Chặng 2: Luyện đề Writing & Speaking', position: 2, dueDate: '2026-12-15' },
    ],
    tasks: [
      {
        id: 'pt-1',
        milestoneId: 'ms-1',
        title: 'Tổng hợp 150 từ vựng chủ đề Education',
        assigneeId: 'user-minhanh-peer',
        status: 'DONE',
        dueDate: '2026-11-30',
        approvedByUserId: 'user-self',
        updatedAt: '2026-11-28T10:00:00+07:00',
      },
      {
        id: 'pt-2',
        milestoneId: 'ms-1',
        title: 'Hoàn thành bộ đề Listening Cam 18 Test 1',
        assigneeId: 'user-giabao',
        status: 'REVIEW',
        dueDate: '2026-12-02',
        approvedByUserId: null,
        updatedAt: '2026-11-28T14:20:00+07:00',
      },
      {
        id: 'pt-3',
        milestoneId: 'ms-2',
        title: 'Viết dàn ý 3 bài Writing Task 2',
        assigneeId: 'user-self',
        status: 'IN_PROGRESS',
        dueDate: '2026-12-08',
        approvedByUserId: null,
        updatedAt: '2026-11-28T15:00:00+07:00',
      },
      {
        id: 'pt-4',
        milestoneId: 'ms-2',
        title: 'Ghi âm luyện nói Part 2 theo cặp',
        assigneeId: null,
        status: 'TODO',
        dueDate: '2026-12-12',
        approvedByUserId: null,
        updatedAt: '2026-11-28T15:00:00+07:00',
      },
    ],
    activities: [
      {
        id: 'pa-2',
        actorName: 'Gia Bảo',
        message: 'đã chuyển “Hoàn thành bộ đề Listening Cam 18 Test 1” sang Chờ duyệt (REVIEW).',
        timeLabel: '2 giờ trước',
      },
      {
        id: 'pa-1',
        actorName: 'Bạn',
        message: 'đã duyệt hoàn thành “Tổng hợp 150 từ vựng chủ đề Education”.',
        timeLabel: 'Hôm nay · 10:00',
      },
    ],
    dataOrigin: 'DEMO',
  },
  {
    id: 'qproj-collab-preview-1',
    linkedGoalId: 'collab-preview-1',
    title: 'Dự án chung: Sprint hoàn thiện đồ án cuối kỳ',
    description:
      'Một Dự án Hành trình chung duy nhất cho nhóm đồ án — phân công nhiệm vụ, gửi duyệt và theo dõi tiến độ tập thể.',
    conversationId: 'conv-group-ielts',
    members: [
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        role: 'OWNER',
        membershipStatus: 'ACCEPTED',
        isFriend: false,
      },
      {
        userId: 'user-giabao',
        slug: 'gia-bao',
        displayName: 'Gia Bảo',
        initials: 'GB',
        avatarTone: 'gold',
        role: 'MAINTAINER',
        membershipStatus: 'ACCEPTED',
        isFriend: true,
      },
      {
        userId: 'user-minhanh-peer',
        slug: 'minh-anh-peer',
        displayName: 'Minh Anh',
        initials: 'MA',
        avatarTone: 'coral',
        role: 'MEMBER',
        membershipStatus: 'ACCEPTED',
        isFriend: true,
      },
    ],
    milestones: [
      { id: 'ms-cp-1', title: 'Chặng 1: Thiết kế & Kiến trúc hệ thống', position: 1, dueDate: '2026-12-06' },
      { id: 'ms-cp-2', title: 'Chặng 2: Kiểm thử & Báo cáo bảo vệ', position: 2, dueDate: '2026-12-16' },
    ],
    tasks: [
      {
        id: 'pt-cp-1',
        milestoneId: 'ms-cp-1',
        title: 'Hoàn thiện sơ đồ ERD và tài liệu API',
        assigneeId: 'user-self',
        status: 'DONE',
        dueDate: '2026-12-02',
        updatedAt: '2026-11-28T11:00:00+07:00',
      },
      {
        id: 'pt-cp-2',
        milestoneId: 'ms-cp-1',
        title: 'Kiểm tra luồng UI responsive trên 6 màn hình',
        assigneeId: 'user-giabao',
        status: 'REVIEW',
        dueDate: '2026-12-04',
        updatedAt: '2026-11-28T14:30:00+07:00',
      },
      {
        id: 'pt-cp-3',
        milestoneId: 'ms-cp-2',
        title: 'Chuẩn bị slide demo và kịch bản Q&A',
        assigneeId: 'user-minhanh-peer',
        status: 'IN_PROGRESS',
        dueDate: '2026-12-12',
        updatedAt: '2026-11-28T16:00:00+07:00',
      },
    ],
    activities: [
      {
        id: 'pa-cp-1',
        actorName: 'Gia Bảo',
        message: 'đã chuyển “Kiểm tra luồng UI responsive trên 6 màn hình” sang Chờ duyệt (REVIEW).',
        timeLabel: '1 giờ trước',
      },
    ],
    dataOrigin: 'DEMO',
  },
]

const INITIAL_HABIT_DUELS: readonly HabitDuel[] = [
  {
    id: 'duel-water-1v1',
    mode: 'HABIT_DUEL',
    habitId: 'hab-proto-1',
    habitTitle: 'Uống đủ 2L nước mỗi ngày',
    durationDays: 7,
    timezone: 'Asia/Ho_Chi_Minh',
    commonStartDate: DEMO_TODAY_KEY,
    endDate: '2026-12-05',
    conversationId: 'conv-gia-bao',
    invitationId: 'inv-duel-morning-water',
    status: 'INVITED',
    outcome: null,
    participants: [
      {
        userId: 'user-giabao',
        slug: 'gia-bao',
        displayName: 'Gia Bảo',
        initials: 'GB',
        avatarTone: 'gold',
        inviteStatus: 'ACCEPTED',
        qualifiedDayKeys: [],
        currentConsecutiveDays: 0,
        longestConsecutiveDays: 0,
        lastQualifiedDay: null,
      },
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        inviteStatus: 'PENDING',
        qualifiedDayKeys: [],
        currentConsecutiveDays: 0,
        longestConsecutiveDays: 0,
        lastQualifiedDay: null,
      },
    ],
    dataOrigin: 'DEMO',
  },
  {
    id: 'duel-reading-1v1',
    mode: 'HABIT_DUEL',
    habitId: 'hab-proto-2',
    habitTitle: 'Đọc sách 20 phút trước khi ngủ',
    durationDays: 7,
    timezone: 'Asia/Ho_Chi_Minh',
    commonStartDate: '2026-11-24',
    endDate: '2026-12-01',
    conversationId: 'conv-minh-anh',
    invitationId: 'inv-duel-reading-active',
    status: 'ACTIVE',
    outcome: null,
    participants: [
      {
        userId: 'user-self',
        slug: 'me',
        displayName: 'Bạn',
        initials: 'LQ',
        avatarTone: 'navy',
        inviteStatus: 'ACCEPTED',
        qualifiedDayKeys: ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'],
        currentConsecutiveDays: 4,
        longestConsecutiveDays: 4,
        lastQualifiedDay: '2026-11-27',
      },
      {
        userId: 'user-minhanh-peer',
        slug: 'minh-anh-peer',
        displayName: 'Minh Anh',
        initials: 'MA',
        avatarTone: 'coral',
        inviteStatus: 'ACCEPTED',
        qualifiedDayKeys: ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'],
        currentConsecutiveDays: 4,
        longestConsecutiveDays: 4,
        lastQualifiedDay: '2026-11-27',
      },
    ],
    dataOrigin: 'DEMO',
  },
]

const INITIAL_SOCIAL_STREAKS: readonly SocialStreak[] = [
  {
    id: 'sstreak-duo-minhanh',
    kind: 'DUO',
    conversationId: 'conv-minh-anh',
    title: 'Chuỗi Duo · Minh Anh',
    timezone: 'Asia/Ho_Chi_Minh',
    activeEligibleMemberIds: ['user-self', 'user-minhanh-peer'],
    currentDays: 6,
    longestDays: 10,
    state: 'ACTIVE',
    dailyHistory: [
      {
        businessDayKey: '2026-11-27',
        eligibleMemberIds: ['user-self', 'user-minhanh-peer'],
        requiredCount: 2,
        qualifiedMemberIds: ['user-self', 'user-minhanh-peer'],
        maintained: true,
      },
      {
        businessDayKey: DEMO_TODAY_KEY,
        eligibleMemberIds: ['user-self', 'user-minhanh-peer'],
        requiredCount: 2,
        qualifiedMemberIds: ['user-minhanh-peer'],
        maintained: false,
      },
    ],
    isProvisional: false,
    freezeSupported: false,
    recoverySupported: false,
    dataOrigin: 'DEMO',
  },
  {
    id: 'sstreak-group-run',
    kind: 'GROUP',
    conversationId: 'conv-group-run',
    title: 'Chuỗi Nhóm · Chạy Bộ Sáng 6h',
    timezone: 'Asia/Ho_Chi_Minh',
    activeEligibleMemberIds: ['user-hoangtung', 'user-giabao', 'user-minhanh-peer', 'user-self'],
    currentDays: 5,
    longestDays: 7,
    state: 'AT_RISK',
    dailyHistory: [
      {
        businessDayKey: '2026-11-27',
        eligibleMemberIds: ['user-hoangtung', 'user-giabao', 'user-minhanh-peer', 'user-self'],
        requiredCount: 2,
        qualifiedMemberIds: ['user-hoangtung', 'user-giabao'],
        maintained: true,
      },
      {
        businessDayKey: DEMO_TODAY_KEY,
        eligibleMemberIds: ['user-hoangtung', 'user-giabao', 'user-minhanh-peer', 'user-self'],
        requiredCount: 2,
        qualifiedMemberIds: ['user-hoangtung'],
        maintained: false,
      },
    ],
    isProvisional: true,
    freezeSupported: false,
    recoverySupported: false,
    dataOrigin: 'DEMO',
  },
]

function cloneState() {
  return {
    invitations: INITIAL_INVITATIONS.map((i) => ({ ...i, inviteeIds: [...i.inviteeIds] })),
    taskCollaborations: INITIAL_TASK_COLLABS.map((t) => ({
      ...t,
      participants: t.participants.map((p) => ({ ...p })),
    })),
    questProjects: INITIAL_QUEST_PROJECTS.map((q) => ({
      ...q,
      members: q.members.map((m) => ({ ...m })),
      milestones: q.milestones.map((m) => ({ ...m })),
      tasks: q.tasks.map((t) => ({ ...t })),
      activities: q.activities.map((a) => ({ ...a })),
    })),
    habitDuels: INITIAL_HABIT_DUELS.map((d) => ({
      ...d,
      participants: [
        { ...d.participants[0], qualifiedDayKeys: [...d.participants[0].qualifiedDayKeys] },
        { ...d.participants[1], qualifiedDayKeys: [...d.participants[1].qualifiedDayKeys] },
      ] as [HabitDuel['participants'][0], HabitDuel['participants'][1]],
    })),
    socialStreaks: INITIAL_SOCIAL_STREAKS.map((s) => ({
      ...s,
      activeEligibleMemberIds: [...s.activeEligibleMemberIds],
      dailyHistory: s.dailyHistory.map((h) => ({
        ...h,
        eligibleMemberIds: [...h.eligibleMemberIds],
        qualifiedMemberIds: [...h.qualifiedMemberIds],
      })),
    })),
    sharedCompletedEvents: [] as SharedCompletedActivityEvent[],
  }
}

export interface SocialCollaborationStoreState {
  invitations: CollaborationInvitation[]
  taskCollaborations: TaskCollaboration[]
  questProjects: QuestProject[]
  habitDuels: HabitDuel[]
  socialStreaks: SocialStreak[]
  sharedCompletedEvents: SharedCompletedActivityEvent[]

  // A. Task 3 distinct actions
  shareTaskReference: (params: {
    taskId: string
    title: string
    conversationId: string
  }) => CollabActionResult
  inviteTaskCollaboration: (params: {
    taskId: string
    title: string
    inviteeUserIds: string[]
    conversationId?: string
  }) => CollabActionResult<{ collaboration: TaskCollaboration; invitation: CollaborationInvitation }>

  // B. Unified Invitation Accept / Decline / Cancel (synced across Messenger & Notifications + Fox Overlay)
  acceptInvitation: (invitationId: string, actorUserId?: string) => CollabActionResult
  declineInvitation: (invitationId: string, actorUserId?: string) => CollabActionResult
  cancelInvitation: (invitationId: string, actorUserId?: string) => CollabActionResult

  // C. Jira-Like Shared Quest Project
  assignQuestProjectTask: (
    projectId: string,
    taskId: string,
    assigneeId: string | null,
    actorUserId?: string
  ) => CollabActionResult
  updateQuestProjectTaskStatus: (
    projectId: string,
    taskId: string,
    nextStatus: QuestProjectTaskStatus,
    actorUserId?: string
  ) => CollabActionResult
  createQuestProjectTask: (
    projectId: string,
    params: { milestoneId: string; title: string; assigneeId?: string | null; dueDate?: string },
    actorUserId?: string
  ) => CollabActionResult<QuestProjectTask>
  revokeQuestProjectMember: (
    projectId: string,
    targetUserId: string,
    actorUserId?: string
  ) => CollabActionResult

  // D. Competitive 1v1 Habit Duel (FE-18J: ONLY supported Challenge MVP mode)
  createHabitDuel: (params: {
    habitId: string
    habitTitle: string
    opponentUserId: string
    durationDays?: HabitDuelDurationDays
    commonStartDate: string
    endDate?: string
    conversationId?: string
  }) => CollabActionResult<HabitDuel>
  startHabitDuel: (duelId: string, currentDayKey?: string) => CollabActionResult
  cancelHabitDuel: (duelId: string) => CollabActionResult
  expireHabitDuelInvitation: (duelId: string) => CollabActionResult
  recordHabitDuelDay: (
    duelId: string,
    params: { userId?: string; dayKey: string }
  ) => CollabActionResult
  markHabitDuelMissedDay: (duelId: string, userId?: string) => CollabActionResult
  finalizeHabitDuel: (duelId: string, currentDayKey?: string) => CollabActionResult<HabitDuelOutcome>

  // E. Verified Completed Activity Sharing -> Duo (2/2) & Group (ceil(N/2)) Social Streak (TASK ONLY)
  shareCompletedActivity: (params: {
    sourceActivityId: string
    sourceType: SharedActivitySourceType
    publicSummaryTitle: string
    conversationId: string
    activityCompleted: boolean
    ownerUserId?: string
    businessDayKey?: string
    /** Rejects forwarded references (must be explicitly shared by the eligible task owner) */
    isForwardedReference?: boolean
    /** Rejects completions outside the valid business-day time policy */
    isWithinValidTimePolicy?: boolean
    /** Server verification flag — NEVER trust arbitrary client input; demo defaults to LOCAL_DEMO_SIMULATED */
    verificationStatus?: 'SERVER_VERIFIED' | 'LOCAL_DEMO_SIMULATED'
  }) => CollabActionResult<{ event: SharedCompletedActivityEvent; streakMaintainedToday: boolean }>
  evaluateMissedSocialStreakDay: (
    conversationId: string,
    missedDayKey: string
  ) => CollabActionResult
  updateSocialStreakMembership: (
    conversationId: string,
    nextEligibleMemberIds: string[]
  ) => CollabActionResult

  resetDemoState: () => void
}

export const useSocialCollaborationStore = create<SocialCollaborationStoreState>((set, get) => ({
  ...cloneState(),

  shareTaskReference: ({ taskId, title, conversationId }) => {
    const trimmed = title.trim()
    if (!trimmed) {
      return { ok: false, code: 'INVALID_STATE_TRANSITION', message: 'Tiêu đề nhiệm vụ không hợp lệ.' }
    }
    const added = useMessengerStore.getState().appendSocialCardMessage(conversationId, {
      id: `share-task-${taskId}-${conversationId}`,
      cardKind: 'TASK_SHARE_REF',
      entityId: taskId,
      title: trimmed,
      subtitle: 'Chia sẻ tham chiếu nhiệm vụ · Chỉ xem / lưu bản sao (không tạo tiến độ chung, không tính chuỗi).',
      badge: 'Tham chiếu · Không tính chuỗi',
      targetRoute: `/work/tasks/${taskId}`,
      dataOrigin: 'DEMO',
    })
    if (!added) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy cuộc trò chuyện hoặc thẻ đã tồn tại.' }
    }
    return { ok: true }
  },

  inviteTaskCollaboration: ({ taskId, title, inviteeUserIds, conversationId }) => {
    const uniqueIds = Array.from(new Set(inviteeUserIds)).filter((id) => id !== 'user-self')
    if (uniqueIds.length === 0) {
      return {
        ok: false,
        code: 'INSUFFICIENT_PARTICIPANTS',
        message: 'Vui lòng chọn ít nhất 1 người để mời đồng hành.',
      }
    }

    const people = useFriendsStore.getState().people
    const resolved = uniqueIds.map((id) => people.find((p) => p.id === id))
    if (resolved.some((p) => !p)) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy người được mời.' }
    }
    const peers = resolved as NonNullable<(typeof resolved)[number]>[]
    if (peers.some((p) => p.relation === 'BLOCKED')) {
      return {
        ok: false,
        code: 'BLOCKED_USER_FORBIDDEN',
        message: 'Không thể mời người dùng nằm trong danh sách chặn.',
      }
    }

    const existingDup = get().invitations.find(
      (inv) =>
        inv.domainKind === 'TASK_COLLAB' &&
        inv.status === 'PENDING' &&
        inv.previewTitle === title.trim() &&
        inv.inviteeIds.join(',') === uniqueIds.join(',')
    )
    if (existingDup) {
      return {
        ok: false,
        code: 'DUPLICATE_INVITATION',
        message: 'Lời mời đồng hành cho nhiệm vụ này đã được gửi trước đó.',
      }
    }

    const mode: 'DUO' | 'GROUP' = peers.length === 1 ? 'DUO' : 'GROUP'

    // F-02: Resolve target conversation strictly from selected recipients — NEVER silently fall back to Minh Anh
    let resolvedConvId: string | undefined = conversationId
    if (mode === 'DUO') {
      const targetPeer = peers[0]
      resolvedConvId = useMessengerStore.getState().ensureDirectConversation({
        id: targetPeer.id,
        slug: targetPeer.slug,
        displayName: targetPeer.displayName,
        initials: targetPeer.initials,
        avatarTone: targetPeer.avatarTone,
        conversationId: targetPeer.conversationId,
      })
    } else if (resolvedConvId) {
      const targetConv = useMessengerStore
        .getState()
        .conversations.find((c) => c.id === resolvedConvId && c.type === 'GROUP')
      if (!targetConv) {
        return {
          ok: false,
          code: 'NOT_FOUND',
          message: 'Vui lòng chọn một nhóm chat hợp lệ để gửi lời mời đồng hành Nhóm.',
        }
      }
    }

    const collabId = `tcol-${Date.now()}-${get().taskCollaborations.length + 1}`
    const invId = `inv-${collabId}`

    const collaboration: TaskCollaboration = {
      id: collabId,
      sourceTaskId: taskId,
      mode,
      title: title.trim(),
      ownerId: 'user-self',
      conversationId: resolvedConvId,
      invitationId: invId,
      status: 'PENDING',
      participants: [
        {
          userId: 'user-self',
          slug: 'me',
          displayName: 'Bạn',
          initials: 'LQ',
          avatarTone: 'navy',
          role: 'OWNER',
          status: 'ACCEPTED',
          completed: false,
        },
        ...peers.map((peer) => ({
          userId: peer.id,
          slug: peer.slug,
          displayName: peer.displayName,
          initials: peer.initials,
          avatarTone: peer.avatarTone,
          role: 'COLLABORATOR' as const,
          status: 'PENDING' as const,
          completed: false,
        })),
      ],
      proofVisibility: 'PRIVATE',
      createdAt: new Date().toISOString(),
      dataOrigin: 'DEMO',
    }

    const invitation: CollaborationInvitation = {
      id: invId,
      domainKind: 'TASK_COLLAB',
      targetEntityId: collabId,
      inviterId: 'user-self',
      inviterName: 'Bạn',
      inviteeIds: uniqueIds,
      conversationId: resolvedConvId,
      status: 'PENDING',
      previewTitle: title.trim(),
      previewSummary:
        mode === 'DUO'
          ? `Mời đồng hành Duo · ${peers[0].displayName} cần chấp nhận để tham gia.`
          : `Mời đồng hành Nhóm (${peers.length + 1} người) · Thành viên cần chấp nhận để tham gia.`,
      startAt: DEMO_TODAY_KEY,
      createdAt: new Date().toISOString(),
      dataOrigin: 'DEMO',
    }

    set((state) => ({
      taskCollaborations: [collaboration, ...state.taskCollaborations],
      invitations: [invitation, ...state.invitations],
    }))

    if (resolvedConvId) {
      useMessengerStore.getState().appendSocialCardMessage(resolvedConvId, {
        id: `card-${invId}`,
        cardKind: 'COLLAB_INVITE',
        entityId: collabId,
        invitationId: invId,
        title: title.trim(),
        subtitle: invitation.previewSummary,
        badge: mode === 'DUO' ? 'Đồng hành Duo · Xem trước' : 'Đồng hành Nhóm · Xem trước',
        targetRoute: `/work/tasks/${taskId}`,
        dataOrigin: 'DEMO',
      })
    }

    // F-01: Task Collaboration belongs to TASK_HABIT (Nhiệm vụ), NOT CHALLENGES (Thử thách)
    useNotificationsStore.getState().pushNotification({
      id: `notif-${invId}`,
      category: 'TASK_HABIT',
      eventType: 'ui.collab.invite',
      isBackendSupportedEvent: false,
      source: 'DEMO',
      title: `Đã gửi lời mời đồng hành “${title.trim()}”`,
      body: invitation.previewSummary,
      createdAt: new Date().toISOString(),
      relativeTimeLabel: 'Vừa xong',
      timeGroup: 'TODAY',
      readAt: null,
      invitationId: invId,
      destination: {
        route: resolvedConvId ? `/messages?conv=${resolvedConvId}` : `/work/tasks/${taskId}`,
        status: 'SUPPORTED',
        label: resolvedConvId ? 'Mở hội thoại' : 'Mở Nhiệm vụ',
      },
    })

    return { ok: true, data: { collaboration, invitation } }
  },

  acceptInvitation: (invitationId, actorUserId = 'user-self') => {
    const state = get()
    const inv = state.invitations.find((i) => i.id === invitationId)
    if (!inv) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy lời mời.' }
    }
    // F-01 Authorization: Sender cannot accept their own invitation; only an eligible invitee can
    if (inv.inviterId === actorUserId || !inv.inviteeIds.includes(actorUserId)) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ người được mời mới có thể chấp nhận lời mời này.',
      }
    }
    const actorPerson = useFriendsStore.getState().people.find((p) => p.id === actorUserId)
    if (actorPerson?.relation === 'BLOCKED') {
      return {
        ok: false,
        code: 'BLOCKED_USER_FORBIDDEN',
        message: 'Người dùng bị chặn không thể chấp nhận lời mời này.',
      }
    }
    if (inv.status !== 'PENDING') {
      return {
        ok: false,
        code: 'ALREADY_PROCESSED',
        message: 'Lời mời này đã được xử lý hoặc không còn hiệu lực.',
      }
    }

    set((prev) => ({
      invitations: prev.invitations.map((i) =>
        i.id === invitationId ? { ...i, status: 'ACCEPTED' } : i
      ),
      taskCollaborations: prev.taskCollaborations.map((t) =>
        t.invitationId !== invitationId
          ? t
          : {
              ...t,
              status: 'ACTIVE',
              participants: t.participants.map((p) =>
                p.userId === 'user-self' ? { ...p, status: 'ACCEPTED' } : p
              ),
            }
      ),
      habitDuels: prev.habitDuels.map((d) =>
        d.invitationId !== invitationId
          ? d
          : {
              ...d,
              status: d.commonStartDate > DEMO_TODAY_KEY ? 'UPCOMING' : 'ACTIVE',
              participants: [
                d.participants[0].userId === 'user-self'
                  ? { ...d.participants[0], inviteStatus: 'ACCEPTED' }
                  : d.participants[0],
                d.participants[1].userId === 'user-self'
                  ? { ...d.participants[1], inviteStatus: 'ACCEPTED' }
                  : d.participants[1],
              ],
            }
      ),
    }))

    // Trigger Fast Fox Event Overlay ONLY after valid state transition succeeds (1600ms)
    useFoxEventOverlayStore.getState().enqueueEvent({
      eventId: `fox-accept-${invitationId}`,
      kind: 'INVITE_ACCEPTED',
      foxEventName: 'CHALLENGE_ACCEPTED',
      clipId: 'challenge_accept',
      dialogueVi: 'Tuyệt vời! Fox sẵn sàng đồng hành cùng mọi người rồi!',
      contextTitle: inv.previewTitle,
      conversationId: inv.conversationId,
      durationMs: 1600,
    })

    useNotificationsStore.getState().pushNotification({
      id: `notif-acc-${invitationId}`,
      category: 'CHALLENGES',
      eventType: 'ui.collab.accepted',
      isBackendSupportedEvent: false,
      source: 'DEMO',
      title: `Bạn đã chấp nhận “${inv.previewTitle}”`,
      body: 'Trạng thái đã đồng bộ giữa Messenger và Thông báo (DEMO).',
      createdAt: new Date().toISOString(),
      relativeTimeLabel: 'Vừa xong',
      timeGroup: 'TODAY',
      readAt: null,
      invitationId,
      destination: {
        route: inv.conversationId ? `/messages?conv=${inv.conversationId}` : '/work/habits',
        status: 'SUPPORTED',
        label: 'Mở hội thoại',
      },
    })

    return { ok: true }
  },

  declineInvitation: (invitationId, actorUserId = 'user-self') => {
    const state = get()
    const inv = state.invitations.find((i) => i.id === invitationId)
    if (!inv) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy lời mời.' }
    }
    if (inv.inviterId === actorUserId || !inv.inviteeIds.includes(actorUserId)) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ người được mời mới có thể từ chối lời mời này.',
      }
    }
    if (inv.status !== 'PENDING') {
      return {
        ok: false,
        code: 'ALREADY_PROCESSED',
        message: 'Lời mời này đã được xử lý trước đó.',
      }
    }

    set((prev) => ({
      invitations: prev.invitations.map((i) =>
        i.id === invitationId ? { ...i, status: 'DECLINED' } : i
      ),
      taskCollaborations: prev.taskCollaborations.map((t) =>
        t.invitationId !== invitationId
          ? t
          : {
              ...t,
              participants: t.participants.map((p) =>
                p.userId === actorUserId ? { ...p, status: 'DECLINED' } : p
              ),
            }
      ),
      habitDuels: prev.habitDuels.map((d) =>
        d.invitationId !== invitationId
          ? d
          : {
              ...d,
              status: 'DECLINED',
              outcome: 'CANCELLED',
              participants: [
                d.participants[0].userId === actorUserId
                  ? { ...d.participants[0], inviteStatus: 'DECLINED' }
                  : d.participants[0],
                d.participants[1].userId === actorUserId
                  ? { ...d.participants[1], inviteStatus: 'DECLINED' }
                  : d.participants[1],
              ],
            }
      ),
    }))

    return { ok: true }
  },

  cancelInvitation: (invitationId, actorUserId = 'user-self') => {
    const state = get()
    const inv = state.invitations.find((i) => i.id === invitationId)
    if (!inv) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy lời mời.' }
    }
    if (inv.inviterId !== actorUserId) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Chỉ người gửi lời mời mới có thể hủy lời mời này.',
      }
    }
    if (inv.status !== 'PENDING') {
      return {
        ok: false,
        code: 'ALREADY_PROCESSED',
        message: 'Lời mời không còn ở trạng thái chờ để hủy.',
      }
    }

    set((prev) => ({
      invitations: prev.invitations.map((i) =>
        i.id === invitationId ? { ...i, status: 'CANCELLED' } : i
      ),
      taskCollaborations: prev.taskCollaborations.map((t) =>
        t.invitationId === invitationId ? { ...t, status: 'CANCELLED' } : t
      ),
      habitDuels: prev.habitDuels.map((d) =>
        d.invitationId === invitationId ? { ...d, status: 'CANCELLED', outcome: 'CANCELLED' } : d
      ),
    }))

    return { ok: true }
  },

  assignQuestProjectTask: (projectId, taskId, assigneeId, actorUserId = 'user-self') => {
    const project = get().questProjects.find((p) => p.id === projectId)
    if (!project) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Quest Project.' }

    const actor = project.members.find((m) => m.userId === actorUserId && m.membershipStatus === 'ACCEPTED')
    if (!actor || !APPROVER_ROLES.has(actor.role)) {
      return {
        ok: false,
        code: 'ROLE_FORBIDDEN',
        message: 'Chỉ Chủ dự án (OWNER) hoặc Điều phối (MAINTAINER) mới có quyền phân công nhiệm vụ.',
      }
    }

    if (assigneeId) {
      const targetMember = project.members.find(
        (m) => m.userId === assigneeId && m.membershipStatus === 'ACCEPTED' && m.role !== 'VIEWER'
      )
      if (!targetMember) {
        return {
          ok: false,
          code: 'UNAUTHORIZED',
          message: 'Chỉ có thể phân công cho thành viên đang hoạt động (không phải VIEWER).',
        }
      }
    }

    const assigneeName = assigneeId
      ? project.members.find((m) => m.userId === assigneeId)?.displayName ?? 'Thành viên'
      : 'Chưa giao'

    set((state) => ({
      questProjects: state.questProjects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              tasks: p.tasks.map((t) =>
                t.id === taskId ? { ...t, assigneeId, updatedAt: new Date().toISOString() } : t
              ),
              activities: [
                {
                  id: `pa-asg-${Date.now()}`,
                  actorName: actor.displayName,
                  message: `đã phân công nhiệm vụ cho ${assigneeName}.`,
                  timeLabel: 'Vừa xong',
                },
                ...p.activities,
              ],
            }
      ),
    }))

    return { ok: true }
  },

  updateQuestProjectTaskStatus: (projectId, taskId, nextStatus, actorUserId = 'user-self') => {
    const project = get().questProjects.find((p) => p.id === projectId)
    if (!project) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Quest Project.' }

    const actor = project.members.find((m) => m.userId === actorUserId && m.membershipStatus === 'ACCEPTED')
    if (!actor || actor.role === 'VIEWER') {
      return {
        ok: false,
        code: 'ROLE_FORBIDDEN',
        message: 'Tài khoản VIEWER hoặc đã bị thu hồi quyền không thể cập nhật nhiệm vụ.',
      }
    }

    const task = project.tasks.find((t) => t.id === taskId)
    if (!task) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy nhiệm vụ trong dự án.' }

    // CRITICAL MVP RULE: Only OWNER or MAINTAINER may approve REVIEW -> DONE (or mark DONE directly)
    if (nextStatus === 'DONE' && !APPROVER_ROLES.has(actor.role)) {
      return {
        ok: false,
        code: 'ROLE_FORBIDDEN',
        message: 'Chỉ Chủ dự án (OWNER) hoặc Điều phối (MAINTAINER) mới có quyền duyệt REVIEW → DONE.',
      }
    }

    set((state) => ({
      questProjects: state.questProjects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              tasks: p.tasks.map((t) =>
                t.id === taskId
                  ? {
                      ...t,
                      status: nextStatus,
                      approvedByUserId: nextStatus === 'DONE' ? actor.userId : t.approvedByUserId,
                      updatedAt: new Date().toISOString(),
                    }
                  : t
              ),
              activities: [
                {
                  id: `pa-st-${Date.now()}`,
                  actorName: actor.displayName,
                  message: `đã chuyển “${task.title}” sang ${nextStatus}.`,
                  timeLabel: 'Vừa xong',
                },
                ...p.activities,
              ],
            }
      ),
    }))

    return { ok: true }
  },

  createQuestProjectTask: (projectId, params, actorUserId = 'user-self') => {
    const project = get().questProjects.find((p) => p.id === projectId)
    if (!project) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Quest Project.' }
    const actor = project.members.find((m) => m.userId === actorUserId && m.membershipStatus === 'ACCEPTED')
    if (!actor || !APPROVER_ROLES.has(actor.role)) {
      return { ok: false, code: 'ROLE_FORBIDDEN', message: 'Chỉ OWNER hoặc MAINTAINER mới có thể thêm Task.' }
    }
    const trimmed = params.title.trim()
    if (!trimmed) {
      return { ok: false, code: 'INVALID_STATE_TRANSITION', message: 'Vui lòng nhập tiêu đề nhiệm vụ.' }
    }

    const newTask: QuestProjectTask = {
      id: `pt-${Date.now()}-${project.tasks.length + 1}`,
      milestoneId: params.milestoneId,
      title: trimmed,
      assigneeId: params.assigneeId ?? null,
      status: 'TODO',
      dueDate: params.dueDate,
      approvedByUserId: null,
      updatedAt: new Date().toISOString(),
    }

    set((state) => ({
      questProjects: state.questProjects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              tasks: [...p.tasks, newTask],
              activities: [
                {
                  id: `pa-add-${newTask.id}`,
                  actorName: actor.displayName,
                  message: `đã thêm nhiệm vụ “${trimmed}” vào dự án.`,
                  timeLabel: 'Vừa xong',
                },
                ...p.activities,
              ],
            }
      ),
    }))

    return { ok: true, data: newTask }
  },

  revokeQuestProjectMember: (projectId, targetUserId, actorUserId = 'user-self') => {
    const project = get().questProjects.find((p) => p.id === projectId)
    if (!project) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Quest Project.' }
    const actor = project.members.find((m) => m.userId === actorUserId && m.membershipStatus === 'ACCEPTED')
    if (!actor || actor.role !== 'OWNER') {
      return { ok: false, code: 'ROLE_FORBIDDEN', message: 'Chỉ Chủ dự án (OWNER) mới có quyền thu hồi thành viên.' }
    }
    set((state) => ({
      questProjects: state.questProjects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              members: p.members.map((m) =>
                m.userId === targetUserId ? { ...m, membershipStatus: 'REVOKED' } : m
              ),
            }
      ),
    }))
    return { ok: true }
  },

  createHabitDuel: ({
    habitId,
    habitTitle,
    opponentUserId,
    durationDays = 7,
    commonStartDate,
    endDate,
    conversationId,
  }) => {
    if (!VALID_DUEL_DURATIONS.has(durationDays)) {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Habit Duel 1v1 chỉ hỗ trợ thời lượng 7, 14 hoặc 30 ngày.',
      }
    }
    const resolvedEndDate = endDate || addDaysIso(commonStartDate, durationDays)
    if (!habitTitle.trim() || !commonStartDate || resolvedEndDate <= commonStartDate) {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Ngày kết thúc Habit Duel phải sau ngày bắt đầu chung.',
      }
    }
    if (opponentUserId === 'user-self') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Không thể tự thách đấu chính mình.',
      }
    }
    const opponent = useFriendsStore.getState().people.find((p) => p.id === opponentUserId)
    if (!opponent) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy đối thủ.' }
    if (opponent.relation === 'BLOCKED') {
      return {
        ok: false,
        code: 'BLOCKED_USER_FORBIDDEN',
        message: 'Không thể thách đấu người đang bị chặn.',
      }
    }
    if (opponent.relation !== 'FRIEND') {
      return {
        ok: false,
        code: 'FRIEND_REQUIRED',
        message: 'Habit Duel 1v1 chỉ hỗ trợ giữa Bạn bè (thành viên cùng nhóm không tự động là bạn bè).',
      }
    }

    // Reject duplicate active/pending invitation for same pair & habit
    const duplicateDuel = get().habitDuels.find(
      (d) =>
        d.habitId === habitId &&
        (d.status === 'INVITED' ||
          d.status === 'ACCEPTED' ||
          d.status === 'UPCOMING' ||
          d.status === 'ACTIVE') &&
        d.participants.some((p) => p.userId === opponentUserId)
    )
    if (duplicateDuel) {
      return {
        ok: false,
        code: 'DUPLICATE_INVITATION',
        message: `Đã có lời mời hoặc kèo Habit Duel đang mở cho thói quen này với ${opponent.displayName}.`,
      }
    }

    const resolvedDuelConvId =
      conversationId ??
      useMessengerStore.getState().ensureDirectConversation({
        id: opponent.id,
        slug: opponent.slug,
        displayName: opponent.displayName,
        initials: opponent.initials,
        avatarTone: opponent.avatarTone,
        conversationId: opponent.conversationId,
      })

    const duelId = `duel-${Date.now()}-${get().habitDuels.length + 1}`
    const invId = `inv-${duelId}`
    // CRITICAL FE-18J RULE: Invitation NEVER starts the challenge — starts strictly in INVITED!
    const duel: HabitDuel = {
      id: duelId,
      mode: 'HABIT_DUEL',
      habitId,
      habitTitle: habitTitle.trim(),
      durationDays,
      timezone: 'Asia/Ho_Chi_Minh',
      commonStartDate,
      endDate: resolvedEndDate,
      conversationId: resolvedDuelConvId,
      invitationId: invId,
      status: 'INVITED',
      outcome: null,
      participants: [
        {
          userId: 'user-self',
          slug: 'me',
          displayName: 'Bạn',
          initials: 'LQ',
          avatarTone: 'navy',
          inviteStatus: 'ACCEPTED',
          qualifiedDayKeys: [],
          currentConsecutiveDays: 0,
          longestConsecutiveDays: 0,
          lastQualifiedDay: null,
        },
        {
          userId: opponent.id,
          slug: opponent.slug,
          displayName: opponent.displayName,
          initials: opponent.initials,
          avatarTone: opponent.avatarTone,
          inviteStatus: 'PENDING',
          qualifiedDayKeys: [],
          currentConsecutiveDays: 0,
          longestConsecutiveDays: 0,
          lastQualifiedDay: null,
        },
      ],
      dataOrigin: 'DEMO',
    }

    const invitation: CollaborationInvitation = {
      id: invId,
      domainKind: 'HABIT_DUEL',
      targetEntityId: duelId,
      inviterId: 'user-self',
      inviterName: 'Bạn',
      inviteeIds: [opponent.id],
      conversationId: duel.conversationId,
      status: 'PENDING',
      previewTitle: `Habit Duel 1v1: ${habitTitle.trim()}`,
      previewSummary: `${durationDays} ngày (${commonStartDate} → ${resolvedEndDate}) · So chuỗi liên tiếp dài nhất · Không cược Xu.`,
      startAt: commonStartDate,
      endAt: resolvedEndDate,
      createdAt: new Date().toISOString(),
      dataOrigin: 'DEMO',
    }

    set((state) => ({
      habitDuels: [duel, ...state.habitDuels],
      invitations: [invitation, ...state.invitations],
    }))

    if (duel.conversationId) {
      useMessengerStore.getState().appendSocialCardMessage(duel.conversationId, {
        id: `card-${invId}`,
        cardKind: 'HABIT_DUEL_INVITE',
        entityId: duelId,
        invitationId: invId,
        title: invitation.previewTitle,
        subtitle: invitation.previewSummary,
        badge: `Habit Duel 1v1 · ${durationDays} ngày · DEMO`,
        targetRoute: `/messages?conv=${duel.conversationId}`,
        dataOrigin: 'DEMO',
      })
    }

    useNotificationsStore.getState().pushNotification({
      id: `notif-duel-inv-${duelId}`,
      category: 'CHALLENGES',
      eventType: 'ui.habit_duel.invited',
      isBackendSupportedEvent: false,
      source: 'DEMO',
      title: `Đã gửi lời mời Habit Duel “${habitTitle.trim()}”`,
      body: `${durationDays} ngày cùng ${opponent.displayName} (${commonStartDate} → ${resolvedEndDate}) · DEMO.`,
      createdAt: new Date().toISOString(),
      relativeTimeLabel: 'Vừa xong',
      timeGroup: 'TODAY',
      readAt: null,
      invitationId: invId,
      destination: {
        route: duel.conversationId ? `/messages?conv=${duel.conversationId}` : '/work/habits',
        status: 'SUPPORTED',
        label: 'Mở hội thoại',
      },
    })

    return { ok: true, data: duel }
  },

  startHabitDuel: (duelId, currentDayKey = DEMO_TODAY_KEY) => {
    const duel = get().habitDuels.find((d) => d.id === duelId)
    if (!duel) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Habit Duel.' }
    if (duel.status !== 'UPCOMING' && duel.status !== 'ACCEPTED') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Chỉ Habit Duel đã được chấp nhận (ACCEPTED/UPCOMING) mới có thể bắt đầu.',
      }
    }
    if (
      duel.participants.some((p) => p.inviteStatus !== 'ACCEPTED') ||
      currentDayKey < duel.commonStartDate
    ) {
      return {
        ok: false,
        code: 'BEFORE_COMMON_START_DATE',
        message: `Chưa đến ngày bắt đầu chung (${duel.commonStartDate}) hoặc chưa đủ 2 người chấp nhận.`,
      }
    }

    set((state) => ({
      habitDuels: state.habitDuels.map((d) => (d.id === duelId ? { ...d, status: 'ACTIVE' } : d)),
    }))

    useFoxEventOverlayStore.getState().enqueueEvent({
      eventId: `fox-duel-start-${duelId}`,
      kind: 'DUEL_STARTED',
      foxEventName: 'CHALLENGE_STARTED',
      clipId: 'challenge_start',
      dialogueVi: '3 · 2 · 1 — Habit Duel chính thức bắt đầu! Giữ chuỗi thật đều nhé!',
      contextTitle: duel.habitTitle,
      conversationId: duel.conversationId,
      durationMs: 1800,
    })

    useNotificationsStore.getState().pushNotification({
      id: `notif-duel-start-${duelId}`,
      category: 'CHALLENGES',
      eventType: 'ui.habit_duel.started',
      isBackendSupportedEvent: false,
      source: 'DEMO',
      title: `Habit Duel “${duel.habitTitle}” đã bắt đầu!`,
      body: `Ghi nhận check-in đều đặn từ ${duel.commonStartDate} → ${duel.endDate} (DEMO).`,
      createdAt: new Date().toISOString(),
      relativeTimeLabel: 'Vừa xong',
      timeGroup: 'TODAY',
      readAt: null,
      destination: {
        route: duel.conversationId ? `/messages?conv=${duel.conversationId}` : '/work/habits',
        status: 'SUPPORTED',
        label: 'Mở hội thoại',
      },
    })

    return { ok: true }
  },

  cancelHabitDuel: (duelId) => {
    const duel = get().habitDuels.find((d) => d.id === duelId)
    if (!duel) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Habit Duel.' }
    if (
      duel.status === 'COMPLETED' ||
      duel.status === 'CANCELLED' ||
      duel.status === 'DECLINED' ||
      duel.status === 'EXPIRED'
    ) {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Không thể hủy Habit Duel đã kết thúc hoặc đã đóng.',
      }
    }
    set((state) => ({
      habitDuels: state.habitDuels.map((d) =>
        d.id === duelId ? { ...d, status: 'CANCELLED', outcome: 'CANCELLED' } : d
      ),
      invitations: state.invitations.map((i) =>
        i.id === duel.invitationId && i.status === 'PENDING' ? { ...i, status: 'CANCELLED' } : i
      ),
    }))
    return { ok: true }
  },

  expireHabitDuelInvitation: (duelId) => {
    const duel = get().habitDuels.find((d) => d.id === duelId)
    if (!duel) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Habit Duel.' }
    if (duel.status !== 'INVITED') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Chỉ lời mời đang chờ (INVITED) mới có thể hết hạn.',
      }
    }
    set((state) => ({
      habitDuels: state.habitDuels.map((d) =>
        d.id === duelId ? { ...d, status: 'EXPIRED', outcome: 'CANCELLED' } : d
      ),
      invitations: state.invitations.map((i) =>
        i.id === duel.invitationId ? { ...i, status: 'EXPIRED' } : i
      ),
    }))
    return { ok: true }
  },

  recordHabitDuelDay: (duelId, { userId = 'user-self', dayKey }) => {
    const duel = get().habitDuels.find((d) => d.id === duelId)
    if (!duel) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Habit Duel.' }
    if (duel.status !== 'ACTIVE') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Habit Duel chưa bắt đầu hoặc đã kết thúc.',
      }
    }
    // Strictly count check-ins ONLY within [commonStartDate, endDate]
    if (dayKey < duel.commonStartDate || dayKey > duel.endDate) {
      return {
        ok: false,
        code: 'BEFORE_COMMON_START_DATE',
        message: `Chỉ tính các ngày trong khoảng ${duel.commonStartDate} → ${duel.endDate}.`,
      }
    }
    const participant = duel.participants.find((p) => p.userId === userId)
    if (!participant) return { ok: false, code: 'UNAUTHORIZED', message: 'Không thuộc Habit Duel này.' }
    if (participant.qualifiedDayKeys.includes(dayKey)) {
      return {
        ok: false,
        code: 'ALREADY_QUALIFIED_TODAY',
        message: `Ngày ${dayKey} đã được ghi nhận trong Habit Duel rồi.`,
      }
    }

    const updateParticipant = (p: HabitDuel['participants'][0]): HabitDuel['participants'][0] => {
      if (p.userId !== userId) return p
      const nextCurrent =
        p.lastQualifiedDay && dayDiffIso(p.lastQualifiedDay, dayKey) === 1
          ? p.currentConsecutiveDays + 1
          : 1
      const nextLongest = Math.max(p.longestConsecutiveDays, nextCurrent)
      return {
        ...p,
        qualifiedDayKeys: [...p.qualifiedDayKeys, dayKey],
        currentConsecutiveDays: nextCurrent,
        longestConsecutiveDays: nextLongest,
        lastQualifiedDay: dayKey,
      }
    }

    set((state) => ({
      habitDuels: state.habitDuels.map((d) =>
        d.id !== duelId
          ? d
          : {
              ...d,
              participants: [
                updateParticipant(d.participants[0]),
                updateParticipant(d.participants[1]),
              ],
            }
      ),
    }))

    return { ok: true }
  },

  markHabitDuelMissedDay: (duelId, userId = 'user-self') => {
    const duel = get().habitDuels.find((d) => d.id === duelId)
    if (!duel) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Habit Duel.' }
    if (duel.status !== 'ACTIVE') {
      return { ok: false, code: 'INVALID_STATE_TRANSITION', message: 'Habit Duel không đang diễn ra.' }
    }
    set((state) => ({
      habitDuels: state.habitDuels.map((d) =>
        d.id !== duelId
          ? d
          : {
              ...d,
              participants: [
                d.participants[0].userId === userId
                  ? { ...d.participants[0], currentConsecutiveDays: 0 }
                  : d.participants[0],
                d.participants[1].userId === userId
                  ? { ...d.participants[1], currentConsecutiveDays: 0 }
                  : d.participants[1],
              ],
            }
      ),
    }))
    return { ok: true }
  },

  finalizeHabitDuel: (duelId, currentDayKey = '2026-12-02') => {
    const duel = get().habitDuels.find((d) => d.id === duelId)
    if (!duel) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Habit Duel.' }
    if (duel.status === 'COMPLETED') {
      return {
        ok: false,
        code: 'ALREADY_PROCESSED',
        message: 'Kết quả Habit Duel đã chốt — không thể thay đổi.',
      }
    }
    if (duel.status !== 'ACTIVE') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Habit Duel không ở trạng thái đang diễn ra.',
      }
    }
    // CRITICAL FE-18J RULE: Never finalize early before endDate!
    if (currentDayKey < duel.endDate) {
      return {
        ok: false,
        code: 'DUEL_NOT_ENDED_YET',
        message: `Chưa đến ngày kết thúc (${duel.endDate}) — không thể chốt sớm dựa trên người dẫn đầu hiện tại.`,
      }
    }

    const self = duel.participants.find((p) => p.userId === 'user-self') ?? duel.participants[0]
    const opp = duel.participants.find((p) => p.userId !== self.userId) ?? duel.participants[1]
    // CRITICAL FE-18J RULE: Higher longestConsecutiveDays wins; equal => DRAW!
    const selfLongest = self.longestConsecutiveDays
    const oppLongest = opp.longestConsecutiveDays

    const outcome: HabitDuelOutcome =
      selfLongest > oppLongest ? 'WIN' : selfLongest < oppLongest ? 'LOSE' : 'DRAW'

    set((state) => ({
      habitDuels: state.habitDuels.map((d) =>
        d.id === duelId ? { ...d, status: 'COMPLETED', outcome } : d
      ),
    }))

    // Trigger verified Fox V2 result clip (1800ms)
    useFoxEventOverlayStore.getState().enqueueEvent({
      eventId: `fox-duel-res-${duelId}`,
      kind: 'DUEL_RESULT',
      foxEventName:
        outcome === 'WIN'
          ? 'CHALLENGE_WON'
          : outcome === 'DRAW'
            ? 'CHALLENGE_DRAW'
            : 'CHALLENGE_LOST',
      clipId:
        outcome === 'WIN'
          ? 'challenge_win'
          : outcome === 'DRAW'
            ? 'challenge_draw'
            : 'challenge_lose',
      dialogueVi:
        outcome === 'WIN'
          ? `Chúc mừng! Bạn thắng Habit Duel với chuỗi dài nhất ${selfLongest} ngày!`
          : outcome === 'DRAW'
            ? `Hòa ngang tài (${selfLongest} – ${oppLongest} ngày liên tiếp)! Cả hai đều xuất sắc!`
            : `Nỗ lực rất đáng tự hào (${selfLongest} – ${oppLongest} ngày)! Hẹn kèo sau cùng Fox nhé!`,
      contextTitle: duel.habitTitle,
      conversationId: duel.conversationId,
      durationMs: 1800,
    })

    useNotificationsStore.getState().pushNotification({
      id: `notif-duel-done-${duelId}`,
      category: 'CHALLENGES',
      eventType: 'challenge.completed',
      isBackendSupportedEvent: true,
      source: 'DEMO',
      title: `Habit Duel “${duel.habitTitle}” đã kết thúc`,
      body:
        outcome === 'DRAW'
          ? `Kết quả Hòa (${selfLongest} – ${oppLongest} ngày liên tiếp) · DEMO.`
          : `Chuỗi dài nhất: Bạn ${selfLongest} ngày vs ${opp.displayName} ${oppLongest} ngày · DEMO.`,
      createdAt: new Date().toISOString(),
      relativeTimeLabel: 'Vừa xong',
      timeGroup: 'TODAY',
      readAt: null,
      destination: {
        route: duel.conversationId ? `/messages?conv=${duel.conversationId}` : '/work/habits',
        status: 'SUPPORTED',
        label: 'Xem kết quả',
      },
    })

    if (duel.conversationId) {
      useMessengerStore.getState().appendSocialCardMessage(duel.conversationId, {
        id: `card-duel-res-${duelId}`,
        cardKind: 'DUEL_RESULT',
        entityId: duelId,
        title: `Tổng kết Habit Duel: ${duel.habitTitle}`,
        subtitle:
          outcome === 'DRAW'
            ? `Hòa ngang tài (Chuỗi dài nhất ${selfLongest} – ${oppLongest} ngày) · Không cược Xu.`
            : outcome === 'WIN'
              ? `Bạn chiến thắng (Chuỗi dài nhất ${selfLongest} – ${oppLongest} ngày) · Cả hai đều tuyệt vời!`
              : `${opp.displayName} dẫn trước (Chuỗi dài nhất ${oppLongest} – ${selfLongest} ngày) · Hẹn kèo sau nhé!`,
        badge: outcome === 'DRAW' ? 'Hòa (DRAW) · DEMO' : 'Tổng kết Duel · DEMO',
        targetRoute: `/messages?conv=${duel.conversationId}`,
        dataOrigin: 'DEMO',
      })
    }

    return { ok: true, data: outcome }
  },

  shareCompletedActivity: ({
    sourceActivityId,
    sourceType,
    publicSummaryTitle,
    conversationId,
    activityCompleted,
    ownerUserId = 'user-self',
    businessDayKey = DEMO_TODAY_KEY,
    isForwardedReference = false,
    isWithinValidTimePolicy = true,
    verificationStatus = 'LOCAL_DEMO_SIMULATED',
  }) => {
    // FE-18K RULE: Social Streak qualification source is TASK ONLY!
    // Rejects Habit check-ins, Quest completions, ordinary messages, and forwarded references.
    if (sourceType !== 'TASK') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Chuỗi đồng hành (Social Streak) chỉ tính khi chia sẻ Nhiệm vụ (TASK) đã hoàn thành.',
      }
    }
    if (isForwardedReference) {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Tin nhắn chuyển tiếp / tham chiếu lại không được tính cho Chuỗi đồng hành.',
      }
    }
    if (!isWithinValidTimePolicy) {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Nhiệm vụ hoàn thành ngoài khung thời gian hợp lệ không được tính cho Chuỗi đồng hành.',
      }
    }
    // CRITICAL RULE: Only completed activities may qualify; uncompleted rejected!
    if (!activityCompleted) {
      return {
        ok: false,
        code: 'ACTIVITY_NOT_COMPLETED',
        message: 'Chỉ nhiệm vụ đã hoàn thành mới có thể chia sẻ để tính Chuỗi đồng hành.',
      }
    }

    const streak = get().socialStreaks.find((s) => s.conversationId === conversationId)
    if (!streak) {
      return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy Chuỗi đồng hành cho hội thoại này.' }
    }
    if (!streak.activeEligibleMemberIds.includes(ownerUserId)) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Người gửi không thuộc danh sách thành viên hợp lệ của hội thoại này.',
      }
    }

    const existingDay = streak.dailyHistory.find((d) => d.businessDayKey === businessDayKey)
    const alreadyQualifiedToday = existingDay?.qualifiedMemberIds.includes(ownerUserId) ?? false

    const people = useFriendsStore.getState().people
    const ownerDisplayName =
      ownerUserId === 'user-self'
        ? 'Bạn'
        : people.find((p) => p.id === ownerUserId)?.displayName ?? 'Thành viên'

    const eventId = `sce-${conversationId}-${ownerUserId}-${businessDayKey}-${sourceActivityId}`
    const idempotencyKey = `${conversationId}:${ownerUserId}:${businessDayKey}:${sourceActivityId}`
    const event: SharedCompletedActivityEvent = {
      eventId,
      idempotencyKey,
      sourceActivityId,
      sourceType,
      ownerUserId,
      ownerDisplayName,
      conversationId,
      activityCompleted: true,
      verificationStatus,
      businessDayKey,
      timezone: 'Asia/Ho_Chi_Minh',
      visibility: 'CONVERSATION_MEMBERS_ONLY',
      publicSummaryTitle: publicSummaryTitle.trim(),
      createdAt: new Date().toISOString(),
    }

    // Repeated sharing on the same day MUST NOT inflate unique-member count or streak.days!
    if (alreadyQualifiedToday) {
      return {
        ok: false,
        code: 'ALREADY_QUALIFIED_TODAY',
        message: `${ownerDisplayName} đã đóng góp cho chuỗi ngày ${businessDayKey} rồi — chia sẻ thêm không cộng trùng.`,
      }
    }

    const requiredCount = computeRequiredSocialStreakMembers(
      streak.kind,
      streak.activeEligibleMemberIds.length
    )
    const prevQualified = existingDay?.qualifiedMemberIds ?? []
    const nextQualified = [...prevQualified, ownerUserId]
    const wasMaintained = existingDay?.maintained ?? false
    const nowMaintained = nextQualified.length >= requiredCount
    const justMaintainedToday = !wasMaintained && nowMaintained
    const nextDays = justMaintainedToday ? streak.currentDays + 1 : streak.currentDays

    set((state) => ({
      sharedCompletedEvents: [event, ...state.sharedCompletedEvents],
      socialStreaks: state.socialStreaks.map((s) => {
        if (s.id !== streak.id) return s
        const updatedRecord = {
          businessDayKey,
          eligibleMemberIds: [...s.activeEligibleMemberIds],
          requiredCount,
          qualifiedMemberIds: nextQualified,
          maintained: nowMaintained,
        }
        const nextHistory = existingDay
          ? s.dailyHistory.map((d) => (d.businessDayKey === businessDayKey ? updatedRecord : d))
          : [...s.dailyHistory, updatedRecord]

        return {
          ...s,
          currentDays: nextDays,
          longestDays: Math.max(s.longestDays, nextDays),
          state: nowMaintained ? 'MAINTAINED_TODAY' : s.state,
          dailyHistory: nextHistory,
        }
      }),
    }))

    // Append distinct SHARED_COMPLETED_ACTIVITY card into Messenger (honest simulated label in DEMO)
    useMessengerStore.getState().appendSocialCardMessage(conversationId, {
      id: `card-${eventId}`,
      cardKind: 'SHARED_COMPLETED_ACTIVITY',
      entityId: sourceActivityId,
      eventId,
      title: publicSummaryTitle.trim(),
      subtitle: `${ownerDisplayName} vừa chia sẻ ${sourceType} hoàn thành (${nextQualified.length}/${requiredCount} người hôm nay).`,
      badge:
        verificationStatus === 'SERVER_VERIFIED'
          ? 'Đã xác minh máy chủ'
          : 'Mô phỏng cục bộ · Chưa xác minh máy chủ',
      dataOrigin: verificationStatus === 'SERVER_VERIFIED' ? 'VERIFIED' : 'DEMO',
    })

    // Trigger Fast Fox Event Overlay ONLY when streak transitions to maintained today (1800ms)
    if (justMaintainedToday) {
      useFoxEventOverlayStore.getState().enqueueEvent({
        eventId: `fox-streak-ok-${streak.id}-${businessDayKey}`,
        kind: 'STREAK_MAINTAINED',
        foxEventName: streak.kind === 'GROUP' ? 'GROUP_STREAK_ACTIVE' : 'STREAK_UPDATED',
        clipId: streak.kind === 'GROUP' ? 'group_streak_active' : 'streak_active',
        dialogueVi:
          streak.kind === 'GROUP'
            ? `Cả nhóm vừa giữ vững chuỗi ${nextDays} ngày (${nextQualified.length}/${streak.activeEligibleMemberIds.length} thành viên)!`
            : `Ngọn lửa Duo ngày ${nextDays} đã bùng cháy (2/2 thành viên)!`,
        contextTitle: streak.title,
        conversationId,
        durationMs: 1800,
      })

      useNotificationsStore.getState().pushNotification({
        id: `notif-sstreak-ok-${streak.id}-${businessDayKey}`,
        category: 'FOX_STREAK',
        eventType: 'ui.social_streak.maintained',
        isBackendSupportedEvent: false,
        source: 'DEMO',
        title: `Đã giữ vững ${streak.title} (${nextDays} ngày)`,
        body: `Đạt ${nextQualified.length}/${requiredCount} thành viên chia sẻ hoàn thành ngày ${businessDayKey} (Mô phỏng cục bộ).`,
        createdAt: new Date().toISOString(),
        relativeTimeLabel: 'Vừa xong',
        timeGroup: 'TODAY',
        readAt: null,
        destination: {
          route: `/messages?conv=${conversationId}`,
          status: 'SUPPORTED',
          label: 'Mở hội thoại',
        },
      })
    }

    return { ok: true, data: { event, streakMaintainedToday: nowMaintained } }
  },

  evaluateMissedSocialStreakDay: (conversationId, missedDayKey) => {
    const streak = get().socialStreaks.find((s) => s.conversationId === conversationId)
    if (!streak) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy chuỗi.' }
    if (streak.state === 'BROKEN' || streak.state === 'NEUTRAL') {
      return {
        ok: false,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Chuỗi đã ở trạng thái tạm ngắt hoặc trung tính — không phát lại sự kiện mất chuỗi.',
      }
    }
    const dayRec = streak.dailyHistory.find((d) => d.businessDayKey === missedDayKey)
    if (dayRec?.maintained) {
      return { ok: false, code: 'INVALID_STATE_TRANSITION', message: 'Ngày này đã đạt đủ điều kiện chuỗi.' }
    }

    set((state) => ({
      socialStreaks: state.socialStreaks.map((s) =>
        s.id !== streak.id ? s : { ...s, currentDays: 0, state: 'BROKEN' }
      ),
    }))

    // Fast Fox Event Overlay (2000ms) for Streak Lost
    useFoxEventOverlayStore.getState().enqueueEvent({
      eventId: `fox-streak-lost-${streak.id}-${missedDayKey}`,
      kind: 'STREAK_LOST',
      foxEventName: streak.kind === 'GROUP' ? 'GROUP_STREAK_LOST' : 'STREAK_LOST',
      clipId: streak.kind === 'GROUP' ? 'group_streak_lost' : 'streak_lost',
      dialogueVi:
        streak.kind === 'GROUP'
          ? 'Chuỗi nhóm tạm nghỉ một nhịp — cả đội cùng bắt đầu lại hôm nay nhé!'
          : 'Ngọn lửa Duo vừa tạm tắt — cùng Fox thắp lại từ Ngày 1 nhé!',
      contextTitle: streak.title,
      conversationId,
      durationMs: 2000,
    })

    return { ok: true }
  },

  updateSocialStreakMembership: (conversationId, nextEligibleMemberIds) => {
    const streak = get().socialStreaks.find((s) => s.conversationId === conversationId)
    if (!streak) return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy chuỗi.' }
    // Updating membership NEVER rewrites past dailyHistory records!
    set((state) => ({
      socialStreaks: state.socialStreaks.map((s) =>
        s.id !== streak.id
          ? s
          : {
              ...s,
              activeEligibleMemberIds: [...nextEligibleMemberIds],
              state: nextEligibleMemberIds.length < 2 ? 'NEUTRAL' : s.state,
            }
      ),
    }))
    return { ok: true }
  },

  resetDemoState: () => set(cloneState()),
}))
