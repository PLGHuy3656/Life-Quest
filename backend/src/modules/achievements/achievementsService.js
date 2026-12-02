import prisma from '../../config/database.js'
import { achievementsRepository } from './achievementsRepository.js'
import { ensureAchievementsSeeded } from './achievementsCatalogSeed.js'
import { acquireUserEconomyLock } from '../../common/locks/accountLocks.js'
import eventBus from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'
import { outboxRepository } from '../outbox/outboxRepository.js'
import { isOutboxV2Enabled } from '../outbox/outboxContract.js'
import ApiError from '../../common/errors/ApiError.js'

/**
 * Computes real authoritative metrics from PostgreSQL for a user.
 * Never invents counts or relies on client-submitted progress.
 */
async function computeUserAchievementMetrics(userId, db = prisma) {
  const [
    completedTasks,
    completedHabits,
    completedGoals,
    streaks,
    activeSocialStreaks,
    collabCount,
    challengeCount,
    ownedCosmetics,
    proofPhotos
  ] = await Promise.all([
    db.questExecution.count({ where: { userId, status: 'COMPLETED' } }),
    db.questExecution.count({
      where: {
        userId,
        status: 'COMPLETED',
        quest: { schedules: { some: { scheduleType: 'RECURRING' } } }
      }
    }),
    db.goal.count({ where: { userId, status: 'COMPLETED' } }),
    db.streak.findMany({ where: { userId }, select: { longestCount: true, currentCount: true } }),
    db.conversationStreak.count({
      where: {
        status: 'ACTIVE',
        conversation: {
          members: { some: { userId, leftAt: null } }
        }
      }
    }),
    db.activityCollaborationParticipant.count({ where: { userId, status: 'ACCEPTED' } }),
    db.challengeMember.count({ where: { userId, status: { in: ['ACCEPTED', 'COMPLETED'] } } }),
    db.userInventory.count({ where: { userId } }),
    db.questProof.count({ where: { deletedAt: null, execution: { userId, status: 'COMPLETED' } } })
  ])

  const longestStreak = streaks.reduce(
    (max, s) => Math.max(max, Number(s.longestCount || 0), Number(s.currentCount || 0)),
    0
  )

  return {
    COMPLETED_TASKS: completedTasks,
    COMPLETED_HABITS: completedHabits,
    COMPLETED_GOALS: completedGoals,
    LONGEST_STREAK: longestStreak,
    ACTIVE_SOCIAL_STREAKS: activeSocialStreaks,
    COLLAB_OR_CHALLENGE_COUNT: collabCount + challengeCount,
    OWNED_COSMETICS: ownedCosmetics,
    PROOF_PHOTOS: proofPhotos
  }
}

/**
 * Authoritative Achievement Evaluation Engine (INT-01H):
 * - Evaluates all active achievements against real PostgreSQL activity metrics.
 * - Uses `acquireUserEconomyLock` so each achievement unlocks and (if explicitly configured
 *   with approved rewardXp/rewardCoin > 0) grants reward AT MOST ONCE.
 * - All default seeded achievements have `rewardXp = 0, rewardCoin = 0` to prevent silent
 *   retroactive currency inflation for existing users.
 */
