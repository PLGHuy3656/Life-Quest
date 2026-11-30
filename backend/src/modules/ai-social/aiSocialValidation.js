import Joi from 'joi'

const groupAssist = Joi.object({
  body: Joi.object({
    conversationId: Joi.string().trim().min(1).max(120).required(),
    mode: Joi.string().valid('STREAK_RISK_NUDGE', 'SHARED_PLAN_SUMMARY', 'CHALLENGE_INVITE').required(),
    groupContext: Joi.object({
      groupTitle: Joi.string().trim().max(120).optional(),
      currentStreak: Joi.number().integer().min(0).optional(),
      pendingMemberNames: Joi.array().items(Joi.string().trim().max(80)).optional(),
      pendingMemberIds: Joi.array().items(Joi.string().trim().max(120)).optional(),
      planTitle: Joi.string().trim().max(200).optional(),
      challengeName: Joi.string().trim().max(200).optional()
    }).optional()
  }),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

const memoriesCollage = Joi.object({
  body: Joi.object({
    collageMode: Joi.string().valid('FRIENDS_SOCIAL', 'PERSONAL_PRIVATE').optional().default('FRIENDS_SOCIAL'),
    title: Joi.string().trim().max(120).optional(),
    subtitle: Joi.string().trim().max(160).optional(),
    useMockIfEmpty: Joi.boolean().optional().default(true)
  }),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

const challengeRescue = Joi.object({
  body: Joi.object({
    partnerName: Joi.string().trim().max(80).optional(),
    challengeTitle: Joi.string().trim().max(200).optional(),
    currentStreak: Joi.number().integer().min(0).optional(),
    freezeCount: Joi.number().integer().min(0).optional(),
    userCompletedToday: Joi.boolean().optional(),
    partnerCompletedToday: Joi.boolean().optional(),
    challengeProgressPercent: Joi.number().min(0).max(100).optional(),
    localHour: Joi.number().integer().min(0).max(23).optional()
  }),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

export const aiSocialValidation = {
  groupAssist,
  memoriesCollage,
  challengeRescue
}
