import { challengesRepository } from './challengesRepository.js'
import { friendsRepository } from '../friends/friendsRepository.js'
import { mediaStorageAdapter } from '../media/mediaStorageAdapter.js'
import ApiError from '../../common/errors/ApiError.js'
import { eventBus } from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'

const getTodayDayKey = () => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  return formatter.format(new Date())
}

const formatActivityProof = (p) => ({
  id: p.id,
  scopeType: p.scopeType,
  scopeId: p.scopeId,
  userId: p.userId,
  mediaId: p.mediaId,
  dayKey: p.dayKey,
  caption: p.caption,
  createdAt: p.createdAt,
  user: p.user,
  media: p.media ? mediaStorageAdapter.formatMedia(p.media) : null
})

// Format số Decimal cho thành viên Challenge
const formatMember = (member, rank) => {
  if (!member) return null
  return {
    ...member,
    progress: Number(member.progress || 0),
    finalScore: member.finalScore !== null ? Number(member.finalScore) : null,
    rank: rank !== undefined ? rank : member.rank
  }
}

// Lấy danh sách thử thách
const getChallenges = async (userId, query) => {
  return await challengesRepository.findChallenges({
    status: query.status,
    userId,
    myChallengesOnly: query.myChallengesOnly === true || query.myChallengesOnly === 'true'
  })
}

// Tạo thử thách mới
const createChallenge = async (creatorId, data) => {
  const challenge = await challengesRepository.createChallengeWithCreator(creatorId, data)
  return challenge
}

// Chi tiết thử thách theo ID
const getChallengeById = async (userId, challengeId) => {
  const challenge = await challengesRepository.findChallengeById(challengeId)
  if (!challenge) {
    throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
  }

  return {
    ...challenge,
    members: challenge.members.map((m) => formatMember(m))
  }
}

// Chỉnh sửa thông tin thử thách
const updateChallenge = async (userId, challengeId, data) => {
  const challenge = await challengesRepository.findChallengeById(challengeId)
  if (!challenge) {
    throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
  }

  if (challenge.creatorId !== userId) {
    throw new ApiError(403, 'Only the creator can edit this challenge', 'FORBIDDEN')
  }

  return await challengesRepository.updateChallenge(challengeId, data)
}

// Hủy thử thách (chuyển sang CANCELLED)
const deleteChallenge = async (userId, challengeId) => {
  const challenge = await challengesRepository.findChallengeById(challengeId)
  if (!challenge) {
    throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
  }

  if (challenge.creatorId !== userId) {
    throw new ApiError(403, 'Only the creator can cancel this challenge', 'FORBIDDEN')
  }

  await challengesRepository.updateChallenge(challengeId, { status: 'CANCELLED' })
  return { success: true, message: 'Challenge cancelled successfully' }
}

// Tham gia thử thách trực tiếp
const joinChallenge = async (userId, challengeId) => {
  const challenge = await challengesRepository.findChallengeById(challengeId)
  if (!challenge) {
    throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
  }

  if (challenge.status === 'CANCELLED' || challenge.status === 'COMPLETED') {
    throw new ApiError(400, 'Cannot join an inactive challenge', 'CHALLENGE_INACTIVE')
  }

  const existingMember = await challengesRepository.findChallengeMember(challengeId, userId)
  if (existingMember && existingMember.status === 'ACCEPTED') {
    throw new ApiError(400, 'You are already participating in this challenge', 'ALREADY_JOINED')
  }

  const member = await challengesRepository.upsertChallengeMember(challengeId, userId, {
    status: 'ACCEPTED',
    joinedAt: new Date(),
    progress: 0
  })

  return formatMember(member)
}

// Rời khỏi thử thách
const leaveChallenge = async (userId, challengeId) => {
  const member = await challengesRepository.findChallengeMember(challengeId, userId)
  if (!member || member.status !== 'ACCEPTED') {
    throw new ApiError(400, 'You are not participating in this challenge', 'NOT_PARTICIPATING')
  }

  await challengesRepository.upsertChallengeMember(challengeId, userId, {
    status: 'LEFT'
  })

  return { success: true, message: 'You have left the challenge' }
}

// Lấy danh sách thành viên trong thử thách
const getChallengeMembers = async (userId, challengeId) => {
  const members = await challengesRepository.findChallengeMembers(challengeId)
  return members.map((m) => formatMember(m))
}

// Lấy bảng xếp hạng thử thách
const getLeaderboard = async (userId, challengeId) => {
  const leaderboard = await challengesRepository.findLeaderboard(challengeId)
  let currentRank = 0
  let prevProgress = null
  return leaderboard.map((m, index) => {
    const score = Number(m.progress || 0)
    if (prevProgress === null || score !== prevProgress) {
      currentRank = index + 1
      prevProgress = score
    }
    return formatMember(m, currentRank)
  })
}

// Xem tiến độ của chính mình trong thử thách
const getMyProgress = async (userId, challengeId) => {
  const member = await challengesRepository.findChallengeMember(challengeId, userId)
  if (!member) {
    throw new ApiError(404, 'You are not a member of this challenge', 'MEMBER_NOT_FOUND')
  }

  return formatMember(member)
}

