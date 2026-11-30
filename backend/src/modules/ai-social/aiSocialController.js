import { StatusCodes } from 'http-status-codes'
import { aiSocialService } from './aiSocialService.js'

const groupAssist = async (req, res, next) => {
  try {
    const userId = req.user.id
    const actorName = req.user.username || req.user.email || 'Thành viên'
    const result = await aiSocialService.buildGroupAssist(userId, actorName, req.body)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const friendSuggestions = async (req, res, next) => {
  try {
    const result = await aiSocialService.getFriendSuggestions(req.user.id)
    return res.status(StatusCodes.OK).json({ success: true, data: result })
  } catch (error) {
    next(error)
  }
}

const memoriesCollage = async (req, res, next) => {
  try {
    const actorName = req.user.username || req.user.email || 'Thành viên'
    const result = await aiSocialService.buildMemoriesCollage(req.user.id, actorName, req.body)
    return res.status(StatusCodes.OK).json({ success: true, data: result })
  } catch (error) {
    next(error)
  }
}

const challengeRescue = async (req, res, next) => {
  try {
    const actorName = req.user.username || req.user.email || 'Thành viên'
    const result = await aiSocialService.evaluateChallengeRescue(req.user.id, actorName, req.body)
    return res.status(StatusCodes.OK).json({ success: true, data: result })
  } catch (error) {
    next(error)
  }
}

export const aiSocialController = {
  groupAssist,
  friendSuggestions,
  memoriesCollage,
  challengeRescue
}
