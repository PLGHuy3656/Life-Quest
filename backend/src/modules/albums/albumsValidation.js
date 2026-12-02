import Joi from 'joi'

const uuid = Joi.string().uuid()

const createAlbum = Joi.object({
  body: Joi.object({
    title: Joi.string().trim().min(1).max(120).required(),
    description: Joi.string().trim().max(500).optional().allow('', null),
    visibility: Joi.string().valid('PRIVATE', 'FRIENDS').default('PRIVATE'),
    coverMediaId: uuid.optional().allow(null)
  }).unknown(false),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

const updateAlbum = Joi.object({
  body: Joi.object({
    title: Joi.string().trim().min(1).max(120).optional(),
    description: Joi.string().trim().max(500).optional().allow('', null),
    visibility: Joi.string().valid('PRIVATE', 'FRIENDS').optional(),
    coverMediaId: uuid.optional().allow(null)
  }).min(1).unknown(false),
  params: Joi.object({ albumId: uuid.required() }),
  query: Joi.object().unknown(true).optional()
})

const albumIdParam = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({ albumId: uuid.required() }),
  query: Joi.object().unknown(true).optional()
})

const userIdParam = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({ userId: uuid.required() }),
  query: Joi.object().unknown(true).optional()
})

const addAlbumItem = Joi.object({
  body: Joi.object({
    mediaId: uuid.required(),
    caption: Joi.string().trim().max(300).optional().allow('', null)
  }).unknown(false),
  params: Joi.object({ albumId: uuid.required() }),
  query: Joi.object().unknown(true).optional()
})

const removeAlbumItem = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({ albumId: uuid.required(), itemId: uuid.required() }),
  query: Joi.object().unknown(true).optional()
})

const createMoment = Joi.object({
  body: Joi.object({
    mediaId: uuid.required(),
    caption: Joi.string().trim().max(280).optional().allow('', null),
    visibility: Joi.string().valid('PRIVATE', 'FRIENDS').default('FRIENDS')
  }).unknown(false),
  params: Joi.object().unknown(true).optional(),
  query: Joi.object().unknown(true).optional()
})

const momentIdParam = Joi.object({
  body: Joi.object().unknown(true).optional(),
  params: Joi.object({ momentId: uuid.required() }),
  query: Joi.object().unknown(true).optional()
})

export const albumsValidation = {
  createAlbum,
  updateAlbum,
  albumIdParam,
  userIdParam,
  addAlbumItem,
  removeAlbumItem,
  createMoment,
  momentIdParam
}
