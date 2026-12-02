import { StatusCodes } from 'http-status-codes'
import { rewardsService } from './rewardsService.js'

const getRewards = async (req, res, next) => {
  try {
    const rewards = await rewardsService.getRewards(req.user.id, req.query)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: rewards
    })
  } catch (error) {
    next(error)
  }
}

const getRewardById = async (req, res, next) => {
  try {
    const { rewardId } = req.params
    const reward = await rewardsService.getRewardById(req.user.id, rewardId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: reward
    })
  } catch (error) {
    next(error)
  }
}

const purchaseReward = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { rewardId } = req.params
    const idempotencyKey = req.get('x-idempotency-key') || req.body?.idempotencyKey || null
    const result = await rewardsService.purchaseReward(userId, rewardId, { idempotencyKey })
    return res.status(result.idempotentReplay ? StatusCodes.OK : StatusCodes.CREATED).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const getPurchaseHistory = async (req, res, next) => {
  try {
    const result = await rewardsService.getPurchaseHistory(req.user.id, req.query)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const getInventory = async (req, res, next) => {
  try {
    const userId = req.user.id
    const inventory = await rewardsService.getInventory(userId, req.query)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: inventory
    })
  } catch (error) {
    next(error)
  }
}

const equipItem = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { itemId } = req.params
    const item = await rewardsService.equipItem(userId, itemId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: item
    })
  } catch (error) {
    next(error)
  }
}

const unequipItem = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { itemId } = req.params
    const item = await rewardsService.unequipItem(userId, itemId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: item
    })
  } catch (error) {
    next(error)
  }
}

const saveWardrobeLoadout = async (req, res, next) => {
  try {
    const result = await rewardsService.saveWardrobeLoadout(req.user.id, req.body?.slots || {})
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const checkoutRewards = async (req, res, next) => {
  try {
    const userId = req.user.id
    const itemIds = req.body?.itemIds || []
    const idempotencyKey = req.get('x-idempotency-key') || req.body?.idempotencyKey || null
    const result = await rewardsService.checkoutRewards(userId, itemIds, { idempotencyKey })
    return res.status(result.idempotentReplay ? StatusCodes.OK : StatusCodes.CREATED).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const rewardsController = {
  getRewards,
  getRewardById,
  purchaseReward,
  checkoutRewards,
  getPurchaseHistory,
  getInventory,
  equipItem,
  unequipItem,
  saveWardrobeLoadout
}
