import { apiRequest } from './httpClient'

export type AlbumVisibility = 'PRIVATE' | 'FRIENDS'

export interface MediaLibraryItem {
  id: string
  category: 'PROOF' | 'SOCIAL' | 'MOMENT' | 'ALBUM'
  mimeType: string
  width: number | null
  height: number | null
  createdAt: string
  contentUrl: string
  proofContext: {
    executionId: string
    questId: string
    activityTitle: string
    activityType: string
    completedAt: string | null
  } | null
}

export interface ProofHistoryItem {
  proofId: string
  mediaId: string
  executionId: string
  questId: string
  activityTitle: string
  activityType: string
  completedAt: string | null
  createdAt: string
  contentUrl: string
}

export interface LiveAlbumSummary {
  id: string
  ownerId: string
  title: string
  description: string | null
  visibility: AlbumVisibility
  coverMediaId: string | null
  coverUrl: string | null
  itemCount: number
  createdAt: string
  updatedAt: string
}

export interface LiveAlbumItem {
  id: string
  mediaId: string
  position: number
  addedAt: string
  width: number | null
  height: number | null
  contentUrl: string
  proofContext: {
    executionId: string
    questId: string
    activityTitle: string
    completedAt: string | null
  } | null
}

export interface LiveAlbumDetail extends LiveAlbumSummary {
  isOwner: boolean
  items: LiveAlbumItem[]
}

export interface LiveMomentItem {
  id: string
  authorId: string
  author: {
    id: string
    username: string
    displayName: string
    avatarUrl: string | null
  }
  mediaId: string
  caption: string | null
  visibility: AlbumVisibility
  contentUrl: string
  createdAt: string
  isOwner: boolean
}

export interface LiveMemoryItem {
  id: string
  kind: 'TASK_COMPLETION' | 'HABIT_COMPLETION' | 'MOMENT' | 'SOCIAL_POST' | 'ACHIEVEMENT'
  title: string
  subtitle: string | null
  occurredAt: string
  contentUrl: string | null
  route: string | null
  questId: string | null
}

export interface LiveMemoriesResponse {
  summary: {
    totalCompletedActivities: number
    totalProofs: number
    totalMoments: number
    totalPosts: number
  }
  items: LiveMemoryItem[]
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapAlbumSummary(raw: any): LiveAlbumSummary {
  return {
    id: raw.id,
    ownerId: raw.userId ?? raw.ownerId ?? '',
    title: raw.title ?? '',
    description: raw.description ?? null,
    visibility: raw.visibility === 'FRIENDS' ? 'FRIENDS' : 'PRIVATE',
    coverMediaId: raw.coverMediaId ?? null,
    coverUrl: raw.coverUrl ?? null,
    itemCount: Number(raw.itemCount ?? 0),
    createdAt: raw.createdAt ?? new Date().toISOString(),
    updatedAt: raw.updatedAt ?? raw.createdAt ?? new Date().toISOString(),
  }
}

function mapMoment(raw: any): LiveMomentItem {
  return {
    id: raw.id,
    authorId: raw.userId ?? raw.authorId ?? raw.author?.userId ?? '',
    author: {
      id: raw.author?.userId ?? raw.author?.id ?? raw.userId ?? '',
      username: raw.author?.username ?? 'user',
      displayName: raw.author?.displayName ?? raw.author?.username ?? 'Bạn bè',
      avatarUrl: raw.author?.avatarUrl ?? null,
    },
    mediaId: raw.mediaId,
    caption: raw.caption ?? null,
    visibility: raw.visibility === 'FRIENDS' ? 'FRIENDS' : 'PRIVATE',
    contentUrl: raw.imageUrl ?? raw.contentUrl ?? `/api/v1/media/moments/${raw.id}`,
    createdAt: raw.createdAt ?? new Date().toISOString(),
    isOwner: Boolean(raw.isOwner),
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const albumsApi = {
  getLibrary: async (params?: { category?: 'ALL' | 'PROOF' | 'SOCIAL'; limit?: number }) => {
    const q = new URLSearchParams()
    if (params?.category && params.category !== 'ALL') q.set('source', params.category)
    if (params?.limit) q.set('limit', String(params.limit))
    const qs = q.toString()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>(`/media/library${qs ? `?${qs}` : ''}`)
    const rows = Array.isArray(raw?.items) ? raw.items : []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items: MediaLibraryItem[] = rows.map((r: any) => ({
      id: r.id,
      category: r.source ?? 'SOCIAL',
      mimeType: r.mimeType ?? 'image/jpeg',
      width: r.width ?? null,
      height: r.height ?? null,
      createdAt: r.createdAt ?? new Date().toISOString(),
      contentUrl: r.url ?? `/api/v1/media/${r.id}`,
      proofContext: r.proofMeta
        ? {
            executionId: r.proofMeta.executionId,
            questId: r.proofMeta.questId,
            activityTitle: r.proofMeta.activityTitle,
            activityType: r.proofMeta.classification ?? 'TASK',
            completedAt: r.proofMeta.completedAt ?? null,
          }
        : null,
    }))
    return { items, total: Number(raw?.pagination?.total ?? items.length) }
  },

  getProofHistory: async (params?: { limit?: number }) => {
    const q = new URLSearchParams()
    if (params?.limit) q.set('limit', String(params.limit))
    const qs = q.toString()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>(`/media/proofs/history${qs ? `?${qs}` : ''}`)
    const rows = Array.isArray(raw?.items) ? raw.items : []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items: ProofHistoryItem[] = rows.map((r: any) => ({
      proofId: r.proofId,
      mediaId: r.mediaId,
      executionId: r.executionId,
      questId: r.questId,
      activityTitle: r.activityTitle ?? 'Hoạt động',
      activityType: r.classification ?? 'TASK',
      completedAt: r.completedAt ?? null,
      createdAt: r.completedAt ?? new Date().toISOString(),
      contentUrl: r.proofUrl ?? `/api/v1/media/${r.mediaId}`,
    }))
    return { items, total: Number(raw?.pagination?.total ?? items.length) }
  },

  listAlbums: async (): Promise<{ items: LiveAlbumSummary[] }> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>('/albums')
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
    return { items: arr.map(mapAlbumSummary) }
  },

  listUserAlbums: async (userId: string): Promise<{ items: LiveAlbumSummary[] }> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>(`/albums/user/${userId}`)
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
    return { items: arr.map(mapAlbumSummary) }
  },

  getAlbumDetail: async (albumId: string): Promise<LiveAlbumDetail> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>(`/albums/${albumId}`)
    const base = mapAlbumSummary(raw)
    const rawItems = Array.isArray(raw?.items) ? raw.items : []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items: LiveAlbumItem[] = rawItems.map((it: any) => ({
      id: it.id,
      mediaId: it.mediaId,
      position: Number(it.position ?? 0),
      addedAt: it.addedAt ?? new Date().toISOString(),
      width: it.width ?? null,
      height: it.height ?? null,
      contentUrl: it.url ?? `/api/v1/media/albums/${base.id}/media/${it.mediaId}`,
      proofContext: it.ownerProofMeta
        ? {
            executionId: it.ownerProofMeta.executionId,
            questId: it.ownerProofMeta.questId,
            activityTitle: it.ownerProofMeta.activityTitle,
            completedAt: it.ownerProofMeta.completedAt ?? null,
          }
        : null,
    }))
    return { ...base, isOwner: Boolean(raw?.isOwner), items }
  },

