import { apiRequest } from './httpClient'

export type MediaCategory =
  | 'task'
  | 'habit'
  | 'quest'
  | 'duo'
  | 'challenge'
  | 'social'
  | 'chat'
  | 'general'

export interface MediaUploadResult {
  id: string
  mediaId: string
  url: string
  mimeType: string
  sizeBytes: number
  storageProvider: 'LOCAL' | 'CLOUDINARY' | string
  category?: MediaCategory
}

export interface MediaListItem {
  id: string
  mediaId: string
  storageProvider: string
  storageKey: string
  category: MediaCategory
  url: string | null
  originalName?: string | null
  mimeType: string
  sizeBytes: number
  createdAt: string
}

export async function compressImageFile(
  file: File,
  maxWidth = 1280,
  quality = 0.85
): Promise<File> {
  if (typeof document === 'undefined' || !file.type.startsWith('image/')) {
    return file
  }

  return await new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1
        const targetW = Math.max(1, Math.round(img.width * scale))
        const targetH = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          URL.revokeObjectURL(objectUrl)
          resolve(file)
          return
        }
        ctx.drawImage(img, 0, 0, targetW, targetH)
        const targetMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg'
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl)
            if (!blob) {
              resolve(file)
              return
            }
            const ext = targetMime === 'image/webp' ? '.webp' : '.jpg'
            const baseName = file.name.replace(/\.[^.]+$/, '') || 'proof'
            resolve(new File([blob], `${baseName}${ext}`, { type: targetMime }))
          },
          targetMime,
          quality
        )
      } catch {
        URL.revokeObjectURL(objectUrl)
        resolve(file)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(file)
    }
    img.src = objectUrl
  })
}

export const mediaApi = {
  uploadImage: async (
    file: File,
    category: MediaCategory = 'general',
    options?: { skipCompress?: boolean }
  ): Promise<MediaUploadResult> => {
    const shouldSkip = Boolean(options?.skipCompress) || file.name.startsWith('memories-cinema-')
    const payloadFile = shouldSkip ? file : await compressImageFile(file, 1280, 0.85)
    const formData = new FormData()
    formData.append('category', category)
    formData.append('file', payloadFile)
    return await apiRequest<MediaUploadResult>('/media/upload', {
      method: 'POST',
      body: formData
    })
  },

  listByCategory: (category?: MediaCategory) =>
    apiRequest<MediaListItem[]>('/media', {
      query: category && category !== 'general' ? { category } : undefined
    })
}
