import { API_CONFIG } from './config'
import { apiRequest } from './httpClient'

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const PHOTO_ACCEPT = PHOTO_TYPES.join(',')
export const PHOTO_LIMIT = 8 * 1024 * 1024
const UUID_RE = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
const PRIVATE_PHOTO = new RegExp(
  `^\\/api\\/v1\\/(media\\/${UUID_RE}|media\\/proofs\\/${UUID_RE}\\?messageId=${UUID_RE}|media\\/albums\\/${UUID_RE}\\/media\\/${UUID_RE}|media\\/moments\\/${UUID_RE}|posts\\/${UUID_RE}\\/media\\/${UUID_RE}\\/content)$`,
  'i'
)

export function privatePhotoUrl(value: string | null | undefined): string | null {
  const match = value && PRIVATE_PHOTO.exec(value)
  return match ? `${API_CONFIG.baseUrl}/${match[1]}` : null
}

export interface ProofIntegrityReference {
  executionId: string
  taskTitle: string | null
  completedAt: string | null
}

export function formatMatchedReferenceText(ref: ProofIntegrityReference | null | undefined): string | null {
  if (!ref) return null
  const parts: string[] = []
  if (ref.taskTitle) parts.push(`"${ref.taskTitle}"`)
  if (ref.completedAt) {
    const parsed = new Date(ref.completedAt)
    if (!Number.isNaN(parsed.getTime())) {
      parts.push(parsed.toLocaleDateString('vi-VN'))
    }
  }
  return parts.length > 0 ? `Ảnh từng dùng cho: ${parts.join(' · ')}` : null
}

export interface ProofIntegrityOutcome {
  status: 'VALID_PROOF' | 'SIMILAR_PROOF' | 'EXACT_DUPLICATE'
  code: string
  requiresAcknowledgement: boolean
  similarityDistance?: number | null
  similarityThreshold?: number | null
  algorithm?: string
  matchedReference?: ProofIntegrityReference | null
}

export interface PhotoRef {
  id: string
  mediaId: string
  url: string | null
  integrity?: ProofIntegrityOutcome
}

export interface ExecutionPhotoRef extends PhotoRef {
  executionId: string
  businessDate: string | null
  status: string
  taskTitle: string
  isHabit?: boolean
  completedAt?: string | null
}

export interface SocialPhotoUploadResult {
  id: string
  mimeType: string
  sizeBytes: string
  width: number | null
  height: number | null
  previewUrl: string
}

export const mediaApi = {
  setAvatar: (image: Blob) => apiRequest<{ avatarUrl: string }>('/media/avatar', {
    method: 'PUT', rawBody: image, headers: { 'Content-Type': image.type },
  }),
  removeAvatar: () => apiRequest<{ avatarUrl: null }>('/media/avatar', { method: 'DELETE' }),
  uploadSocialPhoto: (image: File) =>
    apiRequest<SocialPhotoUploadResult>('/media/social', {
      method: 'POST', rawBody: image, headers: { 'Content-Type': image.type },
    }),
  uploadProof: (executionId: string, image: File) =>
    apiRequest<PhotoRef>(`/media/executions/${executionId}/proof`, {
      method: 'PUT', rawBody: image, headers: { 'Content-Type': image.type },
    }),
  proofs: (executionId: string) =>
    apiRequest<ExecutionPhotoRef[]>(`/executions/${executionId}/proofs`),
}
