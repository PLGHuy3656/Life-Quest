import { StatusCodes } from 'http-status-codes'
import { gamificationService } from './gamificationService.js'
import { heartService } from './heartService.js'

// Lấy tổng quan gamification của người dùng
const getGamificationMe = async (req, res, next) => {
  try {
    const userId = req.user.id
    const overview = await gamificationService.getGamificationMe(userId)

    return res.status(StatusCodes.OK).json({
      success: true,
      data: overview
    })
  } catch (error) {
    next(error)
  }
}

// Lấy lịch sử biến động XP
const getXpTransactions = async (req, res, next) => {
  try {
    const userId = req.user.id
    const result = await gamificationService.getXpTransactions(userId, req.query)

    return res.status(StatusCodes.OK).json({
      success: true,
      data: result.transactions,
      pagination: result.pagination
    })
  } catch (error) {
    next(error)
  }
}

// Lấy lịch sử giao dịch Coin
const getCoinTransactions = async (req, res, next) => {
  try {
    const userId = req.user.id
    const result = await gamificationService.getCoinTransactions(userId, req.query)

    return res.status(StatusCodes.OK).json({
      success: true,
      data: result.transactions,
      pagination: result.pagination
    })
  } catch (error) {
    next(error)
  }
}

// Lấy lịch sử biến động Heart & đánh giá cuối ngày
const getHeartLedger = async (req, res, next) => {
  try {
    const userId = req.user.id
    const result = await gamificationService.getHeartLedger(userId, req.query)

    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const getHeartRecoveryStatus = async (req, res, next) => {
  try {
    const now = heartService.resolveHeartNow(req)
    const result = await heartService.getHeartRecoveryStatus(req.user.id, { now })
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const recoverHeartWithCoin = async (req, res, next) => {
  try {
    const now = heartService.resolveHeartNow(req)
    const idempotencyKey = req.get('x-idempotency-key') || req.body?.idempotencyKey || null
    const result = await heartService.recoverHeartWithCoin(req.user.id, { now, idempotencyKey })
    return res.status(result.idempotentReplay ? StatusCodes.OK : StatusCodes.CREATED).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const reconcileMyHearts = async (req, res, next) => {
  try {
    const now = heartService.resolveHeartNow(req)
    const result = await heartService.reconcileUserHearts(req.user.id, { now })
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const gamificationController = {
  getGamificationMe,
  getXpTransactions,
  getCoinTransactions,
  getHeartLedger,
  getHeartRecoveryStatus,
  recoverHeartWithCoin,
  reconcileMyHearts
}
