import { StatusCodes } from 'http-status-codes'
import { albumsService } from './albumsService.js'

const listLibrary = async (req, res, next) => {
  try {
    const data = await albumsService.listPersonalMediaLibrary(req.user.id, req.query)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const listProofHistory = async (req, res, next) => {
  try {
    const data = await albumsService.listProofPhotoLibrary(req.user.id, req.query)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const createAlbum = async (req, res, next) => {
  try {
    const data = await albumsService.createAlbum(req.user.id, req.body)
    return res.status(StatusCodes.CREATED).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const listOwnAlbums = async (req, res, next) => {
  try {
    const data = await albumsService.listOwnAlbums(req.user.id)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const listFriendAlbums = async (req, res, next) => {
  try {
    const data = await albumsService.listFriendAlbums(req.user.id, req.params.userId)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const getAlbumDetail = async (req, res, next) => {
  try {
    const data = await albumsService.getAlbumDetail(req.user.id, req.params.albumId)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const updateAlbum = async (req, res, next) => {
  try {
    const data = await albumsService.updateAlbum(req.user.id, req.params.albumId, req.body)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const deleteAlbum = async (req, res, next) => {
  try {
    const data = await albumsService.deleteAlbum(req.user.id, req.params.albumId)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const addAlbumItem = async (req, res, next) => {
  try {
    const data = await albumsService.addAlbumItem(req.user.id, req.params.albumId, req.body)
    return res.status(StatusCodes.CREATED).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const removeAlbumItem = async (req, res, next) => {
  try {
    const data = await albumsService.removeAlbumItem(req.user.id, req.params.albumId, req.params.itemId)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const uploadAlbumPhoto = async (req, res, next) => {
  try {
    const caption = typeof req.query.caption === 'string' ? req.query.caption : null
    const data = await albumsService.uploadAndAddAlbumPhoto(
      req.user.id,
      req.params.albumId,
      req.body,
      req.get('Content-Type'),
      caption
    )
    return res.status(StatusCodes.CREATED).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const createMoment = async (req, res, next) => {
  try {
    const data = await albumsService.createMoment(req.user.id, req.body)
    return res.status(StatusCodes.CREATED).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const listOwnMoments = async (req, res, next) => {
  try {
    const data = await albumsService.listOwnMoments(req.user.id, req.query)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const listMomentsFeed = async (req, res, next) => {
  try {
    const data = await albumsService.listMomentsFeed(req.user.id, req.query)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const listFriendMoments = async (req, res, next) => {
  try {
    const data = await albumsService.listFriendMoments(req.user.id, req.params.userId, req.query)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const deleteMoment = async (req, res, next) => {
  try {
    const data = await albumsService.deleteMoment(req.user.id, req.params.momentId)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

const getMemories = async (req, res, next) => {
  try {
    const data = await albumsService.getPersonalMemories(req.user.id, req.query)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

export const albumsController = {
  listLibrary,
  listProofHistory,
  createAlbum,
  listOwnAlbums,
  listFriendAlbums,
  getAlbumDetail,
  updateAlbum,
  deleteAlbum,
  addAlbumItem,
  removeAlbumItem,
  uploadAlbumPhoto,
  createMoment,
  listOwnMoments,
  listMomentsFeed,
  listFriendMoments,
  deleteMoment,
  getMemories
}