const evaluateAchievementsForUser = async (userId, { emitNotifications = true } = {}) => {
  await ensureAchievementsSeeded()
  const metrics = await computeUserAchievementMetrics(userId)

  const newlyUnlocked = await prisma.$transaction(async (tx) => {
    await acquireUserEconomyLock(tx, userId)

    const [achievements, existingRows] = await Promise.all([
      tx.achievement.findMany({ where: { isActive: true } }),
      tx.userAchievement.findMany({ where: { userId } })
    ])
    const existingMap = new Map(existingRows.map((r) => [r.achievementId, r]))
    const unlockedNow = []
    const now = new Date()

    for (const ach of achievements) {
      const cfg = ach.conditionConfig || {}
      const metricKey = cfg.metric
      const target = Math.max(1, Number(cfg.target || 1))
      const rawCurrent = metricKey && metrics[metricKey] !== undefined ? Number(metrics[metricKey]) : 0
      const progress = Math.min(target, rawCurrent)
      const existing = existingMap.get(ach.id)

      if (existing?.unlockedAt) {
        if (Number(existing.progress) !== progress) {
          await tx.userAchievement.update({
            where: { id: existing.id },
            data: { progress }
          })
        }
        continue
      }

      const qualifies = rawCurrent >= target
      if (existing) {
        await tx.userAchievement.update({
          where: { id: existing.id },
          data: {
            progress,
            ...(qualifies ? { unlockedAt: now } : {})
          }
        })
      } else {
        await tx.userAchievement.create({
          data: {
            userId,
            achievementId: ach.id,
            progress,
            unlockedAt: qualifies ? now : null
          }
        })
      }

      if (qualifies) {
        // Grant explicitly approved rewards AT MOST ONCE via deterministic idempotency key
        if (ach.rewardXp > 0 || ach.rewardCoin > 0) {
          const idemKey = `achievement_reward:${userId}:${ach.code}`
          if (ach.rewardCoin > 0) {
            const existsCoin = await tx.coinTransaction.findUnique({ where: { idempotencyKey: idemKey } })
            if (!existsCoin) {
              await tx.userGamification.upsert({
                where: { userId },
                create: { userId, totalXp: BigInt(0), level: 1, coinBalance: BigInt(ach.rewardCoin) },
                update: { coinBalance: { increment: BigInt(ach.rewardCoin) } }
              })
              await tx.coinTransaction.create({
                data: {
                  userId,
                  amount: BigInt(ach.rewardCoin),
                  transactionType: 'EARNED',
                  sourceType: 'ACHIEVEMENT',
                  sourceId: ach.id,
                  idempotencyKey: idemKey,
                  description: `Mở khóa thành tựu: ${ach.name}`
                }
              })
            }
          }
          if (ach.rewardXp > 0) {
            const existsXp = await tx.xpTransaction.findUnique({ where: { idempotencyKey: idemKey } })
            if (!existsXp) {
              await tx.userGamification.upsert({
                where: { userId },
                create: { userId, totalXp: BigInt(ach.rewardXp), level: 1, coinBalance: BigInt(0) },
                update: { totalXp: { increment: BigInt(ach.rewardXp) } }
              })
              await tx.xpTransaction.create({
                data: {
                  userId,
                  amount: ach.rewardXp,
                  sourceType: 'ACHIEVEMENT',
                  sourceId: ach.id,
                  idempotencyKey: idemKey,
                  description: `Mở khóa thành tựu: ${ach.name}`
                }
              })
            }
          }
        }

        if (emitNotifications && isOutboxV2Enabled()) {
          await outboxRepository.enqueueOutboxEvent(tx, {
            eventType: EVENT_TYPES.ACHIEVEMENT_UNLOCKED,
            actorId: userId,
            audienceUserIds: [userId],
            resourceType: 'ACHIEVEMENT',
            resourceId: ach.id,
            idempotencyKey: `ach_unlock:${userId}:${ach.code}`,
            payload: { achievementCode: ach.code, achievementName: ach.name, type: ach.type }
          })
        }

        unlockedNow.push({
          id: ach.id,
          code: ach.code,
          name: ach.name,
          type: ach.type,
          rewardXp: ach.rewardXp,
          rewardCoin: ach.rewardCoin,
          unlockedAt: now
        })
      }
    }

    return unlockedNow
  })

  if (emitNotifications) {
    for (const ach of newlyUnlocked) {
      eventBus.emit(EVENT_TYPES.ACHIEVEMENT_UNLOCKED, {
        userId,
        achievementId: ach.id,
        code: ach.code,
        name: ach.name,
        type: ach.type,
        unlockedAt: ach.unlockedAt.toISOString()
      })
    }
  }

  return newlyUnlocked
}

const formatAchievementRow = (ach, userAch) => {
  const cfg = ach.conditionConfig || {}
  const target = Math.max(1, Number(cfg.target || 1))
  const isUnlocked = Boolean(userAch?.unlockedAt)
  const progress = Math.min(target, Number(userAch?.progress || 0))

  if (ach.isHidden && !isUnlocked) {
    return {
      id: ach.id,
      code: ach.code,
      name: 'Thành tựu ẩn',
      description: 'Tiếp tục khám phá và hoàn thành nhiệm vụ để mở khóa bí mật này',
      type: ach.type,
      tier: cfg.tier || 'Đồng',
      tone: cfg.tone || 'teal',
      isHidden: true,
      rewardXp: ach.rewardXp,
      rewardCoin: ach.rewardCoin,
      progress,
      target,
      isUnlocked: false,
      unlockedAt: null
    }
  }

  return {
    id: ach.id,
    code: ach.code,
    name: ach.name,
    description: ach.description,
    iconMedia: ach.iconMedia ?? null,
    type: ach.type,
    tier: cfg.tier || 'Đồng',
    tone: cfg.tone || 'teal',
    isHidden: ach.isHidden,
    rewardXp: ach.rewardXp,
    rewardCoin: ach.rewardCoin,
    progress,
    target,
    isUnlocked,
    unlockedAt: userAch?.unlockedAt || null
  }
}

const getAchievements = async (userId) => {
  await ensureAchievementsSeeded()
  const [achievements, userAchievements] = await Promise.all([
    achievementsRepository.findAllActiveAchievements(),
    achievementsRepository.findUserAchievements(userId)
  ])

  const userProgressMap = new Map(userAchievements.map((ua) => [ua.achievementId, ua]))
  return achievements.map((ach) => formatAchievementRow(ach, userProgressMap.get(ach.id)))
}

const getAchievementById = async (userId, achievementId) => {
  await ensureAchievementsSeeded()
  const achievement = await achievementsRepository.findAchievementById(achievementId)

  if (!achievement || !achievement.isActive) {
    throw new ApiError(404, 'Achievement not found', 'ACHIEVEMENT_NOT_FOUND')
  }

  const userAchievement = await achievementsRepository.findUserAchievement(userId, achievementId)
  return formatAchievementRow(achievement, userAchievement)
}

const getMyAchievements = async (userId) => {
  // Re-sync progress from real persisted activities (never awards invented rewards for opening UI)
  await evaluateAchievementsForUser(userId, { emitNotifications: false })
  return await getAchievements(userId)
}

export const achievementsService = {
  evaluateAchievementsForUser,
  getAchievements,
  getAchievementById,
  getMyAchievements
}
