import Joi from 'joi'

const uuid = Joi.string().uuid({ version: ['uuidv4', 'uuidv5', 'uuidv1'] })
const reqSchema = ({ body, params, query } = {}) =>
  Joi.object({
    body: body || Joi.any(),
    params: params || Joi.any(),
    query: query || Joi.any()
  })

export const collaborationValidation = {
  shareActivity: reqSchema({
    body: Joi.object({
      conversationId: uuid.required(),
      refType: Joi.string().valid('TASK', 'HABIT', 'QUEST', 'COMPLETED_EXECUTION').required(),
      refId: uuid.required(),
      content: Joi.string().trim().max(1000).allow('', null).optional(),
      clientTempId: Joi.string().trim().max(100).optional(),
      includeProof: Joi.boolean().optional()
    })
  }),

  conversationIdParam: reqSchema({
    params: Joi.object({
      conversationId: uuid.required()
    })
  }),

  createCollaboration: reqSchema({
    body: Joi.object({
      conversationId: uuid.required(),
      sourceQuestId: uuid.required(),
      inviteeIds: Joi.array().items(uuid).min(1).max(20).required(),
      clientTempId: Joi.string().trim().max(100).optional(),
      expiresInHours: Joi.number().integer().min(1).max(720).optional()
    })
  }),

  collaborationIdParam: reqSchema({
    params: Joi.object({
      collaborationId: uuid.required()
    })
  }),

  respondCollaboration: reqSchema({
    params: Joi.object({ collaborationId: uuid.required() }),
    body: Joi.object({ accept: Joi.boolean().required() })
  }),

  recordExecutionBody: reqSchema({
    params: Joi.object({ collaborationId: uuid.optional(), challengeId: uuid.optional(), groupQuestId: uuid.optional() }),
    body: Joi.object({ executionId: uuid.required() })
  }),

  createChallenge: reqSchema({
    body: Joi.object({
      conversationId: uuid.required(),
      mode: Joi.string().valid('DUO', 'GROUP').required(),
      name: Joi.string().trim().min(2).max(200).required(),
      description: Joi.string().trim().max(1000).allow('', null).optional(),
      sourceQuestId: uuid.allow(null).optional(),
      targetCount: Joi.number().integer().min(1).max(365).optional(),
      startAt: Joi.date().iso().optional(),
      endAt: Joi.date().iso().optional(),
      inviteeIds: Joi.array().items(uuid).max(50).optional(),
      clientTempId: Joi.string().trim().max(100).optional()
    })
  }),

  challengeIdParam: reqSchema({
    params: Joi.object({ challengeId: uuid.required() })
  }),

  respondChallenge: reqSchema({
    params: Joi.object({ challengeId: uuid.required() }),
    body: Joi.object({ accept: Joi.boolean().required() })
  }),

  createGroupQuest: reqSchema({
    body: Joi.object({
      conversationId: uuid.required(),
      goalId: uuid.required(),
      inviteeIds: Joi.array().items(uuid).min(1).max(50).required(),
      clientTempId: Joi.string().trim().max(100).optional()
    })
  }),

  groupQuestIdParam: reqSchema({
    params: Joi.object({ groupQuestId: uuid.required() })
  }),

  respondGroupQuest: reqSchema({
    params: Joi.object({ groupQuestId: uuid.required() }),
    body: Joi.object({ accept: Joi.boolean().required() })
  }),

  sharedDetailQuery: reqSchema({
    query: Joi.object({ messageId: uuid.required() })
  }),

  completeChallengeDay: reqSchema({
    params: Joi.object({ challengeId: uuid.required() }),
    body: Joi.object({
      mediaId: uuid.required(),
      businessDay: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional(),
      acknowledgeSimilarProof: Joi.boolean().optional()
    })
  }),

  assignGroupQuestTask: reqSchema({
    params: Joi.object({
      groupQuestId: uuid.required(),
      questId: uuid.required()
    }),
    body: Joi.object({
      assigneeUserId: uuid.allow(null).required()
    })
  }),

  updateGroupQuestMemberRole: reqSchema({
    params: Joi.object({
      groupQuestId: uuid.required(),
      targetUserId: uuid.required()
    }),
    body: Joi.object({
      role: Joi.string().valid('MANAGER', 'MEMBER').required()
    })
  }),

  removeGroupQuestMember: reqSchema({
    params: Joi.object({
      groupQuestId: uuid.required(),
      targetUserId: uuid.required()
    })
  }),

  transferGroupQuestOwnership: reqSchema({
    params: Joi.object({ groupQuestId: uuid.required() }),
    body: Joi.object({
      newOwnerUserId: uuid.required()
    })
  }),

  inviteGroupQuestMembers: reqSchema({
    params: Joi.object({ groupQuestId: uuid.required() }),
    body: Joi.object({
      inviteeIds: Joi.array().items(uuid).min(1).max(50).required()
    })
  })
}
