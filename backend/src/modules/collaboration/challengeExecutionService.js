import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { conversationChanged } from '../../realtime/messengerEvents.js'
import { socialStreakService } from './socialStreakService.js'
import { updateMediaHashes } from '../media/mediaRepository.js'
import { readStoredPhoto } from '../media/mediaStorageAdapter.js'
import {
  buildExactDuplicateError,
  buildSimilarProofError,
  computePerceptualHash,
  computeSha256,
  evaluateProofIntegrity,
  PERCEPTUAL_ALGO,
  recordProofConsumption
} from '../media/proofIntegrityService.js'

const CHALLENGE_TZ = socialStreakService.SOCIAL_STREAK_TIMEZONE || 'Asia/Ho_Chi_Minh'

function resolveNow(nowOverride) {
  if (!nowOverride) return new Date()
  const dt = nowOverride instanceof Date ? nowOverride : new Date(nowOverride)
  if (Number.isNaN(dt.getTime())) throw new ApiError(400, 'Invalid clock timestamp', 'INVALID_CLOCK')
  return dt
}

/**
 * Returns inclusive list of YYYY-MM-DD business days in Asia/Ho_Chi_Minh between startAt and endAt.
 */
function getEligibleBusinessDays(startAt, endAt) {
  const startKey = socialStreakService.getSocialBusinessDay(new Date(startAt))
  const endKey = socialStreakService.getSocialBusinessDay(new Date(endAt))
  if (endKey < startKey) return []

  const days = []
  let cursor = new Date(`${startKey}T12:00:00.000Z`)
  const endCursor = new Date(`${endKey}T12:00:00.000Z`)
  let guard = 0
  while (cursor <= endCursor && guard < 400) {
    days.push(cursor.toISOString().slice(0, 10))
    cursor = new Date(cursor.getTime() + 86_400_000)
    guard += 1
  }
  return days
}

/**
 * Idempotently ensures an accepted ChallengeMember has an executable personal Quest
 * (xpReward=0, coinReward=0, proofRequirement=REQUIRED) AND an active DAILY QuestSchedule
 * bounded by [challenge.startAt, challenge.endAt] in Asia/Ho_Chi_Minh.
 * Safe to run for existing accepted challenges (reconciliation) — never fabricates executions.
 */
async function ensureChallengeParticipantActivityTx(tx, { challenge, member }) {
  let questId = member.participantQuestId || null

  if (questId) {
    const existing = await tx.quest.findFirst({
      where: { id: questId, userId: member.userId, deletedAt: null },
      select: { id: true }
    })
    if (!existing) questId = null
  }

  if (!questId) {
    const created = await tx.quest.create({
      data: {
        userId: member.userId,
        title: String(challenge.name || 'Thử thách hàng ngày').slice(0, 200),
        description: challenge.description || null,
        type: 'SIMPLE',
        priority: 2,
        proofRequirement: 'REQUIRED',
        xpReward: 0,
        coinReward: 0,
        startAt: challenge.startAt,
        dueAt: challenge.endAt,
        status: 'ACTIVE'
      }
    })
    questId = created.id
  }

  let schedule = await tx.questSchedule.findFirst({
    where: {
      questId,
      isActive: true,
      scheduleType: 'RECURRING'
    },
    orderBy: { createdAt: 'asc' }
  })

  if (!schedule) {
    schedule = await tx.questSchedule.create({
      data: {
        questId,
        scheduleType: 'RECURRING',
        timezone: CHALLENGE_TZ,
        startAt: challenge.startAt,
        endAt: challenge.endAt,
        recurrenceRule: {
          frequency: 'DAILY',
          challengeId: challenge.id,
          challengeMode: challenge.mode
        },
        isActive: true
      }
    })
  } else {
    const rule = (schedule.recurrenceRule && typeof schedule.recurrenceRule === 'object')
      ? schedule.recurrenceRule
      : {}
    if (rule.challengeId !== challenge.id || !schedule.endAt) {
      schedule = await tx.questSchedule.update({
        where: { id: schedule.id },
        data: {
          timezone: CHALLENGE_TZ,
          startAt: challenge.startAt,
          endAt: challenge.endAt,
          recurrenceRule: {
            ...rule,
            frequency: 'DAILY',
            challengeId: challenge.id,
            challengeMode: challenge.mode
          }
        }
      })
    }
  }

  if (member.participantQuestId !== questId) {
    await tx.challengeMember.update({
      where: { id: member.id },
      data: { participantQuestId: questId }
    })
  }

  return { questId, scheduleId: schedule.id }
}