// Mời người bạn tham gia thử thách
const inviteMember = async (userId, challengeId, targetUserId) => {
  if (userId === targetUserId) {
    throw new ApiError(400, 'Cannot invite yourself to a challenge', 'SELF_INVITE_NOT_ALLOWED')
  }

  const relationship = await friendsRepository.findRelationshipBetween(userId, targetUserId)
  if (relationship && relationship.status === 'BLOCKED') {
    throw new ApiError(403, 'Cannot invite a blocked user', 'USER_BLOCKED')
  }

  const challenge = await challengesRepository.findChallengeById(challengeId)
  if (!challenge) {
    throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
  }

  const member = await challengesRepository.upsertChallengeMember(challengeId, targetUserId, {
    status: 'INVITED'
  })

  try {
    eventBus.emit(EVENT_TYPES.CHALLENGE_INVITED, {
      challengeId,
      challengeName: challenge.name,
      inviterId: userId,
      targetUserId
    })
  } catch { /* ignore */ }

  return formatMember(member)
}

// Chấp nhận lời mời tham gia thử thách
const acceptInvitation = async (userId, challengeId) => {
  const challenge = await challengesRepository.findChallengeById(challengeId)
  if (challenge && challenge.creatorId === userId) {
    throw new ApiError(403, 'Creator cannot accept their own challenge invitation', 'SELF_INVITATION_ACTION')
  }

  const member = await challengesRepository.findChallengeMember(challengeId, userId)
  if (member && member.status === 'DECLINED') {
    throw new ApiError(409, 'Invitation was already declined', 'INVITATION_DECLINED')
  }
  if (!member || member.status !== 'INVITED') {
    throw new ApiError(404, 'Invitation not found or already processed', 'INVITATION_NOT_FOUND')
  }

  const updated = await challengesRepository.upsertChallengeMember(challengeId, userId, {
    status: 'ACCEPTED',
    joinedAt: new Date()
  })
  await challengesRepository.updateChallengeInviteMessagesStatus(challengeId, 'ACCEPTED')

  return formatMember(updated)
}

// Từ chối lời mời tham gia thử thách
const declineInvitation = async (userId, challengeId) => {
  const challenge = await challengesRepository.findChallengeById(challengeId)
  if (challenge && challenge.creatorId === userId) {
    throw new ApiError(403, 'Creator cannot decline their own challenge invitation', 'SELF_INVITATION_ACTION')
  }

  const member = await challengesRepository.findChallengeMember(challengeId, userId)
  if (!member || member.status !== 'INVITED') {
    throw new ApiError(404, 'Invitation not found or already processed', 'INVITATION_NOT_FOUND')
  }

  await challengesRepository.upsertChallengeMember(challengeId, userId, {
    status: 'DECLINED'
  })
  await challengesRepository.updateChallengeInviteMessagesStatus(challengeId, 'DECLINED')

  return { success: true, message: 'Challenge invitation declined' }
}

// Nộp ảnh minh chứng Challenge theo ngày & tự tăng progress
const submitChallengeProof = async (userId, challengeId, { mediaId, caption }) => {
  const challenge = await challengesRepository.findChallengeById(challengeId)
  if (!challenge) {
    throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
  }
  const member = await challengesRepository.findChallengeMember(challengeId, userId)
  if (!member || member.status !== 'ACCEPTED') {
    throw new ApiError(403, 'You must join this challenge before submitting proofs', 'NOT_CHALLENGE_MEMBER')
  }

  const dayKey = getTodayDayKey()
  const created = await challengesRepository.createChallengeProof({
    challengeId,
    userId,
    mediaId,
    dayKey,
    caption
  })
  const history = await getChallengeProofs(userId, challengeId)
  return {
    proof: formatActivityProof(created),
    ...history
  }
}

// Lấy lịch sử ảnh minh chứng Challenge đối chiếu theo ngày
const getChallengeProofs = async (userId, challengeId) => {
  const challenge = await challengesRepository.findChallengeById(challengeId)
  if (!challenge) {
    throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')
  }

  const members = await challengesRepository.findChallengeMembers(challengeId)
  const acceptedMembers = members.filter((m) => m.status === 'ACCEPTED')
  const rawProofs = await challengesRepository.findChallengeProofs(challengeId)
  const formatted = rawProofs.map(formatActivityProof)
  const todayKey = getTodayDayKey()
  const dayKeys = Array.from(new Set([todayKey, ...formatted.map((p) => p.dayKey)])).sort((a, b) =>
    b.localeCompare(a)
  )

  const proofsByDay = dayKeys.map((dayKey) => {
    const dayProofs = formatted.filter((p) => p.dayKey === dayKey)
    const memberStatuses = acceptedMembers.map((m) => {
      const userProofs = dayProofs.filter((p) => p.userId === m.userId)
      return {
        userId: m.userId,
        username: m.user?.username,
        displayName: m.user?.profile?.displayName || m.user?.username,
        submitted: userProofs.length > 0,
        proofs: userProofs
      }
    })
    return {
      dayKey,
      allSubmitted: memberStatuses.length > 0 && memberStatuses.every((ms) => ms.submitted),
      memberStatuses
    }
  })

  return {
    challengeId,
    todayKey,
    proofsByDay
  }
}

export const challengesService = {
  getChallenges,
  createChallenge,
  getChallengeById,
  updateChallenge,
  deleteChallenge,
  joinChallenge,
  leaveChallenge,
  getChallengeMembers,
  getLeaderboard,
  getMyProgress,
  inviteMember,
  acceptInvitation,
  declineInvitation,
  submitChallengeProof,
  getChallengeProofs
}
