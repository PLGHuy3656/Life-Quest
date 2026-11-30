import express from 'express'
import { aiSocialController } from './aiSocialController.js'
import { aiSocialValidation } from './aiSocialValidation.js'
import validate from '../../common/middleware/validate.js'
import authenticate from '../../common/middleware/authenticate.js'

const Router = express.Router()

// /api/v1/ai-social (Backend-mediated persistence boundary for Social AI)
Router.post('/group-assist', authenticate, validate(aiSocialValidation.groupAssist), aiSocialController.groupAssist)
Router.get('/friend-suggestions', authenticate, aiSocialController.friendSuggestions)
Router.post('/memories-collage', authenticate, validate(aiSocialValidation.memoriesCollage), aiSocialController.memoriesCollage)
Router.post('/challenge-rescue', authenticate, validate(aiSocialValidation.challengeRescue), aiSocialController.challengeRescue)

export const aiSocialRoute = Router
