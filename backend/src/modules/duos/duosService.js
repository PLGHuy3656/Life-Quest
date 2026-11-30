import { duosRepository } from './duosRepository.js'
import { friendsRepository } from '../friends/friendsRepository.js'
import { mediaStorageAdapter } from '../media/mediaStorageAdapter.js'
import { emitToUser } from '../../realtime/socketServer.js'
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

// Lấy danh sách Duo của User
const getDuos = async (userId, query) => {
  return await duosRepository.findUserDuos(userId, query)
}

// Tạo Duo mới và mời đối tác
const createDuo = async (userId, { partnerId, ruleId, title, durationDays }) => {
  if (userId === partnerId) {
    throw new ApiError(400, 'Cannot create a duo with yourself', 'SELF_DUO_NOT_ALLOWED')
  }

  // Kiểm tra mối quan hệ bạn bè (phải là bạn bè mới có thể tạo Duo)
  const friendship = await friendsRepository.findRelationshipBetween(userId, partnerId)
  if (!friendship || friendship.status !== 'ACCEPTED') {
    throw new ApiError(403, 'You can only create a duo with an accepted friend', 'NOT_FRIENDS')
  }

  // Chống tạo trùng Duo khi đã có Duo PENDING hoặc ACTIVE giữa 2 người
  const existingDuo = await duosRepository.findExistingActiveOrPendingDuo(userId, partnerId)
  if (existingDuo) {
    throw new ApiError(
      409,
      'Bạn đã có cuộc Duo đang hoạt động hoặc đang chờ phản hồi với người bạn này',
      'DUO_ALREADY_EXISTS'
    )
  }

  const duo = await duosRepository.createDuoWithMembers(userId, partnerId, ruleId, title, durationDays)
  try {
    eventBus.emit(EVENT_TYPES.DUO_INVITED, {
      duoId: duo.id,
      inviterId: userId,
      partnerId
    })
  } catch { /* ignore */ }
  for (const m of duo.members || []) {
    emitToUser(m.userId, 'duo:updated', duo)
  }
  return duo
}

// Chi tiết Duo theo ID
const getDuoById = async (userId, duoId) => {
  const duo = await duosRepository.findDuoById(duoId)
  if (!duo) {
    throw new ApiError(404, 'Duo not found', 'DUO_NOT_FOUND')
  }

  const isMember = duo.members.some((m) => m.userId === userId)
  if (!isMember) {
    throw new ApiError(403, 'You are not a member of this duo', 'NOT_DUO_MEMBER')
  }

  return duo
}

// Gửi lại lời mời cho đối tác
const invitePartner = async (userId, duoId, partnerId) => {
  const duo = await duosRepository.findDuoById(duoId)
  if (!duo) {
    throw new ApiError(404, 'Duo not found', 'DUO_NOT_FOUND')
  }

  if (duo.createdBy !== userId) {
    throw new ApiError(403, 'Only the duo creator can invite partners', 'FORBIDDEN')
  }

  if (userId === partnerId) {
    throw new ApiError(400, 'Cannot invite yourself to a duo', 'SELF_DUO_NOT_ALLOWED')
  }

  const friendship = await friendsRepository.findRelationshipBetween(userId, partnerId)
  if (friendship && friendship.status === 'BLOCKED') {
    throw new ApiError(403, 'Cannot invite a blocked user', 'USER_BLOCKED')
  }
  if (!friendship || friendship.status !== 'ACCEPTED') {
    throw new ApiError(403, 'You can only invite an accepted friend', 'NOT_FRIENDS')
  }

  const invitedMember = await duosRepository.addDuoMember(duoId, partnerId, 'INVITED')
  try {
    eventBus.emit(EVENT_TYPES.DUO_INVITED, {
      duoId,
      inviterId: userId,
      partnerId
    })
  } catch { /* ignore */ }
  return invitedMember
}

// Chấp nhận lời mời tham gia Duo
const acceptDuoInvitation = async (userId, duoId, memberId) => {
  let member = await duosRepository.findDuoMemberById(memberId)
  if (!member) {
    member = await duosRepository.findDuoMember(duoId, userId)
  }
  if (!member || member.duoId !== duoId || member.userId !== userId) {
    throw new ApiError(404, 'Invitation not found', 'INVITATION_NOT_FOUND')
  }

  const duo = await duosRepository.findDuoById(duoId)
  if (duo && duo.createdBy === userId) {
    throw new ApiError(403, 'You cannot accept your own duo invitation', 'SELF_INVITATION_ACTION')
  }

  if (duo && duo.status !== 'PENDING') {
    throw new ApiError(409, 'Duo invitation is no longer pending or was declined', 'DUO_INVITATION_CLOSED')
  }

  if (member.status !== 'INVITED') {
    throw new ApiError(400, 'Invitation is not in pending state', 'INVALID_INVITATION_STATUS')
  }

  await duosRepository.updateDuoMemberStatus(member.id, 'ACCEPTED')

  // Khi đối tác đã chấp nhận -> kích hoạt Duo chuyển sang ACTIVE
  await duosRepository.updateDuoStatus(duoId, 'ACTIVE')
  await duosRepository.updateDuoInviteMessagesStatus(duoId, 'ACCEPTED')

  const updatedDuo = await duosRepository.findDuoById(duoId)
  try {
    eventBus.emit(EVENT_TYPES.DUO_ACCEPTED, {
      duoId,
      creatorId: updatedDuo?.createdBy,
      partnerId: userId
    })
  } catch { /* ignore */ }
  for (const m of updatedDuo?.members || []) {
    emitToUser(m.userId, 'duo:updated', updatedDuo)
  }
  return updatedDuo
}

