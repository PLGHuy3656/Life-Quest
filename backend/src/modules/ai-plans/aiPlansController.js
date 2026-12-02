import { StatusCodes } from 'http-status-codes'
import { aiPlansService } from './aiPlansService.js'

const getStatus = async (_req, res, next) => {
  try {
    const status = aiPlansService.getStatus()
    return res.status(StatusCodes.OK).json({
      success: true,
      data: status
    })
  } catch (error) {
    next(error)
  }
}

const listAiPlans = async (req, res, next) => {
  try {
    const userId = req.user.id
    const plans = await aiPlansService.listAiPlans(userId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: plans
    })
  } catch (error) {
    next(error)
  }
}

const createAiPlan = async (req, res, next) => {
  try {
    const userId = req.user.id
    const plan = await aiPlansService.createAiPlan(userId, req.body)
    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: plan
    })
  } catch (error) {
    next(error)
  }
}

const getAiPlanById = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { planId } = req.params
    const plan = await aiPlansService.getAiPlanById(userId, planId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: plan
    })
  } catch (error) {
    next(error)
  }
}

const regenerateAiPlan = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { planId } = req.params
    const { feedback } = req.body
    const plan = await aiPlansService.regenerateAiPlan(userId, planId, feedback)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: plan
    })
  } catch (error) {
    next(error)
  }
}

const updateAiPlan = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { planId } = req.params
    const { generatedPlan } = req.body
    const plan = await aiPlansService.updateAiPlan(userId, planId, generatedPlan)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: plan
    })
  } catch (error) {
    next(error)
  }
}

const acceptAiPlan = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { planId } = req.params
    const result = await aiPlansService.acceptAiPlan(userId, planId)
    return res.status(StatusCodes.OK).json({
      ...result,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const rejectAiPlan = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { planId } = req.params
    const result = await aiPlansService.rejectAiPlan(userId, planId)
    return res.status(StatusCodes.OK).json(result)
  } catch (error) {
    next(error)
  }
}

export const aiPlansController = {
  getStatus,
  listAiPlans,
  createAiPlan,
  getAiPlanById,
  regenerateAiPlan,
  updateAiPlan,
  acceptAiPlan,
  rejectAiPlan
}
