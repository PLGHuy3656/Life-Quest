import type {
  AcceptedFriendRecord,
  BlockedFriendRecord,
  FriendRequestRecord,
  FriendSearchResult,
  SearchRelationshipStatus,
} from '@/services/api/friendsApi'
import type { FriendAvatarTone, FriendDirectoryPerson } from '@/stores/friendsStore'

export interface LiveFriendDirectoryPerson extends FriendDirectoryPerson {
  friendshipId?: string
}

const AVATAR_TONES: FriendAvatarTone[] = [
  'teal',
  'coral',
  'navy',
  'gold',
  'plum',
]

function pickTone(seed: string): FriendAvatarTone {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length]
}

export function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function mapSearchStatusToRelation(
  status?: SearchRelationshipStatus
): FriendDirectoryPerson['relation'] {
  switch (status) {
    case 'ACCEPTED':
      return 'FRIEND'
    case 'PENDING_INCOMING':
      return 'PENDING_IN'
    case 'PENDING_OUTGOING':
      return 'PENDING_OUT'
    case 'DECLINED':
    case 'NONE':
    default:
      return 'NON_FRIEND'
  }
}

export function mapAcceptedFriendToPerson(record: AcceptedFriendRecord): LiveFriendDirectoryPerson {
  const displayName = record.profile?.displayName?.trim() || record.username
  return {
    id: record.friendId,
    avatarUrl: record.profile?.avatarUrl,
    friendshipId: record.friendshipId,
    slug: record.username,
    displayName,
    username: record.username,
    initials: computeInitials(displayName),
    avatarTone: pickTone(record.friendId),
    decorativeTitle: record.profile?.title?.trim() || 'Thành viên LifeQuest',
    level: record.level || 1,
    relation: 'FRIEND',
    mutualFriendsCount: 0,
    sharedGroupNames: [],
    sinceLabel: record.since
      ? `Kết bạn từ ${new Date(record.since).toLocaleDateString('vi-VN')}`
      : 'Bạn bè',
    isPreviewFixture: true,
  }
}

export function mapRequestToPerson(
  record: FriendRequestRecord,
  direction: 'incoming' | 'outgoing'
): LiveFriendDirectoryPerson {
  const peer = direction === 'incoming' ? record.requester : record.receiver
  const displayName = peer.profile?.displayName?.trim() || peer.username
  return {
    id: peer.id,
    avatarUrl: peer.profile?.avatarUrl,
    requestId: record.id,
    friendshipId: record.id,
    slug: peer.username,
    displayName,
    username: peer.username,
    initials: computeInitials(displayName),
    avatarTone: pickTone(peer.id),
    decorativeTitle: peer.profile?.title?.trim() || 'Thành viên LifeQuest',
    level: 1,
    relation: direction === 'incoming' ? 'PENDING_IN' : 'PENDING_OUT',
    mutualFriendsCount: 0,
    sharedGroupNames: [],
    requestTimeLabel: new Date(record.createdAt).toLocaleDateString('vi-VN'),
    isPreviewFixture: true,
  }
}

export function mapSearchResultToPerson(
  record: FriendSearchResult,
  incomingRequestIdByUserId?: Map<string, string>
): LiveFriendDirectoryPerson {
  const displayName = record.profile?.displayName?.trim() || record.username
  const relation = mapSearchStatusToRelation(record.relationshipStatus)
  return {
    id: record.id,
    avatarUrl: record.profile?.avatarUrl,
    requestId:
      relation === 'PENDING_IN'
        ? (record.friendshipId ?? incomingRequestIdByUserId?.get(record.id) ?? undefined)
        : (record.friendshipId ?? undefined),
    friendshipId: record.friendshipId ?? undefined,
    slug: record.username,
    displayName,
    username: record.username,
    initials: computeInitials(displayName),
    avatarTone: pickTone(record.id),
    decorativeTitle: record.profile?.title?.trim() || 'Thành viên LifeQuest',
    level: record.gamification?.level ?? 1,
    relation,
    mutualFriendsCount: 0,
    sharedGroupNames: [],
    isPreviewFixture: true,
  }
}

export function mapBlockedFriendToPerson(record: BlockedFriendRecord): LiveFriendDirectoryPerson {
  const displayName = record.profile?.displayName?.trim() || record.username
  return {
    id: record.blockedUserId,
    friendshipId: record.friendshipId,
    slug: record.username,
    displayName,
    username: record.username,
    initials: computeInitials(displayName),
    avatarTone: pickTone(record.blockedUserId),
    decorativeTitle: record.profile?.title?.trim() || 'Thành viên LifeQuest',
    level: record.level,
    relation: 'BLOCKED',
    isBlocker: true,
    mutualFriendsCount: 0,
    sharedGroupNames: [],
    isPreviewFixture: true,
  }
}
