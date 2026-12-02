import type { ChallengeFoxClipId } from '@/features/challenges/challengeFoxBridge'
import type { FoxEventName } from '@/mascot/FoxEventMap'
import type { FriendAvatarTone } from '@/stores/friendsStore'

/**
 * FE-18H v2 — Shared Domain Models for Social Collaboration,
 * Jira-Like Shared Quest Project, Habit Duel, Verified Activity Sharing,
 * Social Streak (Duo 2/2 & Group ceil(N/2)), and Fast Fox Event Overlay.
 *
 * Explicit data origin separation:
 * - VERIFIED: Confirmed from live Backend API
 * - DEMO: Local frontend preview state (never claims server verification or real rewards)
 * - BACKEND_PENDING: Capability awaiting Backend contract & persistence
 */
export type DataOrigin = 'VERIFIED' | 'DEMO' | 'BACKEND_PENDING'

export type InvitationDomainKind =
  | 'TASK_COLLAB'
  | 'QUEST_PROJECT'
  | 'HABIT_DUEL'
  | 'DUO_STREAK'
  | 'GROUP_STREAK'

export type CollaborationInvitationStatus =
  | 'DRAFT'
  | 'SENT'
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'EXPIRED'

export interface CollaborationInvitation {
  id: string
  domainKind: InvitationDomainKind
  targetEntityId: string
  inviterId: string
  inviterName: string
  inviteeIds: string[]
  conversationId?: string
  status: CollaborationInvitationStatus
  previewTitle: string
  previewSummary: string
  startAt: string
  endAt?: string
  createdAt: string
  dataOrigin: DataOrigin
}

export interface TaskCollabParticipant {
  userId: string
  slug: string
  displayName: string
  initials: string
  avatarTone: FriendAvatarTone
  role: 'OWNER' | 'COLLABORATOR'
  status: 'ACCEPTED' | 'PENDING' | 'DECLINED' | 'LEFT'
  completed: boolean
}

export interface TaskCollaboration {
  id: string
  sourceTaskId: string
  mode: 'DUO' | 'GROUP'
  title: string
  ownerId: string
  conversationId?: string
  invitationId: string
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
  participants: TaskCollabParticipant[]
  /** Private task notes & proof photos are NEVER exposed in collaboration projections */
  proofVisibility: 'PRIVATE'
  createdAt: string
  dataOrigin: DataOrigin
}

export type QuestProjectRole = 'OWNER' | 'MAINTAINER' | 'MEMBER' | 'VIEWER'
export type QuestProjectTaskStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE'

export interface QuestProjectMember {
  userId: string
  slug: string
  displayName: string
  initials: string
  avatarTone: FriendAvatarTone
  role: QuestProjectRole
  membershipStatus: 'ACCEPTED' | 'PENDING' | 'DECLINED' | 'REVOKED'
  isFriend: boolean
}

export interface QuestProjectMilestone {
  id: string
  title: string
  position: number
  dueDate?: string
}

export interface QuestProjectTask {
  id: string
  milestoneId: string
  title: string
  assigneeId: string | null
  status: QuestProjectTaskStatus
  dueDate?: string
  approvedByUserId?: string | null
  updatedAt: string
}

export interface QuestProjectActivity {
  id: string
  actorName: string
  message: string
  timeLabel: string
}

export interface QuestProject {
  id: string
  linkedGoalId?: string
  title: string
  description: string
  conversationId?: string
  members: QuestProjectMember[]
  milestones: QuestProjectMilestone[]
  tasks: QuestProjectTask[]
  activities: QuestProjectActivity[]
  dataOrigin: DataOrigin
}

export type HabitDuelDurationDays = 7 | 14 | 30

export type HabitDuelStatus =
  | 'INVITED'
  | 'ACCEPTED'
  | 'UPCOMING'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'EXPIRED'

export type HabitDuelOutcome = 'WIN' | 'LOSE' | 'DRAW' | 'CANCELLED' | null

export interface HabitDuelParticipant {
  userId: string
  slug: string
  displayName: string
  initials: string
  avatarTone: FriendAvatarTone
  inviteStatus: 'ACCEPTED' | 'PENDING' | 'DECLINED'
  /** Qualifying habit day keys (YYYY-MM-DD in Asia/Ho_Chi_Minh) STRICTLY within [commonStartDate, endDate] */
  qualifiedDayKeys: string[]
  currentConsecutiveDays: number
  longestConsecutiveDays: number
  lastQualifiedDay: string | null
}

