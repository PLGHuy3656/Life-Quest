import Joi from 'joi'

const getRewards = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object({
    category: Joi.string().trim().max(50).optional()
  })
})

const getRewardById = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({
    rewardId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const purchaseReward = Joi.object({
  body: Joi.object({
    idempotencyKey: Joi.string().trim().max(120).optional()
  }).unknown(true).optional(),
  params: Joi.object({
    rewardId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const getPurchaseHistory = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object({
    page: Joi.number().integer().min(1).optional(),
    limit: Joi.number().integer().min(1).max(50).optional(),
    sourceType: Joi.string().trim().max(50).optional()
  })
})

const getInventory = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object({
    category: Joi.string().trim().max(50).optional(),
    isEquipped: Joi.boolean().optional()
  })
})

const equipItem = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({
    itemId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const unequipItem = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({
    itemId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const saveLoadout = Joi.object({
  body: Joi.object({
    slots: Joi.object().pattern(
      Joi.string().max(32),
      Joi.string().trim().max(120).allow(null, '')
    ).required()
  }),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

const checkoutRewards = Joi.object({
  body: Joi.object({
    itemIds: Joi.array().items(Joi.string().trim().max(120)).min(1).max(20).required(),
    idempotencyKey: Joi.string().trim().max(120).optional()
  }).unknown(true),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

export const rewardsValidation = {
  getRewards,
  getRewardById,
  purchaseReward,
  checkoutRewards,
  getPurchaseHistory,
  getInventory,
  equipItem,
  unequipItem,
  saveLoadout
}
