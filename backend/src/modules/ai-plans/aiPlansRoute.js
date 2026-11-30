import express from 'express'
import { aiPlansController } from './aiPlansController.js'
import { aiPlansValidation } from './aiPlansValidation.js'
import validate from '../../common/middleware/validate.js'
import authenticate from '../../common/middleware/authenticate.js'

const Router = express.Router()

// /api/v1/ai-plans (giữ nguyên toàn bộ route cũ + bổ sung alias chuẩn Nhánh 5)
Router.route('/')
  .get(authenticate, aiPlansController.listAiPlans)
  .post(authenticate, validate(aiPlansValidation.createAiPlan), aiPlansController.createAiPlan)

// Alias Nhánh 5A: POST /api/v1/ai-plans/generate
Router.post('/generate', authenticate, validate(aiPlansValidation.createAiPlan), aiPlansController.createAiPlan)

Router.route('/:planId')
  .get(authenticate, validate(aiPlansValidation.planIdParam), aiPlansController.getAiPlanById)
  .patch(authenticate, validate(aiPlansValidation.updateAiPlan), aiPlansController.updateAiPlan)
  .delete(authenticate, validate(aiPlansValidation.planIdParam), aiPlansController.rejectAiPlan)

Router.post('/:planId/regenerate', authenticate, validate(aiPlansValidation.regenerateAiPlan), aiPlansController.regenerateAiPlan)
Router.post('/:planId/accept', authenticate, validate(aiPlansValidation.planIdParam), aiPlansController.acceptAiPlan)
// Alias Nhánh 5A: POST /api/v1/ai-plans/:planId/apply
Router.post('/:planId/apply', authenticate, validate(aiPlansValidation.planIdParam), aiPlansController.acceptAiPlan)
Router.post('/:planId/reject', authenticate, validate(aiPlansValidation.planIdParam), aiPlansController.rejectAiPlan)

export const aiPlansRoute = Router