async function hydrateUsers(userIds) {
  const unique = [...new Set(userIds.filter(Boolean))]
  if (unique.length === 0) return new Map()
  const users = await prisma.user.findMany({
    where: { id: { in: unique } },
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarUrl: true } }
    }
  })
  return new Map(
    users.map((u) => [
      u.id,
      {
        userId: u.id,
        username: u.username,
        displayName: u.profile?.displayName || u.username,
        avatarUrl: u.profile?.avatarUrl || null
      }
    ])
  )
}

async function getChallengeDailyDetail(userId, challengeId, nowOverride) {
  if (!challengeId || !/^[0-9a-f-]{36}$/i.test(challengeId)) {
    throw new ApiError(400, 'Invalid challengeId', 'VALIDATION_ERROR')
  }
  const now = resolveNow(nowOverride)
  const todayKey = socialStreakService.getSocialBusinessDay(now)

  const challenge = await prisma.challenge.findUnique({
    where: { id: challengeId },
    include: {
      members: true,
      progressLogs: { orderBy: { createdAt: 'desc' } }
    }
  })
  if (!challenge) throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')

  const myMember = challenge.members.find((m) => m.userId === userId)
  if (!myMember) {
    throw new ApiError(403, 'Not authorized to view this challenge', 'FORBIDDEN')
  }

  // Safely reconcile missing participantQuestId / daily schedule for accepted members
  let myParticipantQuestId = myMember.participantQuestId || null
  let myScheduleId = null
  if (myMember.status === 'ACCEPTED') {
    const ensured = await prisma.$transaction((tx) =>
      ensureChallengeParticipantActivityTx(tx, { challenge, member: myMember })
    )
    myParticipantQuestId = ensured.questId
    myScheduleId = ensured.scheduleId
  }

  const eligibleDays = getEligibleBusinessDays(challenge.startAt, challenge.endAt)
  const myLogs = challenge.progressLogs.filter((l) => l.userId === userId)
  const myExecutionIds = myLogs.map((l) => l.executionId)

  const [userMap, myExecutions] = await Promise.all([
    hydrateUsers(challenge.members.map((m) => m.userId)),
    myExecutionIds.length > 0
      ? prisma.questExecution.findMany({
        where: { id: { in: myExecutionIds }, userId },
        include: {
          proofs: {
            where: { deletedAt: null },
            select: { id: true, mediaId: true },
            take: 1
          }
        }
      })
      : []
  ])

  const execMap = new Map(myExecutions.map((e) => [e.id, e]))
  const logByDay = new Map(myLogs.map((l) => [l.businessDay, l]))
  const isEnded = challenge.status === 'COMPLETED' || challenge.status === 'CANCELLED' || now > challenge.endAt

  const days = eligibleDays.map((day) => {
    const log = logByDay.get(day) || null
    const exec = log ? execMap.get(log.executionId) : null
    const proofMediaId = exec?.proofs?.[0]?.mediaId ?? null

    let state = 'INCOMPLETE'
    if (log) {
      state = 'COMPLETED'
    } else if (isEnded) {
      state = 'ENDED'
    } else if (day > todayKey) {
      state = 'FUTURE'
    } else if (day < todayKey) {
      state = 'MISSED'
    } else {
      state = challenge.status === 'ACTIVE' && myMember.status === 'ACCEPTED' ? 'TODAY_PENDING' : 'INCOMPLETE'
    }

    return {
      businessDay: day,
      state,
      executionId: log?.executionId ?? null,
      completedAt: (exec?.completedAt || log?.createdAt)?.toISOString() ?? null,
      proofMediaId,
      proofUrl: proofMediaId ? `/api/v1/media/${proofMediaId}` : null
    }
  })

  const history = days
    .filter((d) => d.state === 'COMPLETED')
    .sort((a, b) => (b.businessDay > a.businessDay ? 1 : -1))

  const todayEntry = days.find((d) => d.businessDay === todayKey) || null
  const canCompleteToday = Boolean(
    myMember.status === 'ACCEPTED' &&
    challenge.status === 'ACTIVE' &&
    !isEnded &&
    todayEntry &&
    todayEntry.state === 'TODAY_PENDING'
  )

  const completedTodayUserIds = new Set(
    challenge.progressLogs.filter((l) => l.businessDay === todayKey).map((l) => l.userId)
  )

  const leaderboard = challenge.members
    .map((m) => ({
      ...(userMap.get(m.userId) || { userId: m.userId, username: 'user', displayName: 'Thành viên', avatarUrl: null }),
      status: m.status,
      progress: Number(m.progress || 0),
      targetCount: challenge.targetCount,
      rank: m.rank,
      completedToday: completedTodayUserIds.has(m.userId)
    }))
    .sort((a, b) => b.progress - a.progress)

  return {
    id: challenge.id,
    conversationId: challenge.conversationId,
    mode: challenge.mode,
    title: challenge.name,
    description: challenge.description,
    status: challenge.status,
    outcome: challenge.outcome,
    winnerUserId: challenge.winnerUserId,
    creatorId: challenge.creatorId,
    targetCount: challenge.targetCount,
    startAt: challenge.startAt.toISOString(),
    endAt: challenge.endAt.toISOString(),
    remainingMs: Math.max(0, challenge.endAt.getTime() - now.getTime()),
    timezone: CHALLENGE_TZ,
    todayBusinessDay: todayKey,
    eligibleDayCount: eligibleDays.length,
    myStatus: myMember.status,
    myParticipantQuestId,
    myScheduleId,
    myProgress: Number(myMember.progress || 0),
    canCompleteToday,
    days,
    history,
    leaderboard
  }
}

