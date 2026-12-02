import express from 'express'
import authenticate from '../../common/middleware/authenticate.js'
import ApiError from '../../common/errors/ApiError.js'
import { MAX_PHOTO_BYTES, UUID_PATTERN } from './mediaStorageAdapter.js'
import {
  getAlbumMediaPhoto,
  getMomentMediaPhoto,
  getPhoto,
  getSharedProofPhoto,
  putAvatar,
  removeAvatar,
  uploadExecutionPhoto,
  uploadMessagePhoto,
  uploadSocialPhoto
} from './mediaService.js'
import { albumsController } from '../albums/albumsController.js'
import { requireMessengerSession } from '../messages/messagesRoute.js'

const router = express.Router()
const body = express.raw({ limit: MAX_PHOTO_BYTES, type: ['image/jpeg', 'image/png', 'image/webp'], inflate: false })
const validId = (id) => {
  if (!UUID_PATTERN.test(id)) throw new ApiError(404, 'Photo unavailable', 'MEDIA_NOT_FOUND')
  return id
}

router.get('/library', authenticate, albumsController.listLibrary)
router.get('/proofs/history', authenticate, albumsController.listProofHistory)
router.put('/avatar', authenticate, body, async (req, res) => {
  const data = await putAvatar(req.user.id, req.body, req.get('Content-Type'))
  res.json({ success: true, data })
})
if (process.env.MESSENGER_ENABLED === 'true') {
  router.put('/messages', authenticate, requireMessengerSession, body, async (req, res) => {
    res.json({ success: true, data: await uploadMessagePhoto(req.user.id, req.body, req.get('Content-Type')) })
  })
  router.get('/messages/:mediaId', authenticate, requireMessengerSession, async (req, res) => {
    const data = await getPhoto(req.user.id, validId(req.params.mediaId), true)
    res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }).type('jpeg').send(data)
  })
  router.get('/proofs/:mediaId', authenticate, requireMessengerSession, async (req, res) => {
    const messageId = typeof req.query.messageId === 'string' ? validId(req.query.messageId) : null
    const data = await getSharedProofPhoto(req.user.id, validId(req.params.mediaId), messageId)
    res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }).type('jpeg').send(data)
  })
}
router.delete('/avatar', authenticate, async (req, res) => {
  res.json({ success: true, data: await removeAvatar(req.user.id) })
})
router.post('/social', authenticate, body, async (req, res) => {
  const data = await uploadSocialPhoto(req.user.id, req.body, req.get('Content-Type'))
  res.status(201).json({ success: true, data })
})
router.put('/executions/:executionId/proof', authenticate, body, async (req, res) => {
  const data = await uploadExecutionPhoto(req.user.id, validId(req.params.executionId), req.body, req.get('Content-Type'))
  res.json({ success: true, data })
})
router.get('/albums/:albumId/media/:mediaId', authenticate, async (req, res) => {
  const data = await getAlbumMediaPhoto(req.user.id, validId(req.params.albumId), validId(req.params.mediaId))
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }).type('jpeg').send(data)
})
router.get('/moments/:momentId', authenticate, async (req, res) => {
  const data = await getMomentMediaPhoto(req.user.id, validId(req.params.momentId))
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }).type('jpeg').send(data)
})
router.get('/:mediaId', authenticate, async (req, res) => {
  const data = await getPhoto(req.user.id, validId(req.params.mediaId))
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }).type('jpeg').send(data)
})

export const mediaRoute = router
