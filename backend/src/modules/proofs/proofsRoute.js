import express from 'express'
import { proofsController } from './proofsController.js'
import { proofsValidation } from './proofsValidation.js'
import validate from '../../common/middleware/validate.js'
import authenticate from '../../common/middleware/authenticate.js'

// Router cho /executions/:executionId/proofs
const executionProofsRouter = express.Router()

executionProofsRouter.route('/:executionId/proofs')
  .get(authenticate, validate(proofsValidation.getProofsByExecutionId), proofsController.getProofsByExecutionId)
  .post(authenticate, validate(proofsValidation.createProof), proofsController.createProof)

// Router cho /proofs/:proofId
const proofsRouter = express.Router()

proofsRouter.route('/:proofId')
  .delete(authenticate, validate(proofsValidation.deleteProof), proofsController.deleteProof)

proofsRouter.post('/:proofId/share', authenticate, validate(proofsValidation.shareProof), proofsController.shareProof)

// Upload ảnh minh chứng dạng raw binary để không cần thêm package upload.
const mediaRouter = express.Router()
mediaRouter.post('/uploads', authenticate, express.raw({
  type: 'image/*',
  limit: '8mb'
}), proofsController.uploadProofMedia)
mediaRouter.get(
  '/:mediaId/content',
  authenticate,
  validate(proofsValidation.getProofMediaContent),
  proofsController.getProofMediaContent
)
mediaRouter.delete(
  '/:mediaId',
  authenticate,
  validate(proofsValidation.getProofMediaContent),
  proofsController.deleteUploadedMedia
)

export const executionProofsRoute = executionProofsRouter
export const proofsRoute = proofsRouter
export const proofMediaRoute = mediaRouter
