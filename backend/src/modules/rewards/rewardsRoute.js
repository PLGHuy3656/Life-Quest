import express from 'express'
import { rewardsController } from './rewardsController.js'
import { rewardsValidation } from './rewardsValidation.js'
import validate from '../../common/middleware/validate.js'
import authenticate from '../../common/middleware/authenticate.js'

const rewardsRouter = express.Router()

rewardsRouter.get('/', authenticate, validate(rewardsValidation.getRewards), rewardsController.getRewards)
rewardsRouter.get('/history', authenticate, validate(rewardsValidation.getPurchaseHistory), rewardsController.getPurchaseHistory)
rewardsRouter.post('/checkout', authenticate, validate(rewardsValidation.checkoutRewards), rewardsController.checkoutRewards)
rewardsRouter.get('/:rewardId', authenticate, validate(rewardsValidation.getRewardById), rewardsController.getRewardById)
rewardsRouter.post('/:rewardId/purchase', authenticate, validate(rewardsValidation.purchaseReward), rewardsController.purchaseReward)

const inventoryRouter = express.Router()

inventoryRouter.get('/', authenticate, validate(rewardsValidation.getInventory), rewardsController.getInventory)
inventoryRouter.put('/loadout', authenticate, validate(rewardsValidation.saveLoadout), rewardsController.saveWardrobeLoadout)
inventoryRouter.post('/:itemId/equip', authenticate, validate(rewardsValidation.equipItem), rewardsController.equipItem)
inventoryRouter.post('/:itemId/unequip', authenticate, validate(rewardsValidation.unequipItem), rewardsController.unequipItem)

export const rewardsRoute = rewardsRouter
export const inventoryRoute = inventoryRouter
