import { duosRepository } from './duosRepository.js'
import { friendsRepository } from '../friends/friendsRepository.js'
import { mediaStorageAdapter } from '../media/mediaStorageAdapter.js'
import { emitToUser } from '../../realtime/socketServer.js'
import ApiError from '../../common/errors/ApiError.js'
import { eventBus } from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'
import prisma from '../../config/database.js'
import { notificationsService } from '../notifications/notificationsService.js'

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
const createDuo = async (userId, { partnerId, ruleId, title, durationDays, stakeCoins = 0 }) => {
  if (userId === partnerId) {
    throw new ApiError(400, 'Cannot create a duo with yourself', 'SELF_DUO_NOT_ALLOWED')
  }

  const stake = Number.isFinite(Number(stakeCoins)) && Number(stakeCoins) > 0 ? Math.floor(Number(stakeCoins)) : 0
  if (stake > 0) {
    const creatorGamification = await prisma.userGamification.findUnique({
      where: { userId },
      select: { coinBalance: true }
    })
    if (!creatorGamification || Number(creatorGamification.coinBalance) < stake) {
      throw new ApiError(400, 'Bạn không đủ Coin để tạo kèo cược này', 'INSUFFICIENT_COINS')
    }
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

  const duo = await duosRepository.createDuoWithMembers(userId, partnerId, ruleId, title, durationDays, stake)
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

  const stakeCoins = Number(duo.stakeCoins) || 0

  await prisma.$transaction(async (tx) => {
    if (stakeCoins > 0) {
      const creatorGamification = await tx.userGamification.findUnique({
        where: { userId: duo.createdBy },
        select: { coinBalance: true }
      })
      const partnerGamification = await tx.userGamification.findUnique({
        where: { userId },
        select: { coinBalance: true }
      })

      if (
        !creatorGamification ||
        Number(creatorGamification.coinBalance) < stakeCoins ||
        !partnerGamification ||
        Number(partnerGamification.coinBalance) < stakeCoins
      ) {
        throw new ApiError(
          400,
          'Một trong hai thành viên không đủ Coin để tham gia kèo cược',
          'INSUFFICIENT_COINS'
        )
      }

      const creatorKey = `duo_stake_${duoId}_${duo.createdBy}`
      const existingCreatorTx = await tx.coinTransaction.findUnique({ where: { idempotencyKey: creatorKey } })
      if (!existingCreatorTx) {
        await tx.coinTransaction.create({
          data: {
            userId: duo.createdBy,
            amount: BigInt(stakeCoins),
            transactionType: 'SPENT',
            sourceType: 'DUO_STAKE',
            sourceId: duoId,
            idempotencyKey: creatorKey,
            description: `Khóa cược ${stakeCoins} Coin cho Duo "${duo.title || 'Đồng hành'}"`
          }
        })
        await tx.userGamification.update({
          where: { userId: duo.createdBy },
          data: { coinBalance: { decrement: BigInt(stakeCoins) } }
        })
      }

      const partnerKey = `duo_stake_${duoId}_${userId}`
      const existingPartnerTx = await tx.coinTransaction.findUnique({ where: { idempotencyKey: partnerKey } })
      if (!existingPartnerTx) {
        await tx.coinTransaction.create({
          data: {
            userId,
            amount: BigInt(stakeCoins),
            transactionType: 'SPENT',
            sourceType: 'DUO_STAKE',
            sourceId: duoId,
            idempotencyKey: partnerKey,
            description: `Khóa cược ${stakeCoins} Coin cho Duo "${duo.title || 'Đồng hành'}"`
          }
        })
        await tx.userGamification.update({
          where: { userId },
          data: { coinBalance: { decrement: BigInt(stakeCoins) } }
        })
      }
    }

    await tx.duoMember.update({
      where: { id: member.id },
      data: { status: 'ACCEPTED' }
    })

    await tx.duo.update({
      where: { id: duoId },
      data: { status: 'ACTIVE', activatedAt: new Date() }
    })

    await duosRepository.updateDuoInviteMessagesStatus(duoId, 'ACCEPTED')
  })

  const updatedDuo = await duosRepository.findDuoById(duoId)
  try {
    eventBus.emit(EVENT_TYPES.DUO_ACCEPTED, {
      duoId,
      creatorId: updatedDuo?.createdBy,
      partnerId: userId
    })
  } catch { /* ignore */ }

  if (stakeCoins > 0) {
    emitToUser(duo.createdBy, 'gamification:updated', { reason: 'duo_stake' })
    emitToUser(userId, 'gamification:updated', { reason: 'duo_stake' })
  }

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

  // Nếu Duo đang ACTIVE và có cược Coin mà chưa chốt -> người ở lại thắng
  if (duo.status === 'ACTIVE' && duo.stakeCoins > 0 && !duo.settledAt) {
    const remainingMember = duo.members.find((m) => m.userId !== userId)
    if (remainingMember) {
      await settleDuo(userId, duoId, remainingMember.userId)
    }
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

// Chốt kết quả cược Duo
const settleDuo = async (userId, duoId, forcedWinnerId = null) => {
  const duo = await duosRepository.findDuoById(duoId)
  if (!duo) {
    throw new ApiError(404, 'Duo not found', 'DUO_NOT_FOUND')
  }

  const isMember = duo.members.some((m) => m.userId === userId)
  if (!isMember && userId !== 'SYSTEM') {
    throw new ApiError(403, 'You are not a member of this duo', 'NOT_DUO_MEMBER')
  }

  if (duo.settledAt) {
    return {
      duoId: duo.id,
      settled: true,
      alreadySettled: true,
      status: duo.status,
      winnerUserId: duo.winnerUserId,
      stakeCoins: duo.stakeCoins,
      potCoins: duo.stakeCoins * 2,
      settledAt: duo.settledAt
    }
  }

  if (duo.status !== 'ACTIVE' && duo.status !== 'COMPLETED') {
    throw new ApiError(400, 'Chỉ có thể chốt kết quả khi Duo đang hoạt động (ACTIVE)', 'DUO_NOT_ACTIVE')
  }

  const proofs = await prisma.duoChallengeProof.findMany({
    where: { scopeType: 'DUO', scopeId: duo.id },
    select: { userId: true, dayKey: true }
  })

  const daysByMember = new Map()
  for (const m of duo.members) {
    daysByMember.set(m.userId, new Set())
  }
  for (const p of proofs) {
    if (daysByMember.has(p.userId)) {
      daysByMember.get(p.userId).add(p.dayKey)
    }
  }

  const membersArray = duo.members.slice(0, 2)
  const m1 = membersArray[0]
  const m2 = membersArray[1]
  const m1Days = m1 ? (daysByMember.get(m1.userId)?.size || 0) : 0
  const m2Days = m2 ? (daysByMember.get(m2.userId)?.size || 0) : 0

  let winnerUserId = null
  let isDraw = false

  if (forcedWinnerId) {
    winnerUserId = forcedWinnerId
  } else if (m1 && m2) {
    if (m1Days > m2Days) {
      winnerUserId = m1.userId
    } else if (m2Days > m1Days) {
      winnerUserId = m2.userId
    } else {
      isDraw = true
    }
  } else if (m1) {
    winnerUserId = m1.userId
  }

  const stakeCoins = Number(duo.stakeCoins) || 0
  const potCoins = stakeCoins * 2

  await prisma.$transaction(async (tx) => {
    const freshDuo = await tx.duo.findUnique({ where: { id: duoId } })
    if (freshDuo?.settledAt) return

    if (winnerUserId) {
      if (stakeCoins > 0) {
        const winKey = `duo_win_${duoId}_${winnerUserId}`
        const existingTx = await tx.coinTransaction.findUnique({ where: { idempotencyKey: winKey } })
        if (!existingTx) {
          await tx.coinTransaction.create({
            data: {
              userId: winnerUserId,
              amount: BigInt(potCoins),
              transactionType: 'EARNED',
              sourceType: 'DUO_WIN',
              sourceId: duoId,
              idempotencyKey: winKey,
              description: `Thắng kèo cược Duo "${duo.title || 'Đồng hành'}" (+${potCoins} Coin)`
            }
          })
          await tx.userGamification.upsert({
            where: { userId: winnerUserId },
            update: { coinBalance: { increment: BigInt(potCoins) } },
            create: { userId: winnerUserId, level: 1, totalXp: 0n, coinBalance: BigInt(potCoins) }
          })
        }
      }

      await tx.duo.update({
        where: { id: duoId },
        data: {
          status: 'COMPLETED',
          winnerUserId,
          settledAt: new Date()
        }
      })
    } else {
      // DRAW: hoàn lại cược cho cả 2
      if (stakeCoins > 0) {
        for (const m of membersArray) {
          const drawKey = `duo_draw_${duoId}_${m.userId}`
          const existingTx = await tx.coinTransaction.findUnique({ where: { idempotencyKey: drawKey } })
          if (!existingTx) {
            await tx.coinTransaction.create({
              data: {
                userId: m.userId,
                amount: BigInt(stakeCoins),
                transactionType: 'REFUNDED',
                sourceType: 'DUO_DRAW',
                sourceId: duoId,
                idempotencyKey: drawKey,
                description: `Hoàn cược hòa Duo "${duo.title || 'Đồng hành'}" (+${stakeCoins} Coin)`
              }
            })
            await tx.userGamification.upsert({
              where: { userId: m.userId },
              update: { coinBalance: { increment: BigInt(stakeCoins) } },
              create: { userId: m.userId, level: 1, totalXp: 0n, coinBalance: BigInt(stakeCoins) }
            })
          }
        }
      }

      await tx.duo.update({
        where: { id: duoId },
        data: {
          status: 'COMPLETED',
          winnerUserId: null,
          settledAt: new Date()
        }
      })
    }
  })

  const updatedDuo = await duosRepository.findDuoById(duoId)

  for (const m of updatedDuo?.members || []) {
    const opp = updatedDuo.members.find((other) => other.userId !== m.userId)
    const myDays = daysByMember.get(m.userId)?.size || 0
    const oppDays = opp ? (daysByMember.get(opp.userId)?.size || 0) : 0
    const oppName = opp?.user?.profile?.displayName || opp?.user?.username || 'Đối thủ'

    const outcome = isDraw
      ? 'DRAW'
      : updatedDuo.winnerUserId === m.userId
        ? 'WIN'
        : 'LOSE'

    const deltaCoins = outcome === 'WIN'
      ? stakeCoins
      : outcome === 'LOSE'
        ? -stakeCoins
        : 0

    const payload = {
      duoId: updatedDuo.id,
      title: updatedDuo.title || 'Kèo Duo',
      stakeCoins,
      potCoins,
      outcome,
      deltaCoins,
      myDays,
      opponentDays: oppDays,
      opponentName: oppName
    }

    emitToUser(m.userId, 'duo:settled', payload)
    if (stakeCoins > 0) {
      emitToUser(m.userId, 'gamification:updated', { reason: 'duo_settled' })
    }

    const notifTitle = outcome === 'WIN'
      ? `🏆 Bạn đã THẮNG kèo cược Duo "${updatedDuo.title || 'Đồng hành'}"!`
      : outcome === 'LOSE'
        ? `⚔️ Kết quả Duo "${updatedDuo.title || 'Đồng hành'}": ${oppName} đã chiến thắng!`
        : `🤝 Kết quả Duo "${updatedDuo.title || 'Đồng hành'}": Hòa nhau!`

    const notifBody = outcome === 'WIN'
      ? `Chúc mừng! Bạn đã hoàn thành ${myDays} ngày vs ${oppDays} ngày của ${oppName}. Nhận trọn hũ ${potCoins} Coin!`
      : outcome === 'LOSE'
        ? `Bạn hoàn thành ${myDays} ngày, ${oppName} hoàn thành ${oppDays} ngày. Đã chung ${stakeCoins} Coin.`
        : `Cả hai đều hoàn thành ${myDays} ngày. Đã hoàn trả lại ${stakeCoins} Coin cho bạn.`

    void notificationsService.notifyUser(m.userId, {
      type: 'duo.settled',
      title: notifTitle,
      body: notifBody,
      data: payload
    }).catch(() => undefined)
  }

  for (const m of updatedDuo?.members || []) {
    emitToUser(m.userId, 'duo:updated', updatedDuo)
  }

  return {
    duoId: updatedDuo.id,
    settled: true,
    status: updatedDuo.status,
    winnerUserId: updatedDuo.winnerUserId,
    stakeCoins,
    potCoins,
    settledAt: updatedDuo.settledAt
  }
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

// Đề xuất cược Coin cho kèo Duo đang hoạt động
const proposeWager = async (userId, duoId, { stakeCoins }) => {
  const duo = await duosRepository.findDuoById(duoId)
  if (!duo) {
    throw new ApiError(404, 'Duo not found', 'DUO_NOT_FOUND')
  }
  const isMember = duo.members.some((m) => m.userId === userId)
  if (!isMember) {
    throw new ApiError(403, 'You are not a member of this duo', 'NOT_DUO_MEMBER')
  }
  if (duo.status !== 'ACTIVE') {
    throw new ApiError(400, 'Chỉ có thể cược khi Duo đang hoạt động (ACTIVE)', 'DUO_NOT_ACTIVE')
  }
  if (duo.stakeCoins > 0) {
    throw new ApiError(400, 'Kèo Duo này đã được chốt cược trước đó', 'DUO_ALREADY_STAKED')
  }

  const proposerGamification = await prisma.userGamification.findUnique({
    where: { userId }
  })
  if (!proposerGamification || proposerGamification.coinBalance < stakeCoins) {
    throw new ApiError(400, 'Số dư Coin không đủ để đề xuất cược', 'INSUFFICIENT_COINS')
  }

  await prisma.duo.update({
    where: { id: duoId },
    data: {
      pendingStakeCoins: stakeCoins,
      pendingStakeByUserId: userId
    }
  })

  const updatedDuo = await duosRepository.findDuoById(duoId)
  const proposerMember = duo.members.find((m) => m.userId === userId)
  const proposerName = proposerMember?.user?.profile?.displayName || proposerMember?.user?.username || 'Đối tác'

  for (const m of updatedDuo?.members || []) {
    emitToUser(m.userId, 'duo:updated', updatedDuo)
    if (m.userId !== userId) {
      void notificationsService.notifyUser(m.userId, {
        type: 'duo.wager_proposed',
        title: 'Đề xuất cược Coin mới cho Duo',
        body: `${proposerName} đề xuất cược ${stakeCoins} Coin cho kèo Duo "${duo.title || 'Đồng hành'}".`,
        data: {
          duoId: duo.id,
          pendingStakeCoins: stakeCoins,
          pendingStakeByUserId: userId
        }
      })
    }
  }

  return updatedDuo
}

// Phản hồi đề xuất cược Coin (chấp nhận / từ chối)
const respondWager = async (userId, duoId, { accept }) => {
  const duo = await duosRepository.findDuoById(duoId)
  if (!duo) {
    throw new ApiError(404, 'Duo not found', 'DUO_NOT_FOUND')
  }
  const isMember = duo.members.some((m) => m.userId === userId)
  if (!isMember) {
    throw new ApiError(403, 'You are not a member of this duo', 'NOT_DUO_MEMBER')
  }
  if (!duo.pendingStakeCoins || duo.pendingStakeCoins <= 0) {
    throw new ApiError(400, 'Không có đề xuất cược nào đang chờ xử lý', 'NO_PENDING_WAGER')
  }
  if (duo.pendingStakeByUserId === userId) {
    throw new ApiError(403, 'Bạn không thể tự chấp nhận đề xuất cược của chính mình', 'CANNOT_RESPOND_OWN_PROPOSAL')
  }

  const responderMember = duo.members.find((m) => m.userId === userId)
  const responderName = responderMember?.user?.profile?.displayName || responderMember?.user?.username || 'Đối tác'

  if (!accept) {
    await prisma.duo.update({
      where: { id: duoId },
      data: {
        pendingStakeCoins: null,
        pendingStakeByUserId: null
      }
    })
    const updatedDuo = await duosRepository.findDuoById(duoId)
    for (const m of updatedDuo?.members || []) {
      emitToUser(m.userId, 'duo:updated', updatedDuo)
      if (m.userId === duo.pendingStakeByUserId) {
        void notificationsService.notifyUser(m.userId, {
          type: 'duo.wager_declined',
          title: 'Đề xuất cược Coin bị từ chối',
          body: `${responderName} đã từ chối đề xuất cược ${duo.pendingStakeCoins} Coin.`,
          data: { duoId: duo.id }
        })
      }
    }
    return updatedDuo
  }

  const stake = duo.pendingStakeCoins

  await prisma.$transaction(async (tx) => {
    const freshDuo = await tx.duo.findUnique({
      where: { id: duoId },
      include: { members: true }
    })
    if (!freshDuo || !freshDuo.pendingStakeCoins || freshDuo.pendingStakeCoins <= 0) {
      throw new ApiError(400, 'Đề xuất cược không còn khả dụng', 'WAGER_EXPIRED')
    }

    const members = freshDuo.members.slice(0, 2)
    for (const m of members) {
      const gam = await tx.userGamification.findUnique({
        where: { userId: m.userId }
      })
      if (!gam || gam.coinBalance < stake) {
        throw new ApiError(400, 'Một trong hai người không đủ số dư Coin để tham gia cược.', 'INSUFFICIENT_COINS')
      }
    }

    for (const m of members) {
      await tx.userGamification.update({
        where: { userId: m.userId },
        data: {
          coinBalance: { decrement: stake }
        }
      })
      await tx.coinTransaction.create({
        data: {
          userId: m.userId,
          amount: stake,
          type: 'SPENT',
          source: 'DUO_STAKE',
          description: `Khóa cược kèo Duo "${freshDuo.title || freshDuo.id}"`,
          idempotencyKey: `duo_stake_${freshDuo.id}_${m.userId}`
        }
      })
    }

    await tx.duo.update({
      where: { id: duoId },
      data: {
        stakeCoins: stake,
        pendingStakeCoins: null,
        pendingStakeByUserId: null
      }
    })
  })

  const updatedDuo = await duosRepository.findDuoById(duoId)
  for (const m of updatedDuo?.members || []) {
    emitToUser(m.userId, 'duo:updated', updatedDuo)
    emitToUser(m.userId, 'gamification:updated', { reason: 'duo_stake' })
    void notificationsService.notifyUser(m.userId, {
      type: 'duo.wager_accepted',
      title: 'Kèo cược Duo đã được kích hoạt!',
      body: `Cả hai đã đồng ý cược ${stake} Coin (Hũ cược: ${stake * 2} Coin) cho kèo "${duo.title || 'Đồng hành'}".`,
      data: { duoId: duo.id, stakeCoins: stake, potCoins: stake * 2 }
    })
  }

  return updatedDuo
}

export const duosService = {
  getDuos,
  createDuo,
  getDuoById,
  invitePartner,
  acceptDuoInvitation,
  rejectDuoInvitation,
  leaveDuo,
  settleDuo,
  submitDuoProof,
  getDuoProofs,
  proposeWager,
  respondWager
}