// Từ chối lời mời tham gia Duo
const rejectDuoInvitation = async (userId, duoId, memberId) => {
  let member = await duosRepository.findDuoMemberById(memberId)
  if (!member) {
    member = await duosRepository.findDuoMember(duoId, userId)
  }
  if (!member || member.duoId !== duoId || member.userId !== userId) {
    throw new ApiError(404, 'Invitation not found', 'INVITATION_NOT_FOUND')
  }

  const duo = await duosRepository.findDuoById(duoId)
  if (duo && duo.createdBy === userId) {
    throw new ApiError(403, 'You cannot decline your own duo invitation', 'SELF_INVITATION_ACTION')
  }

  if (member.status !== 'INVITED') {
    throw new ApiError(400, 'Invitation is not in pending state', 'INVALID_INVITATION_STATUS')
  }

  await duosRepository.updateDuoMemberStatus(member.id, 'DECLINED')
  await duosRepository.updateDuoStatus(duoId, 'DISBANDED')
  await duosRepository.updateDuoInviteMessagesStatus(duoId, 'DECLINED')
  const updatedDuo = await duosRepository.findDuoById(duoId)
  for (const m of updatedDuo?.members || []) {
    emitToUser(m.userId, 'duo:updated', updatedDuo)
  }

  return { success: true, message: 'Duo invitation declined' }
}

// Rời khỏi hoặc hủy lời mời Duo
const leaveDuo = async (userId, duoId) => {
  const duo = await duosRepository.findDuoById(duoId)
  if (!duo) {
    throw new ApiError(404, 'Duo not found', 'DUO_NOT_FOUND')
  }

  const member = duo.members.find((m) => m.userId === userId)
  if (!member) {
    throw new ApiError(403, 'You are not a member of this duo', 'NOT_DUO_MEMBER')
  }

  await duosRepository.updateDuoMemberStatus(member.id, 'LEFT')
  await duosRepository.updateDuoStatus(duoId, 'DISBANDED')
  if (duo.status === 'PENDING') {
    await duosRepository.updateDuoInviteMessagesStatus(duoId, 'DECLINED')
  }
  const updatedDuo = await duosRepository.findDuoById(duoId)
  for (const m of updatedDuo?.members || []) {
    emitToUser(m.userId, 'duo:updated', updatedDuo)
  }

  return { success: true, message: 'You have left the duo' }
}

// Nộp ảnh minh chứng Duo theo ngày
const submitDuoProof = async (userId, duoId, { mediaId, caption }) => {
  const duo = await duosRepository.findDuoById(duoId)
  if (!duo) {
    throw new ApiError(404, 'Duo not found', 'DUO_NOT_FOUND')
  }
  const isMember = duo.members.some((m) => m.userId === userId && m.status === 'ACCEPTED')
  if (!isMember) {
    throw new ApiError(403, 'You must be an accepted member of this duo to submit proofs', 'NOT_DUO_MEMBER')
  }

  const dayKey = getTodayDayKey()
  const created = await duosRepository.createDuoProof({ duoId, userId, mediaId, dayKey, caption })
  const history = await getDuoProofs(userId, duoId)
  return {
    proof: formatActivityProof(created),
    ...history
  }
}

// Lấy lịch sử ảnh minh chứng Duo đối chiếu theo ngày
const getDuoProofs = async (userId, duoId) => {
  const duo = await duosRepository.findDuoById(duoId)
  if (!duo) {
    throw new ApiError(404, 'Duo not found', 'DUO_NOT_FOUND')
  }
  const isMember = duo.members.some((m) => m.userId === userId)
  if (!isMember) {
    throw new ApiError(403, 'You are not a member of this duo', 'NOT_DUO_MEMBER')
  }

  const rawProofs = await duosRepository.findDuoProofs(duoId)
  const formatted = rawProofs.map(formatActivityProof)
  const todayKey = getTodayDayKey()
  const dayKeys = Array.from(new Set([todayKey, ...formatted.map((p) => p.dayKey)])).sort((a, b) =>
    b.localeCompare(a)
  )

  const proofsByDay = dayKeys.map((dayKey) => {
    const dayProofs = formatted.filter((p) => p.dayKey === dayKey)
    const memberStatuses = duo.members.map((m) => {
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
    duoId,
    currentStreak: duo.currentStreak,
    longestStreak: duo.longestStreak,
    todayKey,
    proofsByDay
  }
}

export const duosService = {
  getDuos,
  createDuo,
  getDuoById,
  invitePartner,
  acceptDuoInvitation,
  rejectDuoInvitation,
  leaveDuo,
  submitDuoProof,
  getDuoProofs
}
