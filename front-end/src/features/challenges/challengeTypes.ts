import type { FriendAvatarTone } from '@/stores/friendsStore'

/**
 * UI-FACING DEMO MODELS FOR FE-18C / FE-18E.
 * Backend integration (/api/v1/duos & /api/v1/challenges) will map onto these shapes later.
 * Never fabricates Coin wagering or authoritative XP/Coin rewards.
 */

export type ChallengeMode = 'COOP_DUO' | 'COMPETITIVE_DUO' | 'GROUP'

/**
 * Explicit activity source selection for UI clarity (FE-18E).
 * PREVIEW ONLY until Backend ChallengeProgressEvent pipeline exists.
 * Selecting a source does NOT create a linked Task/Habit/Quest in the Frontend.
 */
export type ChallengeActivitySource = 'TASK' | 'HABIT' | 'QUEST'

/**
 * Aligned with Backend Prisma enums:
 * - ChallengeStatus: UPCOMING | ACTIVE | COMPLETED | CANCELLED
 * - DuoStatus: PENDING | ACTIVE | COMPLETED | DISBANDED
 * UI-only aliases (explicitly mapped):
 * - PENDING_INVITE: viewer has ChallengeMemberStatus=INVITED or DuoStatus=PENDING
 * - FAILED / EXPIRED: UI display aliases for expired invites or unmet goal outcomes
 */
export type ChallengeStatus =
  | 'PENDING_INVITE'
  | 'UPCOMING'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED'

export type ChallengeOutcome = 'WIN' | 'LOSE' | 'DRAW' | 'TEAM_COMPLETED' | 'CANCELLED' | null

export type ChallengeConditionType = 'TASK_COUNT' | 'FOCUS_MINUTES' | 'STREAK_DAYS'

export type StreakVisualState =
  | 'NOT_STARTED'
  | 'ACTIVE'
  | 'MAINTAINED_TODAY'
  | 'AT_RISK'
  | 'BROKEN'
  | 'MILESTONE_REACHED'

export type ChallengeViewerMembership = 'ACTIVE' | 'INVITED' | 'DECLINED' | 'LEFT' | 'REVOKED'

export type ChallengeNetworkMode = 'ready' | 'loading' | 'error' | 'offline'

export type ChallengeActionErrorCode =
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'INVALID_STATE_TRANSITION'
  | 'ALREADY_ACCEPTED'
  | 'ALREADY_INVITED'
  | 'CANNOT_CANCEL_COMPLETED'
  | 'CANNOT_UPDATE_FINALIZED'
  | 'START_CONDITIONS_NOT_MET'
  | 'DUO_REQUIRES_FRIEND'
  | 'BLOCKED_USER_FORBIDDEN'
  | 'DUPLICATE_DUO_INVITE'
  | 'DUPLICATE_PARTICIPANT'
  | 'INSUFFICIENT_PARTICIPANTS'
  | 'INVALID_TITLE'
  | 'INVALID_DATE_RANGE'
  | 'ALREADY_QUALIFIED_TODAY'

export type ChallengeActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; code: ChallengeActionErrorCode; message: string }

export interface ChallengeParticipant {
  userId: string
  slug: string
  displayName: string
  initials: string
  avatarTone: FriendAvatarTone
  role: 'ORGANIZER' | 'MEMBER'
  inviteStatus: 'ACCEPTED' | 'PENDING' | 'DECLINED' | 'LEFT'
  /** Aggregate numeric progress only — NEVER private Task/Quest titles. */
  currentValue: number
  targetValue: number
  qualifiedToday: boolean
  /** Business-day keys (YYYY-MM-DD in Asia/Ho_Chi_Minh) already qualified by this member */
  qualifiedDayKeys: string[]
  lastQualifiedLabel?: string
  /** Only populated if the participant explicitly consented to share a summary caption. */
  explicitlySharedCaption?: string
}

export interface ChallengeStreakInfo {
  days: number
  bestDays: number
  state: StreakVisualState
  /** Demo timezone per FE-18B/C/E provisional preview spec */
  timezone: 'Asia/Ho_Chi_Minh'
  /** Business-day keys already evaluated & counted toward streak.days (idempotency guard) */
  evaluatedDayKeys: string[]
  /** True for Group Streak previews where no finalized Backend rule exists yet */
  isProvisional: boolean
  provisionalRulesNote: string
  /** Explicitly disabled per FE-18B/C/E: no Group Streak Freeze or recovery */
  freezeSupported: false
  recoverySupported: false
}

export interface ChallengeActivityItem {
  id: string
  actorName: string
  /** Aggregate milestone text only — never leaks private task names or private proof media */
  message: string
  timeLabel: string
  kind: 'MILESTONE' | 'QUALIFIED' | 'JOINED' | 'STREAK' | 'RESULT'
}

