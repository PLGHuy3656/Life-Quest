import Joi from 'joi'

const createDirect = Joi.object({
  body: Joi.object({
    targetUserId: Joi.string().uuid().required()
  }).unknown(false),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

const createGroup = Joi.object({
  body: Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),
    memberIds: Joi.array().items(Joi.string().uuid()).min(1).required(),
    avatarUrl: Joi.string().uri().optional().allow(null, '')
  }).unknown(false),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

const getMessages = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({
    conversationId: Joi.string().uuid().required()
  }),
  query: Joi.object({
    cursor: Joi.string().uuid().optional(),
    limit: Joi.number().integer().min(1).max(100).default(20)
  })
})

const sendMessage = Joi.object({
  body: Joi.object({
    type: Joi.string()
      .valid(
        'TEXT',
        'IMAGE',
        'PROOF_SHARE',
        'QUEST_INVITE',
        'CHALLENGE',
        'STREAK_NOTICE',
        'TASK_COLLAB_INVITE',
        'HABIT_DUEL_INVITE',
        'DUEL_RESULT',
        'SHARED_COMPLETED_ACTIVITY',
        'SYSTEM'
      )
      .default('TEXT'),
    content: Joi.string().trim().max(4000).optional().allow('', null),
    metadata: Joi.object().optional().allow(null),
    clientTempId: Joi.string().max(100).optional().allow('', null),
    mediaIds: Joi.array().items(Joi.string().uuid()).optional()
  }).unknown(false),
  params: Joi.object({
    conversationId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const markRead = Joi.object({
  body: Joi.object({
    messageId: Joi.string().uuid().optional().allow(null)
  }).unknown(false),
  params: Joi.object({
    conversationId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

const conversationIdParam = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({
    conversationId: Joi.string().uuid().required()
  }),
  query: Joi.object().unknown(true).optional()
})

export const messagesValidation = {
  createDirect,
  createGroup,
  getMessages,
  sendMessage,
  markRead,
  conversationIdParam
}
