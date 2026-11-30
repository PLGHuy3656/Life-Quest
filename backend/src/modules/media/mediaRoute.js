import express from 'express'
import authenticate from '../../common/middleware/authenticate.js'
import { mediaValidation } from './mediaValidation.js'
import { mediaController } from './mediaController.js'

const Router = express.Router()

Router.get('/', authenticate, mediaController.listMedia)
Router.post('/upload', authenticate, mediaValidation.handleUploadMiddleware, mediaController.uploadMedia)

export const mediaRoute = Router
