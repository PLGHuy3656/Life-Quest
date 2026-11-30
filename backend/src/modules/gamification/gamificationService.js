import { gamificationRepository } from './gamificationRepository.js'
import {
  DAILY_BONUS_COIN,
  DAILY_BONUS_XP,
  MAX_DAILY_BONUS_COUNT
} from './rewardFormula.js'
import { ensureUserDailyDefaults } from './dailyDefaultsSeed.js'
import { notificationsService } from '../notifications/notificationsService.js'
import { emitToUser } from '../../realtime/socketServer.js'
import prisma from '../../config/database.js'

const getBusinessDayStart = () => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  const dayStr = formatter.format(new Date())
  // Asia/Ho_Chi_Minh is UTC+7
  return new Date(`${dayStr}T00:00:00.000+07:00`)
}

// Lấy tổng quan gamification của người dùng
const getGamificationMe = async (userId) => {
  let record = await gamificationRepository.findUserGamification(userId)

  if (!record) {
    record = await gamificationRepository.createUserGamification(userId)
  }

  const totalXp = Number(record.totalXp)
  const level = record.level
  const coinBalance = Number(record.coinBalance)

  // Tính ngưỡng XP cho cấp độ hiện tại và cấp độ tiếp theo (mỗi cấp 100 XP)
  const currentLevelBaseXp = (level - 1) * 100
  const nextLevelXp = level * 100
  const progressPercentage = Math.min(100, Math.max(0, Math.round(((totalXp - currentLevelBaseXp) / 100) * 100)))

  return {
    totalXp,
    level,
    coinBalance,
    currentLevelBaseXp,
    nextLevelXp,
    progressPercentage
  }
}

// Lấy lịch sử biến động XP của người dùng
const getXpTransactions = async (userId, query = {}) => {
  const page = Number(query.page) || 1
  const limit = Number(query.limit) || 20
  const skip = (page - 1) * limit

  const { transactions, total } = await gamificationRepository.findXpTransactions(userId, {
    skip,
    take: limit,
    sourceType: query.sourceType
  })

  return {
    transactions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  }
}

// Lấy lịch sử giao dịch Coin của người dùng
const getCoinTransactions = async (userId, query = {}) => {
  const page = Number(query.page) || 1
  const limit = Number(query.limit) || 20
  const skip = (page - 1) * limit

  const { transactions, total } = await gamificationRepository.findCoinTransactions(userId, {
    skip,
    take: limit,
    transactionType: query.transactionType,
    sourceType: query.sourceType
  })

  // Format amount từ BigInt sang Number để tuần tự hóa JSON sạch sẽ
  const formattedTransactions = transactions.map((t) => ({
    ...t,
    amount: Number(t.amount)
  }))

  return {
    transactions: formattedTransactions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  }
}

// Cộng Bonus cố định +50 Coin / +50 XP (tối đa 2 lần/ngày toàn hệ thống, KHÔNG nhân Streak)
const claimDailyBonus = async (userId, { reason = 'Bonus hoạt động Daily', sourceId = null } = {}) => {
  const dayStart = getBusinessDayStart()

  const outcome = await prisma.$transaction(async (tx) => {
    const countToday = await tx.xpTransaction.count({
      where: {
        userId,
        sourceType: 'DAILY_BONUS',
        createdAt: { gte: dayStart }
      }
    })

    if (countToday >= MAX_DAILY_BONUS_COUNT) {
      return {
        granted: false,
        xp: 0,
        coin: 0,
        countToday,
        maxPerDay: MAX_DAILY_BONUS_COUNT,
        message: `Đã nhận đủ ${MAX_DAILY_BONUS_COUNT}/${MAX_DAILY_BONUS_COUNT} lượt Bonus hôm nay`
      }
    }

    const nextCount = countToday + 1
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    await tx.xpTransaction.create({
      data: {
        userId,
        amount: DAILY_BONUS_XP,
        sourceType: 'DAILY_BONUS',
        sourceId,
        idempotencyKey: `daily_bonus_xp_${userId}_${suffix}`,
        description: `${reason} (Lượt ${nextCount}/${MAX_DAILY_BONUS_COUNT} hôm nay — không nhân Streak)`
      }
    })
    await tx.coinTransaction.create({
      data: {
        userId,
        amount: BigInt(DAILY_BONUS_COIN),
        transactionType: 'EARNED',
        sourceType: 'DAILY_BONUS',
        sourceId,
        idempotencyKey: `daily_bonus_coin_${userId}_${suffix}`,
        description: `${reason} (Lượt ${nextCount}/${MAX_DAILY_BONUS_COUNT} hôm nay — không nhân Streak)`
      }
    })

    const upserted = await tx.userGamification.upsert({
      where: { userId },
      create: {
        userId,
        totalXp: BigInt(DAILY_BONUS_XP),
        level: Math.floor(DAILY_BONUS_XP / 100) + 1,
        coinBalance: BigInt(DAILY_BONUS_COIN)
      },
      update: {
        totalXp: { increment: BigInt(DAILY_BONUS_XP) },
        coinBalance: { increment: BigInt(DAILY_BONUS_COIN) }
      }
    })

    const expectedLevel = Math.floor(Number(upserted.totalXp) / 100) + 1
    let finalGamif = upserted
    if (upserted.level !== expectedLevel) {
      finalGamif = await tx.userGamification.update({
        where: { userId },
        data: { level: expectedLevel }
      })
    }

    return {
      granted: true,
      xp: DAILY_BONUS_XP,
      coin: DAILY_BONUS_COIN,
      countToday: nextCount,
      maxPerDay: MAX_DAILY_BONUS_COUNT,
      gamification: {
        totalXp: Number(finalGamif.totalXp),
        level: finalGamif.level,
        coinBalance: Number(finalGamif.coinBalance)
      }
    }
  })

  if (outcome.granted && outcome.gamification) {
    emitToUser(userId, 'gamification:updated', {
      ...outcome.gamification,
      bonusEarned: { xp: outcome.xp, coin: outcome.coin, countToday: outcome.countToday }
    })
    void notificationsService.notifyUser(userId, {
      type: 'DAILY_BONUS',
      title: `Nhận thưởng Bonus +${outcome.xp} XP & +${outcome.coin} Coin`,
      body: `Nhận thưởng Bonus +${outcome.xp} XP & +${outcome.coin} Coin (Lượt ${outcome.countToday}/${outcome.maxPerDay} hôm nay — không nhân Streak)`,
      data: { countToday: outcome.countToday, maxPerDay: outcome.maxPerDay }
    })
  }

  return outcome
}

const ensureDailyDefaults = async (userId) => {
  return await ensureUserDailyDefaults(userId)
}

export const gamificationService = {
  getGamificationMe,
  getXpTransactions,
  getCoinTransactions,
  claimDailyBonus,
  ensureDailyDefaults
}