  createAlbum: async (body: { title: string; description?: string | null; visibility?: AlbumVisibility }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>('/albums', { method: 'POST', body })
    return mapAlbumSummary(raw)
  },

  updateAlbum: async (
    albumId: string,
    body: {
      title?: string
      description?: string | null
      visibility?: AlbumVisibility
      coverMediaId?: string | null
    }
  ) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>(`/albums/${albumId}`, { method: 'PATCH', body })
    return mapAlbumSummary(raw)
  },

  deleteAlbum: (albumId: string) =>
    apiRequest<{ deleted: boolean; albumId: string }>(`/albums/${albumId}`, { method: 'DELETE' }),

  addAlbumItem: (albumId: string, mediaId: string) =>
    apiRequest<{ id: string; albumId: string; mediaId: string; position: number }>(`/albums/${albumId}/items`, {
      method: 'POST',
      body: { mediaId },
    }),

  removeAlbumItem: (albumId: string, itemId: string) =>
    apiRequest<{ removed: boolean; albumId: string; itemId: string }>(`/albums/${albumId}/items/${itemId}`, {
      method: 'DELETE',
    }),

  listMomentsFeed: async (limit = 30) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>(`/moments/feed?limit=${limit}`)
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
    return { items: arr.map(mapMoment) }
  },

  listOwnMoments: async (limit = 30) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>(`/moments?limit=${limit}`)
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
    return { items: arr.map(mapMoment) }
  },

  listUserMoments: async (userId: string, limit = 30) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>(`/moments/user/${userId}?limit=${limit}`)
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
    return { items: arr.map(mapMoment) }
  },

  createMoment: async (body: { mediaId: string; caption?: string | null; visibility?: AlbumVisibility }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>('/moments', { method: 'POST', body })
    return mapMoment(raw)
  },

  deleteMoment: (momentId: string) =>
    apiRequest<{ deleted: boolean; momentId: string }>(`/moments/${momentId}`, { method: 'DELETE' }),

  getMemories: async (limit = 40): Promise<LiveMemoriesResponse> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiRequest<any>(`/memories?limit=${limit}`)
    const rows = Array.isArray(raw?.items) ? raw.items : []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items: LiveMemoryItem[] = rows.map((r: any) => ({
      id: r.id,
      kind: r.kind,
      title: r.title ?? '',
      subtitle: r.subtitle ?? null,
      occurredAt: r.timestamp ?? r.occurredAt ?? new Date().toISOString(),
      contentUrl: r.imageUrl ?? r.contentUrl ?? null,
      route: r.route ?? null,
      questId: r.meta?.questId ?? r.questId ?? null,
    }))
    return {
      summary: {
        totalCompletedActivities: Number(raw?.summary?.totalCompletedActivities ?? 0),
        totalProofs: Number(raw?.summary?.totalProofs ?? 0),
        totalMoments: Number(raw?.summary?.totalMoments ?? 0),
        totalPosts: Number(raw?.summary?.totalAlbums ?? raw?.summary?.totalPosts ?? 0),
      },
      items,
    }
  },
}
