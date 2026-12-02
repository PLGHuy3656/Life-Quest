import prisma from '../../config/database.js'
import { getBusinessDayBoundaries } from '../../common/utils/businessDay.js'
import { eventBus } from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'

export const SOCIAL_STREAK_TIMEZONE = 'Asia/Ho_Chi_Minh'
export const FORMATION_TARGET_DAYS = 3

export function getSocialBusinessDay(now = new Date()) {
  return getBusinessDayBoundaries(now, SOCIAL_STREAK_TIMEZONE).todayDateKey
}

export function addBusinessDays(dayKey, deltaDays) {
  const [y, m, d] = dayKey.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays))
  return dt.toISOString().slice(0, 10)
}

export function diffBusinessDays(fromKey, toKey) {
  if (!fromKey || !toKey) return 0
  const [fy, fm, fd] = fromKey.split('-').map(Number)
  const [ty, tm, td] = toKey.split('-').map(Number)
  const fromUtc = Date.UTC(fy, fm - 1, fd)
  const toUtc = Date.UTC(ty, tm - 1, td)
  return Math.round((toUtc - fromUtc) / 86_400_000)
}

export function computeRequiredContributors(conversationType, eligibleMemberCount) {
  if (conversationType === 'DIRECT') return 2
  return Math.max(2, Math.ceil(eligibleMemberCount / 2))
}

