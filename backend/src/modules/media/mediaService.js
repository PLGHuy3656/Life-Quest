import ApiError from '../../common/errors/ApiError.js'
import { mediaRepository } from './mediaRepository.js'
import { mediaStorageAdapter } from './mediaStorageAdapter.js'

const uploadMedia = async (userId, file, rawCategory = 'general') => {
  if (!file) {
    throw new ApiError(400, 'Image file is required', 'MEDIA_FILE_REQUIRED')
  }

  const category = mediaStorageAdapter.normalizeMediaCategory(rawCategory)
  const stored = await mediaStorageAdapter.uploadMediaFile(file, category)

  const media = await mediaRepository.createMedia({
    ownerUserId: userId,
    storageProvider: stored.storageProvider,
    storageKey: stored.storageKey,
    originalName: file.originalname || null,
    mimeType: file.mimetype,
    sizeBytes: BigInt(file.size),
    width: stored.width,
    height: stored.height,
    status: 'READY'
  })

  return {
    id: media.id,
    mediaId: media.id,
    url: stored.url,
    mimeType: media.mimeType,
    sizeBytes: Number(media.sizeBytes),
    storageProvider: media.storageProvider,
    category: stored.category
  }
}

const listUserMedia = async (userId, { category, limit = 50 } = {}) => {
  const normalized = category ? mediaStorageAdapter.normalizeMediaCategory(category) : null
  const categoryPrefix = normalized && normalized !== 'general'
    ? mediaStorageAdapter.getStorageKeyPrefixForCategory(normalized).replace(/^uploads\//, '')
    : null

  const items = await mediaRepository.findUserMedia(userId, {
    categoryPrefix,
    limit: Math.min(100, Math.max(1, Number(limit) || 50))
  })
  return items.map((item) => mediaStorageAdapter.formatMedia(item))
}

export const mediaService = {
  uploadMedia,
  listUserMedia
}
