import type { FriendDirectoryPerson } from '@/stores/friendsStore'
import type { ChallengeItem, ChallengeParticipant } from './challengeTypes'

/**
 * UI-LAYER PRIVACY PROJECTION RULES (FE-18C).
 * NOTE: Client-side hiding is UX projection only — server-side authorization
 * in /api/v1/duos and /api/v1/challenges MUST enforce these rules authoritatively.
 */

export interface ProjectedParticipant extends ChallengeParticipant {
  isSelf: boolean
  isFriend: boolean
  isGroupMember: boolean
  isBlocked: boolean
  profileRoute: string | null
  relationshipBadge: string
}

export type ChallengeAccessProjection =
  | {
      access: 'ALLOWED'
      challenge: ChallengeItem
      participants: ProjectedParticipant[]
      hasRedactedBlockedMember: boolean
    }
  | {
      access: 'PERMISSION_REVOKED' | 'BLOCKED_RESTRICTED' | 'NOT_FOUND'
      challenge: null
      participants: []
      reason: string
    }

export function projectChallengeForViewer(
  challenge: ChallengeItem | undefined,
  friendsDirectory: readonly FriendDirectoryPerson[]
): ChallengeAccessProjection {
  if (!challenge) {
    return {
      access: 'NOT_FOUND',
      challenge: null,
      participants: [],
      reason: 'Không tìm thấy thử thách này hoặc dữ liệu xem trước đã bị xóa.',
    }
  }

  if (challenge.viewerMembership === 'LEFT' || challenge.viewerMembership === 'REVOKED') {
    return {
      access: 'PERMISSION_REVOKED',
      challenge: null,
      participants: [],
      reason:
        'Bạn đã rời khỏi hoặc không còn quyền truy cập thử thách này. Tiến độ chi tiết và bảng xếp hạng đã được ẩn.',
    }
  }

  const byId = new Map(friendsDirectory.map((p) => [p.id, p]))
  const bySlug = new Map(friendsDirectory.map((p) => [p.slug, p]))

  // For 2-person Duo, if the partner is BLOCKED in Friends Store, restrict access cleanly.
  if (challenge.mode !== 'GROUP') {
    const partner = challenge.participants.find((p) => p.userId !== 'user-self')
    const partnerEntry = partner ? (byId.get(partner.userId) ?? bySlug.get(partner.slug)) : undefined
    if (partnerEntry?.relation === 'BLOCKED') {
      return {
        access: 'BLOCKED_RESTRICTED',
        challenge: null,
        participants: [],
        reason:
          'Nội dung thử thách này bị hạn chế do trạng thái chặn giữa hai tài khoản. Bỏ chặn trong mục Bạn bè nếu bạn muốn kết nối lại.',
      }
    }
  }

  let hasRedactedBlockedMember = false

  const participants: ProjectedParticipant[] = challenge.participants.map((p) => {
    const isSelf = p.userId === 'user-self'
    if (isSelf) {
      return {
        ...p,
        isSelf: true,
        isFriend: false,
        isGroupMember: Boolean(challenge.groupName),
        isBlocked: false,
        profileRoute: '/profile',
        relationshipBadge: 'Bạn',
      }
    }

    const dirEntry = byId.get(p.userId) ?? bySlug.get(p.slug)
    const isBlocked = dirEntry?.relation === 'BLOCKED'
    const isFriend = dirEntry?.relation === 'FRIEND'
    const isGroupMember = Boolean(challenge.groupName || (dirEntry?.sharedGroupNames.length ?? 0) > 0)

    if (isBlocked) {
      hasRedactedBlockedMember = true
      return {
        ...p,
        displayName: 'Người dùng bị hạn chế',
        initials: '··',
        explicitlySharedCaption: undefined,
        lastQualifiedLabel: undefined,
        isSelf: false,
        isFriend: false,
        isGroupMember,
        isBlocked: true,
        profileRoute: null,
        relationshipBadge: 'Đã chặn',
      }
    }

    // Group membership !== Friendship: label distinctly
    const relationshipBadge = isFriend
      ? 'Bạn bè'
      : isGroupMember
        ? 'Cùng nhóm · Chưa kết bạn'
        : 'Thành viên thử thách'

    return {
      ...p,
      isSelf: false,
      isFriend,
      isGroupMember,
      isBlocked: false,
      profileRoute: `/profile/${p.slug}`,
      relationshipBadge,
    }
  })

  return {
    access: 'ALLOWED',
    challenge,
    participants,
    hasRedactedBlockedMember,
  }
}

export function getEligibleFriendsForWizard(
  friendsDirectory: readonly FriendDirectoryPerson[]
): FriendDirectoryPerson[] {
  return friendsDirectory.filter((p) => p.relation === 'FRIEND')
}

export function getRestrictedOrBlockedPeople(
  friendsDirectory: readonly FriendDirectoryPerson[]
): FriendDirectoryPerson[] {
  return friendsDirectory.filter((p) => p.relation === 'BLOCKED')
}
