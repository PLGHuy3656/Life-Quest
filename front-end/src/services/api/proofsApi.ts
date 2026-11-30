import { apiRequest } from './httpClient'
import type { ProofShareTarget } from '@/types/ai'

export interface ProofJournalEntry {
  id: string
  questId: string
  questTitle: string
  imageDataUrl: string
  caption: string
  shareTarget: ProofShareTarget
  confidenceScore: number
  legitVotes: number
  flagVotes: number
  reviewStatus: 'PENDING_COMMUNITY' | 'COMMUNITY_VERIFIED' | 'REMOVED_INVALID'
  createdAt: string
}

export interface ProofMediaDto {
  id: string
  mediaId?: string
  url: string | null
  mimeType: string
  sizeBytes: number
  storageProvider: string
}

export interface QuestProofDto {
  id: string
  executionId: string
  mediaId: string
  visibility: 'PRIVATE' | 'FRIENDS' | 'PUBLIC'
  createdAt: string
  deletedAt: string | null
  media?: ProofMediaDto | null
}

export const proofsApi = {
  listByExecution: (executionId: string) =>
    apiRequest<QuestProofDto[]>(`/executions/${executionId}/proofs`),

  createProof: (
    executionId: string,
    input: { mediaId: string; visibility?: 'PRIVATE' | 'FRIENDS' | 'PUBLIC' }
  ) =>
    apiRequest<QuestProofDto>(`/executions/${executionId}/proofs`, {
      method: 'POST',
      body: input
    }),

  shareProof: (
    proofId: string,
    input: { visibility: 'FRIENDS' | 'PUBLIC'; caption?: string }
  ) =>
    apiRequest<{ proof: QuestProofDto; post: Record<string, unknown> }>(`/proofs/${proofId}/share`, {
      method: 'POST',
      body: input
    }),

  deleteProof: (proofId: string) =>
    apiRequest<{ id: string; deletedAt: string; message: string }>(`/proofs/${proofId}`, {
      method: 'DELETE'
    })
}
