import express from 'express'
import { recommendationsController } from './recommendationsController.js'
import { recommendationsValidation } from './recommendationsValidation.js'
import validate from '../../common/middleware/validate.js'
import authenticate from '../../common/middleware/authenticate.js'

const Router = express.Router()

// /api/v1/recommendations (giữ nguyên toàn bộ route cũ + bổ sung refresh & dismiss của Nhánh 5B)
Router.get('/', authenticate, validate(recommendationsValidation.getRecommendations), recommendationsController.getRecommendations)
Router.post('/refresh', authenticate, validate(recommendationsValidation.refreshRecommendations), recommendationsController.refreshRecommendations)
Router.post('/:recommendationId/accept', authenticate, validate(recommendationsValidation.recommendationIdParam), recommendationsController.acceptRecommendation)
Router.post('/:recommendationId/reject', authenticate, validate(recommendationsValidation.recommendationIdParam), recommendationsController.rejectRecommendation)
Router.post('/:recommendationId/dismiss', authenticate, validate(recommendationsValidation.recommendationIdParam), recommendationsController.dismissRecommendation)

export const recommendationsRoute = Router
