import express from 'express'
import authenticate from '../../common/middleware/authenticate.js'
import validate from '../../common/middleware/validate.js'
import { MAX_PHOTO_BYTES } from '../media/mediaStorageAdapter.js'
import { albumsController } from './albumsController.js'
import { albumsValidation } from './albumsValidation.js'

const rawPhotoBody = express.raw({
  limit: MAX_PHOTO_BYTES,
  type: ['image/jpeg', 'image/png', 'image/webp'],
  inflate: false
})

const albumsRouter = express.Router()
albumsRouter.use(authenticate)
albumsRouter.get('/', albumsController.listOwnAlbums)
albumsRouter.post('/', validate(albumsValidation.createAlbum), albumsController.createAlbum)
albumsRouter.get('/user/:userId', validate(albumsValidation.userIdParam), albumsController.listFriendAlbums)
albumsRouter.get('/:albumId', validate(albumsValidation.albumIdParam), albumsController.getAlbumDetail)
albumsRouter.patch('/:albumId', validate(albumsValidation.updateAlbum), albumsController.updateAlbum)
albumsRouter.delete('/:albumId', validate(albumsValidation.albumIdParam), albumsController.deleteAlbum)
albumsRouter.post('/:albumId/items', validate(albumsValidation.addAlbumItem), albumsController.addAlbumItem)
albumsRouter.delete('/:albumId/items/:itemId', validate(albumsValidation.removeAlbumItem), albumsController.removeAlbumItem)
albumsRouter.post('/:albumId/upload', validate(albumsValidation.albumIdParam), rawPhotoBody, albumsController.uploadAlbumPhoto)

const momentsRouter = express.Router()
momentsRouter.use(authenticate)
momentsRouter.get('/', albumsController.listOwnMoments)
momentsRouter.get('/feed', albumsController.listMomentsFeed)
momentsRouter.get('/user/:userId', validate(albumsValidation.userIdParam), albumsController.listFriendMoments)
momentsRouter.post('/', validate(albumsValidation.createMoment), albumsController.createMoment)
momentsRouter.delete('/:momentId', validate(albumsValidation.momentIdParam), albumsController.deleteMoment)

const memoriesRouter = express.Router()
memoriesRouter.use(authenticate)
memoriesRouter.get('/', albumsController.getMemories)

export {
  albumsRouter as albumsRoute,
  momentsRouter as momentsRoute,
  memoriesRouter as memoriesRoute
}