async function acquireStreakLock(tx, conversationId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`social_streak:${conversationId}`}))`
}

/**
 * Chronological, idempotent daily evaluation for closed business days (< todayKey).
 * Never resets an active or forming streak while todayKey is still open.
 * Never deducts Heart or Coin. Always preserves longestStreak and historical rows.
 */
async function evaluateClosedDaysTx(tx, conversationId, now = new Date()) {
  const todayKey = getSocialBusinessDay(now)
  const yesterdayKey = addBusinessDays(todayKey, -1)

  const streak = await tx.conversationStreak.findUnique({ where: { conversationId } })
  if (!streak) return { streak: null, lostEvent: null }

  // Close all open past day snapshots strictly before todayKey
  await tx.conversationStreakDay.updateMany({
    where: {
      conversationId,
      closed: false,
      businessDay: { lt: todayKey }
    },
    data: { closed: true, evaluatedAt: now }
  })

  // Already evaluated through yesterday (idempotent)
  if (streak.lastEvaluatedDay && streak.lastEvaluatedDay >= yesterdayKey) {
    return { streak, lostEvent: null }
  }

  let updated = streak
  let lostEvent = null

  if (streak.lastQualifiedDay) {
    const gap = diffBusinessDays(streak.lastQualifiedDay, todayKey)
    // Gap >= 2 means at least one closed day (yesterday or earlier) failed to qualify
    if (gap >= 2 && (streak.currentStreak > 0 || streak.formationDays > 0 || streak.status === 'ACTIVE')) {
      const previousStreak = streak.currentStreak
      updated = await tx.conversationStreak.update({
        where: { conversationId },
        data: {
          status: 'LOST',
          formationDays: 0,
          currentStreak: 0,
          lostAt: now,
          lastEvaluatedDay: yesterdayKey
        }
      })
      lostEvent = {
        eventId: `social_streak_lost:${conversationId}:${yesterdayKey}`,
        conversationId,
        previousStreak,
        longestStreak: updated.longestStreak,
        closedDay: yesterdayKey,
        occurredAt: now.toISOString()
      }
    } else {
      updated = await tx.conversationStreak.update({
        where: { conversationId },
        data: { lastEvaluatedDay: yesterdayKey }
      })
    }
  } else {
    updated = await tx.conversationStreak.update({
      where: { conversationId },
      data: { lastEvaluatedDay: yesterdayKey }
    })
  }

  return { streak: updated, lostEvent }
}

/**
 * Automatically initializes and updates ConversationStreak on an authorized completed activity contribution.
 * Enforces max 1 qualifying contribution per (conversationId, userId, businessDay).
 */
async function recordContributionTx(tx, { conversation, userId, executionId, questId, messageId, now = new Date() }) {
  await acquireStreakLock(tx, conversation.id)
  const todayKey = getSocialBusinessDay(now)

  // Ensure ConversationStreak exists automatically (NEVER fail because no streak exists!)
  let streak = await tx.conversationStreak.findUnique({ where: { conversationId: conversation.id } })
  if (!streak) {
    streak = await tx.conversationStreak.create({
      data: {
        conversationId: conversation.id,
        status: 'FORMING',
        formationDays: 0,
        currentStreak: 0,
        longestStreak: 0
      }
    })
  }

  const evalResult = await evaluateClosedDaysTx(tx, conversation.id, now)
  streak = evalResult.streak || streak

  // Deterministic daily membership snapshot (active members only; pending group invitations excluded!)
  let dayRow = await tx.conversationStreakDay.findUnique({
    where: { conversationId_businessDay: { conversationId: conversation.id, businessDay: todayKey } }
  })
  if (!dayRow) {
    const activeMemberCount = await tx.conversationMember.count({
      where: { conversationId: conversation.id, leftAt: null }
    })
    const eligibleMemberCount = conversation.type === 'DIRECT' ? 2 : Math.max(2, activeMemberCount)
    const requiredContributors = computeRequiredContributors(conversation.type, eligibleMemberCount)
    dayRow = await tx.conversationStreakDay.create({
      data: {
        conversationId: conversation.id,
        businessDay: todayKey,
        eligibleMemberCount,
        requiredContributors,
        contributorCount: 0,
        qualified: false,
        closed: false
      }
    })
  }

  // Idempotent contribution per (conversationId, userId, businessDay)
  const existingContrib = await tx.conversationStreakContribution.findUnique({
    where: {
      conversationId_userId_businessDay: {
        conversationId: conversation.id,
        userId,
        businessDay: todayKey
      }
    }
  })

  let newlyRecorded = false
  if (!existingContrib) {
    await tx.conversationStreakContribution.create({
      data: {
        conversationId: conversation.id,
        userId,
        businessDay: todayKey,
        executionId,
        questId,
        messageId
      }
    })
    newlyRecorded = true
  } else if (existingContrib.revokedAt) {
    await tx.conversationStreakContribution.update({
      where: { id: existingContrib.id },
      data: { executionId, questId, messageId, revokedAt: null }
    })
    newlyRecorded = true
  }

  const activeContributorCount = await tx.conversationStreakContribution.count({
    where: { conversationId: conversation.id, businessDay: todayKey, revokedAt: null }
  })

  const meetsThreshold = activeContributorCount >= dayRow.requiredContributors
  const eventsToEmit = []
  if (evalResult.lostEvent) {
    eventsToEmit.push({ type: EVENT_TYPES.SOCIAL_STREAK_LOST, payload: evalResult.lostEvent })
  }
  if (newlyRecorded) {
    eventsToEmit.push({
      type: EVENT_TYPES.SOCIAL_STREAK_CONTRIBUTION,
      payload: {
        eventId: `social_streak_contrib:${conversation.id}:${userId}:${todayKey}`,
        conversationId: conversation.id,
        userId,
        businessDay: todayKey,
        executionId,
        messageId,
        contributorCount: activeContributorCount,
        requiredContributors: dayRow.requiredContributors
      }
    })
  }

  if (meetsThreshold && !dayRow.qualified) {
    dayRow = await tx.conversationStreakDay.update({
      where: { id: dayRow.id },
      data: { contributorCount: activeContributorCount, qualified: true }
    })

    const yesterdayKey = addBusinessDays(todayKey, -1)
    const isConsecutive = streak.lastQualifiedDay === yesterdayKey

    if (streak.status === 'ACTIVE' && isConsecutive) {
      const nextCurrent = streak.currentStreak + 1
      const nextLongest = Math.max(streak.longestStreak, nextCurrent)
      streak = await tx.conversationStreak.update({
        where: { conversationId: conversation.id },
        data: {
          status: 'ACTIVE',
          formationDays: FORMATION_TARGET_DAYS,
          currentStreak: nextCurrent,
          longestStreak: nextLongest,
          lastQualifiedDay: todayKey,
          lostAt: null
        }
      })
      eventsToEmit.push({
        type: EVENT_TYPES.SOCIAL_STREAK_EXTENDED,
        payload: {
          eventId: `social_streak_extended:${conversation.id}:${todayKey}`,
          conversationId: conversation.id,
          businessDay: todayKey,
          currentStreak: nextCurrent,
          longestStreak: nextLongest
        }
      })
    } else {
      const nextFormation = isConsecutive ? Math.min(FORMATION_TARGET_DAYS, streak.formationDays + 1) : 1
      if (nextFormation >= FORMATION_TARGET_DAYS) {
        const nextLongest = Math.max(streak.longestStreak, FORMATION_TARGET_DAYS)
        streak = await tx.conversationStreak.update({
          where: { conversationId: conversation.id },
          data: {
            status: 'ACTIVE',
            formationDays: FORMATION_TARGET_DAYS,
            currentStreak: FORMATION_TARGET_DAYS,
            longestStreak: nextLongest,
            lastQualifiedDay: todayKey,
            lostAt: null
          }
        })
        eventsToEmit.push({
          type: EVENT_TYPES.SOCIAL_STREAK_FORMED,
          payload: {
            eventId: `social_streak_formed:${conversation.id}:${todayKey}`,
            conversationId: conversation.id,
            businessDay: todayKey,
            currentStreak: FORMATION_TARGET_DAYS,
            longestStreak: nextLongest
          }
        })
      } else {
        streak = await tx.conversationStreak.update({
          where: { conversationId: conversation.id },
          data: {
            status: 'FORMING',
            formationDays: nextFormation,
            currentStreak: 0,
            lastQualifiedDay: todayKey,
            lostAt: null
          }
        })
      }
    }
  } else {
    dayRow = await tx.conversationStreakDay.update({
      where: { id: dayRow.id },
      data: { contributorCount: activeContributorCount }
    })
  }

  return { streak, day: dayRow, newlyRecorded, eventsToEmit }
}

/**
 * Recall policy:
 * - Only affects an OPEN business day (businessDay === todayKey && !day.closed).
 * - Closed historical days are NOT rewritten by ordinary message recall.
 * - If another non-recalled qualifying message by the same user exists for todayKey, rebinds to it.
 */
async function handleContributionRecalledTx(tx, { conversationId, userId, messageId, now = new Date() }) {
  await acquireStreakLock(tx, conversationId)
  const contrib = await tx.conversationStreakContribution.findFirst({
    where: { conversationId, userId, messageId, revokedAt: null }
  })
  if (!contrib) return null

  const todayKey = getSocialBusinessDay(now)
  const dayRow = await tx.conversationStreakDay.findUnique({
    where: { conversationId_businessDay: { conversationId, businessDay: contrib.businessDay } }
  })
  // Never rewrite finalized/closed historical streak days
  if (!dayRow || dayRow.closed || contrib.businessDay !== todayKey) {
    return null
  }

  // Check if user has another non-recalled qualifying message on this open day
  const { start: dayStart, end: dayEnd } = getBusinessDayBoundaries(now, SOCIAL_STREAK_TIMEZONE)
  const fallbackMsg = await tx.message.findFirst({
    where: {
      conversationId,
      senderId: userId,
      id: { not: messageId },
      recalledAt: null,
      deletedAt: null,
      type: { in: ['SHARED_COMPLETED_ACTIVITY', 'PROOF_SHARE'] },
      activityRefType: 'COMPLETED_EXECUTION',
      createdAt: { gte: dayStart, lte: dayEnd }
    },
    orderBy: { createdAt: 'desc' }
  })

  if (fallbackMsg) {
    await tx.conversationStreakContribution.update({
      where: { id: contrib.id },
      data: { messageId: fallbackMsg.id, executionId: fallbackMsg.activityRefId || contrib.executionId }
    })
    return { rebound: true }
  }

  // Otherwise revoke the open-day contribution
  await tx.conversationStreakContribution.update({
    where: { id: contrib.id },
    data: { revokedAt: now }
  })

  const remainingCount = await tx.conversationStreakContribution.count({
    where: { conversationId, businessDay: todayKey, revokedAt: null }
  })

  if (dayRow.qualified && remainingCount < dayRow.requiredContributors) {
    await tx.conversationStreakDay.update({
      where: { id: dayRow.id },
      data: { contributorCount: remainingCount, qualified: false }
    })

    const streak = await tx.conversationStreak.findUnique({ where: { conversationId } })
    if (streak && streak.lastQualifiedDay === todayKey) {
      const yesterdayKey = addBusinessDays(todayKey, -1)
      const prevDay = await tx.conversationStreakDay.findUnique({
        where: { conversationId_businessDay: { conversationId, businessDay: yesterdayKey } }
      })
      const hadPrevQualified = Boolean(prevDay?.qualified)
      if (streak.currentStreak > FORMATION_TARGET_DAYS) {
        await tx.conversationStreak.update({
          where: { conversationId },
          data: {
            currentStreak: streak.currentStreak - 1,
            lastQualifiedDay: hadPrevQualified ? yesterdayKey : null
          }
        })
      } else if (streak.currentStreak === FORMATION_TARGET_DAYS) {
        await tx.conversationStreak.update({
          where: { conversationId },
          data: {
            status: 'FORMING',
            formationDays: hadPrevQualified ? FORMATION_TARGET_DAYS - 1 : 0,
            currentStreak: 0,
            lastQualifiedDay: hadPrevQualified ? yesterdayKey : null
          }
        })
      } else {
        const nextForm = Math.max(0, streak.formationDays - 1)
        await tx.conversationStreak.update({
          where: { conversationId },
          data: {
            status: 'FORMING',
            formationDays: nextForm,
            lastQualifiedDay: nextForm > 0 && hadPrevQualified ? yesterdayKey : null
          }
        })
      }
    }
  } else {
    await tx.conversationStreakDay.update({
      where: { id: dayRow.id },
      data: { contributorCount: remainingCount }
    })
  }

  return { revoked: true, remainingCount }
}

function emitStreakEvents(events = []) {
  for (const evt of events) {
    try {
      eventBus.emit(evt.type, evt.payload)
    } catch {
      // Domain state already committed; never fail request on listener error
    }
  }
}

async function getConversationStreakStatus(conversationId, viewerId, nowInput = new Date()) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput)
  const todayKey = getSocialBusinessDay(now)
  const result = await prisma.$transaction(async (tx) => {
    await acquireStreakLock(tx, conversationId)
    const conv = await tx.conversation.findUnique({
      where: { id: conversationId },
      include: { members: { where: { leftAt: null }, select: { userId: true } } }
    })
    if (!conv) return null

    const evalRes = await evaluateClosedDaysTx(tx, conversationId, now)
    const streak = evalRes.streak
    const dayRow = await tx.conversationStreakDay.findUnique({
      where: { conversationId_businessDay: { conversationId, businessDay: todayKey } }
    })
    const todayContribs = await tx.conversationStreakContribution.findMany({
      where: { conversationId, businessDay: todayKey, revokedAt: null },
      select: { userId: true, executionId: true, messageId: true, createdAt: true }
    })

    const eligibleCount = dayRow
      ? dayRow.eligibleMemberCount
      : conv.type === 'DIRECT'
        ? 2
        : Math.max(2, conv.members.length)
    const requiredContributors = dayRow
      ? dayRow.requiredContributors
      : computeRequiredContributors(conv.type, eligibleCount)
    const contributorCount = todayContribs.length
    const remainingContributors = Math.max(0, requiredContributors - contributorCount)
    const contributedByMe = todayContribs.some((c) => c.userId === viewerId)
    const qualifiedToday = Boolean(dayRow?.qualified)

    return {
      lostEvent: evalRes.lostEvent,
      summary: {
        conversationId,
        conversationType: conv.type,
        timezone: SOCIAL_STREAK_TIMEZONE,
        businessDay: todayKey,
        status: streak?.status || 'FORMING',
        formationDays: streak?.formationDays ?? 0,
        formationTarget: FORMATION_TARGET_DAYS,
        currentStreak: streak?.currentStreak ?? 0,
        longestStreak: streak?.longestStreak ?? 0,
        lastQualifiedDay: streak?.lastQualifiedDay ?? null,
        lostAt: streak?.lostAt ? streak.lostAt.toISOString() : null,
        eligibleMemberCount: eligibleCount,
        requiredContributors,
        todayContributorCount: contributorCount,
        remainingContributors,
        todayQualified: qualifiedToday,
        todayContributedByMe: contributedByMe,
        todayContributorUserIds: todayContribs.map((c) => c.userId),
        pendingToday: Boolean((streak?.currentStreak ?? 0) > 0 && !qualifiedToday)
      }
    }
  })

  if (!result) return null
  if (result.lostEvent) {
    emitStreakEvents([{ type: EVENT_TYPES.SOCIAL_STREAK_LOST, payload: result.lostEvent }])
  }
  return result.summary
}

async function evaluateConversationStreakNow(conversationId, nowInput = new Date()) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput)
  const result = await prisma.$transaction(async (tx) => {
    await acquireStreakLock(tx, conversationId)
    return evaluateClosedDaysTx(tx, conversationId, now)
  })
  if (result.lostEvent) {
    emitStreakEvents([{ type: EVENT_TYPES.SOCIAL_STREAK_LOST, payload: result.lostEvent }])
  }
  return result.streak
}

async function reconcileAllSocialStreaks(nowInput = new Date()) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput)
  const candidates = await prisma.conversationStreak.findMany({
    where: {
      OR: [
        { status: 'ACTIVE' },
        { status: 'FORMING', formationDays: { gt: 0 } }
      ]
    },
    select: { conversationId: true }
  })

  let checked = 0
  let brokenCount = 0
  for (const row of candidates) {
    checked += 1
    const updated = await evaluateConversationStreakNow(row.conversationId, now)
    if (updated?.status === 'LOST') {
      brokenCount += 1
    }
  }
  return { checked, brokenCount }
}

export const socialStreakService = {
  SOCIAL_STREAK_TIMEZONE,
  FORMATION_TARGET_DAYS,
  getSocialBusinessDay,
  addBusinessDays,
  diffBusinessDays,
  computeRequiredContributors,
  recordContributionTx,
  handleContributionRecalledTx,
  evaluateClosedDaysTx,
  evaluateConversationStreakNow,
  reconcileAllSocialStreaks,
  getConversationStreakStatus,
  emitStreakEvents
}
