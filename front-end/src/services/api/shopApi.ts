import { apiRequest } from './httpClient'

export interface LiveShopItem {
  id: string
  code: string
  name: string
  description: string | null
  category: string
  equipSlot: string | null
  assetRef: string | null
  priceCoin: number
  requiredLevel: number
  metadata: Record<string, unknown> | null
  isActive: boolean
  owned?: boolean
  equipped?: boolean
  inventoryItemId?: string | null
}

export interface LiveInventoryItem {
  id: string
  userId: string
  rewardItemId: string
  quantity: number
  purchasedAt: string
  equippedAt: string | null
  isEquipped: boolean
  equipSlot: string | null
  rewardItem: LiveShopItem
}

export interface LiveCoinHistoryItem {
  id: string
  amount: number
  transactionType: 'EARNED' | 'SPENT' | 'REFUNDED'
  sourceType: string
  sourceId: string | null
  description: string | null
  createdAt: string
}

export interface LiveAchievementItem {
  id: string
  code: string
  name: string
  description: string | null
  type: string
  tier: string
  tone: 'orange' | 'teal' | 'navy' | 'gold'
  isHidden: boolean
  rewardXp: number
  rewardCoin: number
  progress: number
  target: number
  isUnlocked: boolean
  unlockedAt: string | null
}

export interface LiveHeartRecoveryStatus {
  balance: number
  maxBalance: number
  isFull: boolean
  consecutiveFailedDays: number
  disciplineRecovery: {
    currentDays: number
    targetDays: number
    emptyDayPolicy: 'PAUSE'
  }
  naturalRecovery: {
    active: boolean
    intervalHours: number
    anchorAt: string | null
    nextRecoveryAt: string | null
    remainingMs: number | null
  }
  coinRecovery: {
    priceCoin: number
    maxPerDay: number
    businessDate: string
    purchasedToday: boolean
    currentCoinBalance: number
    eligible: boolean
    reasonIfIneligible: string | null
  }
  recentLedgers: Array<{
    id: string
    delta: number
    balanceAfter: number
    reason: string
    businessDate: string | null
    createdAt: string
  }>
  serverTime: string
}

export const shopApi = {
  getCatalog: (category?: string) => {
    const qs = category && category !== 'ALL' ? `?category=${encodeURIComponent(category)}` : ''
    return apiRequest<LiveShopItem[]>(`/rewards${qs}`)
  },

  purchaseItem: (rewardId: string, idempotencyKey: string) =>
    apiRequest<{
      inventoryItem: LiveInventoryItem
      newBalance: number
      coinTransactionId: string
      idempotentReplay: boolean
    }>(`/rewards/${rewardId}/purchase`, {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: { idempotencyKey },
    }),

  checkoutItems: (itemIds: string[], idempotencyKey: string) =>
    apiRequest<{
      inventoryItems: LiveInventoryItem[]
      totalCharged: number
      newBalance: number
      coinTransactionId: string
      idempotentReplay: boolean
    }>('/rewards/checkout', {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: { itemIds, idempotencyKey },
    }),

  getCoinHistory: (limit = 30) =>
    apiRequest<{
      items: LiveCoinHistoryItem[]
      pagination: { page: number; limit: number; total: number; totalPages: number }
    }>(`/rewards/history?limit=${limit}`),

  getInventory: (params?: { category?: string; isEquipped?: boolean }) => {
    const q = new URLSearchParams()
    if (params?.category && params.category !== 'ALL') q.set('category', params.category)
    if (params?.isEquipped !== undefined) q.set('isEquipped', String(params.isEquipped))
    const qs = q.toString()
    return apiRequest<LiveInventoryItem[]>(`/inventory${qs ? `?${qs}` : ''}`)
  },

  equipItem: async (inventoryItemId: string) => {
    const res = await apiRequest<LiveInventoryItem>(`/inventory/${inventoryItemId}/equip`, { method: 'POST' })
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lq:wardrobe-changed'))
    return res
  },

  unequipItem: async (inventoryItemId: string) => {
    const res = await apiRequest<LiveInventoryItem>(`/inventory/${inventoryItemId}/unequip`, { method: 'POST' })
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lq:wardrobe-changed'))
    return res
  },

  saveLoadout: async (slots: Record<string, string | null>) => {
    const res = await apiRequest<{ equipped: LiveInventoryItem[]; equippedBySlot: Record<string, string> }>('/inventory/loadout', {
      method: 'PUT',
      body: { slots },
    })
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lq:wardrobe-changed'))
    return res
  },

  getMyAchievements: () => apiRequest<LiveAchievementItem[]>('/achievements/me'),

  getHeartRecoveryStatus: () => apiRequest<LiveHeartRecoveryStatus>('/gamification/me/heart-recovery'),

  recoverHeartWithCoin: (idempotencyKey: string) =>
    apiRequest<{
      balanceAfter: number
      maxBalance: number
      newCoinBalance: number
      coinTransactionId: string
      idempotentReplay: boolean
    }>('/gamification/me/heart-recovery/coin', {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: { idempotencyKey },
    }),
}