export interface ChallengeItem {
  id: string
  mode: ChallengeMode
  activitySource: ChallengeActivitySource
  title: string
  description: string
  status: ChallengeStatus
  outcome: ChallengeOutcome
  conditionType: ChallengeConditionType
  targetValue: number
  unitLabel: string
  startAt: string
  endAt: string
  durationDays: number
  daysRemainingLabel: string
  /** Optional Messenger conversation link — one conversation may link to multiple challenges */
  conversationId?: string
  groupName?: string
  inviterId: string
  inviterName: string
  isViewerOrganizer: boolean
  viewerMembership: ChallengeViewerMembership
  participants: ChallengeParticipant[]
  streak: ChallengeStreakInfo
  activities: ChallengeActivityItem[]
  /** Strictly Backend-authoritative placeholder; zero client-fabricated XP/Coins */
  rewardNote: string
  source: 'DEMO'
}

export interface CreateChallengeDraft {
  mode: ChallengeMode
  activitySource?: ChallengeActivitySource
  participantUserIds: string[]
  conversationId?: string
  groupName?: string
  title: string
  description: string
  conditionType: ChallengeConditionType
  targetValue: number
  startAt: string
  endAt: string
}

export const ACTIVITY_SOURCE_META: Record<
  ChallengeActivitySource,
  {
    label: string
    badge: string
    previewNote: string
    backendStatus: 'PREVIEW_ONLY'
    defaultCondition: ChallengeConditionType
  }
> = {
  TASK: {
    label: 'Nhiệm vụ (Task)',
    badge: 'Task · Preview',
    previewNote:
      'Xem trước cục bộ (PREVIEW ONLY): Chọn nguồn Task không tự tạo nhiệm vụ mới; tiến độ thật sẽ đồng bộ qua Backend ChallengeProgressEvent.',
    backendStatus: 'PREVIEW_ONLY',
    defaultCondition: 'TASK_COUNT',
  },
  HABIT: {
    label: 'Thói quen (Habit)',
    badge: 'Habit · Preview',
    previewNote:
      'Xem trước cục bộ (PREVIEW ONLY): Mỗi thành viên điểm danh tối đa 1 lần/ngày theo múi giờ Asia/Ho_Chi_Minh; không tự tạo Habit mới.',
    backendStatus: 'PREVIEW_ONLY',
    defaultCondition: 'STREAK_DAYS',
  },
  QUEST: {
    label: 'Quest / Tập trung',
    badge: 'Quest · Preview',
    previewNote:
      'Xem trước cục bộ (PREVIEW ONLY): Ghi nhận tổng số phút/phiên tập trung ẩn danh; không tự tạo Quest hay lộ tên Quest riêng tư.',
    backendStatus: 'PREVIEW_ONLY',
    defaultCondition: 'FOCUS_MINUTES',
  },
}

export const CONDITION_TYPE_META: Record<
  ChallengeConditionType,
  { label: string; unitLabel: string; defaultTarget: number; helper: string }
> = {
  TASK_COUNT: {
    label: 'Hoàn thành số nhiệm vụ',
    unitLabel: 'nhiệm vụ',
    defaultTarget: 10,
    helper: 'Chỉ đếm tổng số nhiệm vụ hoàn thành — không hiển thị tên nhiệm vụ riêng tư.',
  },
  FOCUS_MINUTES: {
    label: 'Phút tập trung',
    unitLabel: 'phút',
    defaultTarget: 180,
    helper: 'Tính theo tổng số phút tập trung hợp lệ mỗi ngày.',
  },
  STREAK_DAYS: {
    label: 'Số ngày duy trì',
    unitLabel: 'ngày',
    defaultTarget: 7,
    helper: 'Mỗi thành viên cần 1 hoạt động hợp lệ mỗi ngày (Asia/Ho_Chi_Minh).',
  },
}

export const DEMO_BUSINESS_TIMEZONE = 'Asia/Ho_Chi_Minh' as const

export const PROVISIONAL_GROUP_STREAK_RULES_SUMMARY =
  'PRODUCT RULE — PROVISIONAL (Xem trước UI): Mỗi thành viên 1 hoạt động hợp lệ/ngày (Asia/Ho_Chi_Minh); thành viên mới hoặc người rời nhóm không làm thay đổi lịch sử cũ; không hỗ trợ Đóng băng hay Khôi phục chuỗi nhóm.'

export const BACKEND_REWARD_PLACEHOLDER =
  'Phần thưởng XP/Xu sẽ đồng bộ từ máy chủ Backend sau khi hoàn tất tích hợp — không có cơ chế cược Xu hay trừ phạt.'

/**
 * Formats a Date into YYYY-MM-DD in Asia/Ho_Chi_Minh (demo business day boundary).
 */
export function formatDemoBusinessDayKey(
  date: Date = new Date('2026-11-28T12:00:00+07:00'),
  timeZone: string = DEMO_BUSINESS_TIMEZONE
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const m = parts.find((p) => p.type === 'month')?.value ?? '11'
  const d = parts.find((p) => p.type === 'day')?.value ?? '28'
  return `${y}-${m}-${d}`
}
