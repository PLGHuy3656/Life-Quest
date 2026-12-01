import { API_CONFIG } from './config'
import { apiRequest } from './httpClient'
import { useAuthStore } from '@/stores/authStore'

export type ProofVisibility = 'PRIVATE' | 'FRIENDS' | 'PUBLIC'

export interface ProofMedia {
  id: string
  ownerUserId: string
  storageProvider: string
  storageKey: string
  originalName: string | null
  mimeType: string
  sizeBytes: string
  status: string
  createdAt: string
  deletedAt: string | null
}

export interface QuestProof {
  id: string
  executionId: string
  mediaId: string
  visibility: ProofVisibility
  createdAt: string
  deletedAt: string | null
  media: ProofMedia
}

export const proofsApi = {
  listByExecution: (executionId: string) =>
    apiRequest<QuestProof[]>(`/executions/${executionId}/proofs`, { method: 'GET' }),
  uploadMedia: (file: File) =>
    apiRequest<ProofMedia>('/media/uploads', {
      method: 'POST',
      headers: {
        'Content-Type': file.type,
        'X-File-Name': encodeURIComponent(file.name)
      },
      body: file
    }),
  create: (executionId: string, mediaId: string, visibility: ProofVisibility = 'PRIVATE') =>
    apiRequest<QuestProof>(`/executions/${executionId}/proofs`, {
      method: 'POST',
      body: { mediaId, visibility }
    }),
  remove: (proofId: string) =>
    apiRequest<{ id: string; deletedAt: string; message: string }>(`/proofs/${proofId}`, {
      method: 'DELETE'
    }),
  share: (proofId: string, visibility: ProofVisibility) =>
    apiRequest<QuestProof>(`/proofs/${proofId}/share`, {
      method: 'POST',
      body: { visibility }
    }),
  getMediaContent: async (mediaId: string) => {
    const token = useAuthStore.getState().accessToken.trim()
    const response = await fetch(`${API_CONFIG.baseUrl}/media/${mediaId}/content`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (!response.ok) throw new Error('Không tải được ảnh minh chứng.')
    return URL.createObjectURL(await response.blob())
  }
}
