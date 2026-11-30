import { StatusCodes } from 'http-status-codes'
import { mediaService } from './mediaService.js'

const uploadMedia = async (req, res, next) => {
  try {
    const userId = req.user.id
    const file = req.file || req.files?.file?.[0] || req.files?.image?.[0]
    const category = req.body?.category || req.body?.scope || req.query?.category || 'general'

    const result = await mediaService.uploadMedia(userId, file, category)

    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const listMedia = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { category, limit } = req.query
    const items = await mediaService.listUserMedia(userId, { category, limit })
    return res.status(StatusCodes.OK).json({
      success: true,
      data: items
    })
  } catch (error) {
    next(error)
  }
}

export const mediaController = {
  uploadMedia,
  listMedia
}