export interface HabitDuel {
  id: string
  mode: 'HABIT_DUEL'
  habitId: string
  habitTitle: string
  durationDays: HabitDuelDurationDays
  timezone: 'Asia/Ho_Chi_Minh'
  commonStartDate: string
  endDate: string
  conversationId?: string
  invitationId: string
  status: HabitDuelStatus
  outcome: HabitDuelOutcome
  participants: [HabitDuelParticipant, HabitDuelParticipant]
  dataOrigin: DataOrigin
}

export type SharedActivitySourceType = 'TASK' | 'HABIT' | 'QUEST'

/**
 * SharedCompletedActivityEvent — the ONLY event kind eligible for Duo/Group Social Streak.
 * CRITICAL TRUST BOUNDARY:
 * - `verificationStatus: 'SERVER_VERIFIED'` is ONLY allowed when returned by a real Backend API.
 * - In local demo mode, `verificationStatus` MUST be `'LOCAL_DEMO_SIMULATED'`.
 */
export interface SharedCompletedActivityEvent {
  eventId: string
  idempotencyKey: string
  sourceActivityId: string
  sourceType: SharedActivitySourceType
  ownerUserId: string
  ownerDisplayName: string
  conversationId: string
  activityCompleted: boolean
  verificationStatus: 'SERVER_VERIFIED' | 'LOCAL_DEMO_SIMULATED'
  businessDayKey: string
  timezone: 'Asia/Ho_Chi_Minh'
  visibility: 'CONVERSATION_MEMBERS_ONLY'
  publicSummaryTitle: string
  createdAt: string
}

export interface SocialStreakDayRecord {
  businessDayKey: string
  eligibleMemberIds: string[]
  requiredCount: number
  qualifiedMemberIds: string[]
  maintained: boolean
}

export interface SocialStreak {
  id: string
  kind: 'DUO' | 'GROUP'
  conversationId: string
  title: string
  timezone: 'Asia/Ho_Chi_Minh'
  activeEligibleMemberIds: string[]
  currentDays: number
  longestDays: number
  state: 'NOT_STARTED' | 'PENDING' | 'ACTIVE' | 'MAINTAINED_TODAY' | 'AT_RISK' | 'BROKEN' | 'NEUTRAL'
  dailyHistory: SocialStreakDayRecord[]
  isProvisional: boolean
  freezeSupported: false
  recoverySupported: false
  dataOrigin: DataOrigin
}

export type FoxOverlayEventKind =
  | 'INVITE_ACCEPTED'
  | 'DUEL_STARTED'
  | 'DUEL_RESULT'
  | 'STREAK_MAINTAINED'
  | 'STREAK_LOST'

export interface FoxPresentationEvent {
  eventId: string
  kind: FoxOverlayEventKind
  foxEventName: FoxEventName
  clipId: ChallengeFoxClipId
  dialogueVi: string
  contextTitle?: string
  conversationId?: string
  targetRoute?: string
  durationMs: 1600 | 1800 | 2000 | 3500
  createdAt: number
}

export type CollabActionErrorCode =
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'BLOCKED_USER_FORBIDDEN'
  | 'INVALID_STATE_TRANSITION'
  | 'ALREADY_PROCESSED'
  | 'ACTIVITY_NOT_COMPLETED'
  | 'UNVERIFIED_ACTIVITY'
  | 'ALREADY_QUALIFIED_TODAY'
  | 'BEFORE_COMMON_START_DATE'
  | 'DUEL_NOT_ENDED_YET'
  | 'FRIEND_REQUIRED'
  | 'INSUFFICIENT_PARTICIPANTS'
  | 'DUPLICATE_INVITATION'
  | 'ROLE_FORBIDDEN'

export type CollabActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; code: CollabActionErrorCode; message: string }

export function computeRequiredSocialStreakMembers(
  kind: 'DUO' | 'GROUP',
  activeEligibleMemberCount: number
): number {
  if (kind === 'DUO') return 2
  return Math.max(2, Math.ceil(activeEligibleMemberCount / 2))
}
