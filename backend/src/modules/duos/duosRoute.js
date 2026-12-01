import express from 'express'
import { duosController } from './duosController.js'
import { duosValidation } from './duosValidation.js'
import validate from '../../common/middleware/validate.js'
import authenticate from '../../common/middleware/authenticate.js'

const Router = express.Router()

// /api/v1/duos
Router.route('/')
  .get(authenticate, validate(duosValidation.getDuos), duosController.getDuos)
  .post(authenticate, validate(duosValidation.createDuo), duosController.createDuo)

// /api/v1/duos/claim-group-invite
Router.post('/claim-group-invite', authenticate, validate(duosValidation.claimGroupInvite), duosController.claimGroupInvite)

// /api/v1/duos/:duoId
Router.route('/:duoId')
  .get(authenticate, validate(duosValidation.duoIdParam), duosController.getDuoById)

// /api/v1/duos/:duoId/invitations
Router.post('/:duoId/invitations', authenticate, validate(duosValidation.invitePartner), duosController.invitePartner)

// /api/v1/duos/:duoId/invitations/:memberId/accept
Router.post('/:duoId/invitations/:memberId/accept', authenticate, validate(duosValidation.duoMemberParam), duosController.acceptDuoInvitation)

// /api/v1/duos/:duoId/invitations/:memberId/reject
Router.post('/:duoId/invitations/:memberId/reject', authenticate, validate(duosValidation.duoMemberParam), duosController.rejectDuoInvitation)

// /api/v1/duos/:duoId/leave
Router.post('/:duoId/leave', authenticate, validate(duosValidation.duoIdParam), duosController.leaveDuo)

// /api/v1/duos/:duoId/settle
Router.post('/:duoId/settle', authenticate, validate(duosValidation.duoIdParam), duosController.settleDuo)

// /api/v1/duos/:duoId/wager/propose
Router.post('/:duoId/wager/propose', authenticate, validate(duosValidation.proposeWager), duosController.proposeWager)

// /api/v1/duos/:duoId/wager/respond
Router.post('/:duoId/wager/respond', authenticate, validate(duosValidation.respondWager), duosController.respondWager)

// /api/v1/duos/:duoId/proofs
Router.route('/:duoId/proofs')
  .get(authenticate, validate(duosValidation.duoIdParam), duosController.getDuoProofs)
  .post(authenticate, validate(duosValidation.submitDuoProof), duosController.submitDuoProof)

export const duosRoute = Router