/**
 * Atomic, proof-verified daily Challenge completion.
 * Reuses private Media, SHA-256 / normalized SHA-256 duplicate prevention,
 * advisory perceptual similarity, ProofConsumption, and QuestExecution.
 */
async function completeChallengeDay(userId, challengeId, payload = {}, nowOverride) {
  const { mediaId, businessDay: requestedDay, acknowledgeSimilarProof = false } = payload
  const now = resolveNow(nowOverride)
  const todayKey = socialStreakService.getSocialBusinessDay(now)

  if (!mediaId || typeof mediaId !== 'string') {
    throw new ApiError(400, 'Upload a valid proof photo before completing today', 'PROOF_REQUIRED')
  }

  if (requestedDay) {
    if (requestedDay > todayKey) {
      throw new ApiError(400, 'Future challenge occurrences cannot be completed early', 'FUTURE_EXECUTION_FORBIDDEN')
    }
    if (requestedDay < todayKey) {
      throw new ApiError(400, 'Past challenge occurrences cannot be completed retroactively', 'PAST_EXECUTION_FORBIDDEN')
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const challenge = await tx.challenge.findUnique({
      where: { id: challengeId },
      include: { members: true }
    })
    if (!challenge) throw new ApiError(404, 'Challenge not found', 'CHALLENGE_NOT_FOUND')

    const member = challenge.members.find((m) => m.userId === userId)
    if (!member || member.status !== 'ACCEPTED') {
      throw new ApiError(403, 'Only accepted challenge participants can complete daily occurrences', 'FORBIDDEN')
    }
    if (challenge.status !== 'ACTIVE') {
      throw new ApiError(400, 'Challenge is not active', 'CHALLENGE_NOT_ACTIVE')
    }
    if (now > challenge.endAt) {
      throw new ApiError(400, 'Challenge has ended', 'CHALLENGE_ENDED')
    }

    const eligibleDays = getEligibleBusinessDays(challenge.startAt, challenge.endAt)
    if (!eligibleDays.includes(todayKey)) {
      throw new ApiError(400, 'Today is outside the authorized challenge window', 'OUTSIDE_CHALLENGE_WINDOW')
    }

    // Reconcile personal executable quest & daily schedule
    const { questId, scheduleId } = await ensureChallengeParticipantActivityTx(tx, { challenge, member })

    // Deterministic lock order: proof_user -> quest_exec -> challenge_day
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`proof_user:${userId}`}))`
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quest_exec:${questId}`}))`
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`challenge_day:${challengeId}:${userId}:${todayKey}`}))`

    // Max 1 qualifying completion per participant per business day
    const existingDayLog = await tx.challengeProgressLog.findUnique({
      where: {
        challengeId_userId_businessDay: { challengeId, userId, businessDay: todayKey }
      }
    })
    if (existingDayLog) {
      throw new ApiError(409, 'Today has already been completed for this challenge', 'CHALLENGE_DAY_ALREADY_COMPLETED')
    }

    // Verify private proof media belongs to participant and is READY
    const media = await tx.media.findFirst({
      where: { id: mediaId, ownerUserId: userId, deletedAt: null, status: 'READY' }
    })
    if (!media) {
      throw new ApiError(400, 'Valid proof photo owned by participant is required', 'INVALID_PROOF_MEDIA')
    }

    let contentSha256 = media.contentSha256
    let normalizedSha256 = media.normalizedSha256
    let perceptualHash = media.perceptualHash
    let perceptualAlgo = media.perceptualAlgo
    if (!contentSha256 || !normalizedSha256) {
      const storedBytes = await readStoredPhoto(media, true)
      if (!storedBytes) {
        throw new ApiError(400, 'Proof image bytes could not be verified', 'PROOF_REQUIRED')
      }
      const storedSha = computeSha256(storedBytes)
      contentSha256 = contentSha256 ?? storedSha
      normalizedSha256 = normalizedSha256 ?? storedSha
      if (!perceptualHash) {
        perceptualHash = await computePerceptualHash(storedBytes)
        perceptualAlgo = perceptualHash ? PERCEPTUAL_ALGO : null
      }
      await updateMediaHashes(tx, media.id, {
        contentSha256,
        normalizedSha256,
        perceptualHash,
        perceptualAlgo
      })
    }

    // Create execution & proof inside transaction
    const execution = await tx.questExecution.create({
      data: {
        questId,
        userId,
        scheduleId,
        status: 'COMPLETED',
        scheduledAt: now,
        startedAt: now,
        completedAt: now,
        progressValue: 1,
        durationSeconds: 0
      }
    })

    const integrity = await evaluateProofIntegrity(tx, {
      userId,
      executionId: execution.id,
      contentSha256,
      normalizedSha256,
      perceptualHash
    })
    if (integrity.status === 'EXACT_DUPLICATE') {
      throw buildExactDuplicateError(integrity)
    }
    if (integrity.status === 'SIMILAR_PROOF' && !acknowledgeSimilarProof) {
      throw buildSimilarProofError(integrity)
    }

    const proof = await tx.questProof.create({
      data: {
        executionId: execution.id,
        mediaId: media.id,
        visibility: 'PRIVATE'
      }
    })

    await recordProofConsumption(tx, {
      userId,
      executionId: execution.id,
      proofId: proof.id,
      mediaId: media.id,
      contentSha256,
      normalizedSha256,
      perceptualHash,
      perceptualAlgo,
      consumedAt: now
    })

    await tx.challengeProgressLog.create({
      data: {
        challengeId,
        userId,
        executionId: execution.id,
        businessDay: todayKey
      }
    })

    const totalLogs = await tx.challengeProgressLog.count({
      where: { challengeId, userId }
    })

    const updatedMember = await tx.challengeMember.update({
      where: { id: member.id },
      data: { progress: totalLogs }
    })

    return {
      challenge,
      execution,
      proof,
      member: updatedMember,
      businessDay: todayKey,
      proofIntegrity: integrity
    }
  })

  if (result.challenge.conversationId) {
    conversationChanged(result.challenge.conversationId)
  }

  const detail = await getChallengeDailyDetail(userId, challengeId, now)
  return {
    executionId: result.execution.id,
    proofMediaId: result.proof.mediaId,
    businessDay: result.businessDay,
    progress: Number(result.member.progress),
    detail
  }
}

export const challengeExecutionService = {
  CHALLENGE_TZ,
  getEligibleBusinessDays,
  ensureChallengeParticipantActivityTx,
  getChallengeDailyDetail,
  completeChallengeDay
}
