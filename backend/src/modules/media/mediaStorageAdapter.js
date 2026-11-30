import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { v2 as cloudinary } from 'cloudinary'

const UPLOADS_ROOT = path.resolve('uploads')

const MIME_EXT_MAP = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
}

export const VALID_MEDIA_CATEGORIES = new Set([
  'task',
  'habit',
  'quest',
  'duo',
  'challenge',
  'social',
  'chat',
  'general'
])

const LOCAL_SUBDIR_MAP = {
  task: 'proofs/task',
  habit: 'proofs/habit',
  quest: 'proofs/quest',
  duo: 'proofs/duo',
  challenge: 'proofs/challenge',
  social: 'social',
  chat: 'chat',
  general: ''
}

const CLOUDINARY_FOLDER_MAP = {
  task: 'lifequest/proofs/task',
  habit: 'lifequest/proofs/habit',
  quest: 'lifequest/proofs/quest',
  duo: 'lifequest/proofs/duo',
  challenge: 'lifequest/proofs/challenge',
  social: 'lifequest/social',
  chat: 'lifequest/chat',
  general: 'lifequest/media'
}

export const normalizeMediaCategory = (rawCategory) => {
  const normalized = typeof rawCategory === 'string' ? rawCategory.trim().toLowerCase() : ''
  return VALID_MEDIA_CATEGORIES.has(normalized) ? normalized : 'general'
}

export const inferCategoryFromStorageKey = (storageKey = '') => {
  const key = String(storageKey)
  if (key.includes('proofs/task/')) return 'task'
  if (key.includes('proofs/habit/')) return 'habit'
  if (key.includes('proofs/quest/')) return 'quest'
  if (key.includes('proofs/duo/')) return 'duo'
  if (key.includes('proofs/challenge/')) return 'challenge'
  if (key.includes('/social/') || key.startsWith('uploads/social/')) return 'social'
  if (key.includes('/chat/') || key.startsWith('uploads/chat/')) return 'chat'
  return 'general'
}

export const getStorageKeyPrefixForCategory = (category) => {
  const cat = normalizeMediaCategory(category)
  const subdir = LOCAL_SUBDIR_MAP[cat]
  return subdir ? `uploads/${subdir}/` : 'uploads/'
}

const isCloudinaryConfigured = () => {
  return Boolean(
    process.env.CLOUDINARY_URL ||
    (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)
  )
}

const configureCloudinary = () => {
  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    })
  }
}

const uploadToCloudinary = (file, category = 'general') => {
  configureCloudinary()
  const folder = CLOUDINARY_FOLDER_MAP[category] || CLOUDINARY_FOLDER_MAP.general
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image'
      },
      (error, result) => {
        if (error) return reject(error)
        return resolve({
          storageProvider: 'CLOUDINARY',
          storageKey: result.public_id,
          url: result.secure_url,
          width: result.width ?? null,
          height: result.height ?? null,
          category
        })
      }
    )
    stream.end(file.buffer)
  })
}

const uploadToLocal = async (file, category = 'general') => {
  const subdir = LOCAL_SUBDIR_MAP[category] || ''
  const targetDir = subdir ? path.join(UPLOADS_ROOT, subdir) : UPLOADS_ROOT
  await fs.promises.mkdir(targetDir, { recursive: true })

  const ext = MIME_EXT_MAP[file.mimetype] || path.extname(file.originalname || '') || '.bin'
  const filename = `${crypto.randomUUID()}${ext}`
  const filePath = path.join(targetDir, filename)

  await fs.promises.writeFile(filePath, file.buffer)

  const relativeKey = subdir ? `uploads/${subdir}/${filename}` : `uploads/${filename}`

  return {
    storageProvider: 'LOCAL',
    storageKey: relativeKey,
    url: `/${relativeKey}`,
    width: null,
    height: null,
    category
  }
}

export const uploadMediaFile = async (file, rawCategory = 'general') => {
  const category = normalizeMediaCategory(rawCategory)
  if (isCloudinaryConfigured()) {
    return await uploadToCloudinary(file, category)
  }
  return await uploadToLocal(file, category)
}

export const resolveMediaUrl = (media) => {
  if (!media) return null
  if (media.storageProvider === 'CLOUDINARY') {
    if (isCloudinaryConfigured()) {
      configureCloudinary()
      return cloudinary.url(media.storageKey, { secure: true })
    }
    return media.storageKey
  }
  const cleanKey = String(media.storageKey || '').replace(/^\/+/, '')
  return cleanKey ? `/${cleanKey}` : null
}

export const formatMedia = (media) => {
  if (!media) return null
  return {
    id: media.id,
    mediaId: media.id,
    storageProvider: media.storageProvider,
    storageKey: media.storageKey,
    category: inferCategoryFromStorageKey(media.storageKey),
    url: resolveMediaUrl(media),
    originalName: media.originalName,
    mimeType: media.mimeType,
    sizeBytes: media.sizeBytes !== undefined && media.sizeBytes !== null ? Number(media.sizeBytes) : 0,
    width: media.width ?? null,
    height: media.height ?? null,
    status: media.status,
    createdAt: media.createdAt
  }
}

export const mediaStorageAdapter = {
  uploadMediaFile,
  resolveMediaUrl,
  formatMedia,
  normalizeMediaCategory,
  inferCategoryFromStorageKey,
  getStorageKeyPrefixForCategory
}
