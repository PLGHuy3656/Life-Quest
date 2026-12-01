import Joi from 'joi'

// Lấy danh sách Duo
const getDuos = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object({
    status: Joi.string().valid('PENDING', 'ACTIVE', 'COMPLETED', 'DISBANDED').optional()
  })
})

// Tạo Duo mới
const createDuo = Joi.object({
  body: Joi.object({
    partnerId: Joi.string().uuid().required(),
    ruleId: Joi.string().uuid().optional().allow(null),
    title: Joi.string().trim().max(200).optional().allow('', null),
    durationDays: Joi.number().integer().min(1).max(365).optional().allow(null),
    stakeCoins: Joi.number().integer().min(0).max(1000000).optional().default(0)
  }),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

// Kiểm tra duoId trong param
const duoIdParam = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({
    duoId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

// Mời lại đối tác vào Duo
const invitePartner = Joi.object({
  body: Joi.object({
    partnerId: Joi.string().uuid().required()
  }),
  params: Joi.object({
    duoId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

// Xử lý lời mời theo memberId trong param
const duoMemberParam = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({
    duoId: Joi.string().uuid().required(),
    memberId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const submitDuoProof = Joi.object({
  body: Joi.object({
    mediaId: Joi.string().uuid().required(),
    caption: Joi.string().trim().max(500).optional().allow('', null)
  }),
  params: Joi.object({
    duoId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const proposeWager = Joi.object({
  body: Joi.object({
    stakeCoins: Joi.number().integer().positive().max(1000000).required()
  }),
  params: Joi.object({
    duoId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const respondWager = Joi.object({
  body: Joi.object({
    accept: Joi.boolean().required()
  }),
  params: Joi.object({
    duoId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const claimGroupInvite = Joi.object({
  body: Joi.object({
    messageId: Joi.string().uuid().required(),
    conversationId: Joi.string().uuid().optional()
  }),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

export const duosValidation = {
  getDuos,
  createDuo,
  duoIdParam,
  invitePartner,
  duoMemberParam,
  submitDuoProof,
  proposeWager,
  respondWager,
  claimGroupInvite
}
