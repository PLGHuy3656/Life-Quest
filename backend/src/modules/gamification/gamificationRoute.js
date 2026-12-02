import express from 'express'
import { gamificationController } from './gamificationController.js'
import { gamificationValidation } from './gamificationValidation.js'
import validate from '../../common/middleware/validate.js'
import authenticate from '../../common/middleware/authenticate.js'

const Router = express.Router()

// /api/v1/gamification/me
Router.get('/me', authenticate, validate(gamificationValidation.getGamificationMe), gamificationController.getGamificationMe)

// /api/v1/gamification/me/xp-transactions
Router.get('/me/xp-transactions', authenticate, validate(gamificationValidation.getXpTransactions), gamificationController.getXpTransactions)

// /api/v1/gamification/me/coin-transactions
Router.get('/me/coin-transactions', authenticate, validate(gamificationValidation.getCoinTransactions), gamificationController.getCoinTransactions)

// /api/v1/gamification/me/heart-ledger
Router.get('/me/heart-ledger', authenticate, validate(gamificationValidation.getHeartLedger), gamificationController.getHeartLedger)

// INT-01H.1 Heart Recovery endpoints
Router.get('/me/heart-recovery', authenticate, gamificationController.getHeartRecoveryStatus)
Router.get('/heart/recovery-status', authenticate, gamificationController.getHeartRecoveryStatus)
Router.post('/me/heart-recovery/coin', authenticate, gamificationController.recoverHeartWithCoin)
Router.post('/heart/recover-coin', authenticate, gamificationController.recoverHeartWithCoin)
Router.post('/me/heart-recovery/reconcile', authenticate, gamificationController.reconcileMyHearts)

export const gamificationRoute = Router
