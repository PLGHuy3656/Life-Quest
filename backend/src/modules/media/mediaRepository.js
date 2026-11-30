import prisma from '../../config/database.js'

const createMedia = async (data, tx) => {
  const db = tx || prisma
  return await db.media.create({
    data: {
      ownerUserId: data.ownerUserId,
      storageProvider: data.storageProvider,
      storageKey: data.storageKey,
      originalName: data.originalName ?? null,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      width: data.width ?? null,
      height: data.height ?? null,
      status: data.status || 'READY'
    }
  })
}

const findMediaById = async (mediaId, tx) => {
  const db = tx || prisma
  return await db.media.findUnique({
    where: { id: mediaId }
  })
}

const findUserMedia = async (ownerUserId, { categoryPrefix = null, limit = 50 } = {}, tx) => {
  const db = tx || prisma
  const where = {
    ownerUserId,
    deletedAt: null,
    ...(categoryPrefix ? { storageKey: { contains: categoryPrefix } } : {})
  }
  return await db.media.findMany({
    where,
    take: limit,
    orderBy: { createdAt: 'desc' }
  })
}

export const mediaRepository = {
  createMedia,
  findMediaById,
  findUserMedia
}
