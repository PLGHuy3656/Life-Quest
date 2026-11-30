import { apiRequest } from './httpClient'

export type CoinTransactionType = 'EARNED' | 'SPENT' | 'REFUNDED'

export interface CoinTransactionRecord {
  id: string
  amount: number
  type: CoinTransactionType
  reason: string
  refType?: string | null
  refId?: string | null
  createdAt: string
}

export interface CoinTransactionsResponse {
  items?: CoinTransactionRecord[]
  transactions?: CoinTransactionRecord[]
  total?: number
}

export interface GamificationOverview {
  totalXp: number
  level: number
  coinBalance: number
  currentLevelBaseXp: number
  nextLevelXp: number
  progressPercentage: number
}

function isValidGamificationOverview(value: unknown): value is GamificationOverview {
  if (!value || typeof value !== 'object') return false
  const rec = value as Record<string, unknown>
  return (
    typeof rec.totalXp === 'number' &&
    Number.isFinite(rec.totalXp) &&
    typeof rec.level === 'number' &&
    Number.isFinite(rec.level) &&
    typeof rec.coinBalance === 'number' &&
    Number.isFinite(rec.coinBalance)
  )
}

/**
 * Client for /api/v1/gamification/me and /api/v1/gamification/me/coin-transactions.
 * Never fabricates transactions or balances; callers handle unavailable/error states explicitly.
 */
export const gamificationApi = {
  async getMe(): Promise<GamificationOverview | null> {
    const data = await apiRequest<unknown>('/gamification/me')
    if (!isValidGamificationOverview(data)) {
      return null
    }
    return data
  },
  getCoinTransactions: (params?: { type?: CoinTransactionType; limit?: number }) =>
    apiRequest<CoinTransactionRecord[] | CoinTransactionsResponse>('/gamification/me/coin-transactions', {
      method: 'GET',
      query: {
        ...(params?.type ? { type: params.type } : {}),
        ...(params?.limit ? { limit: params.limit } : {}),
      },
    }),
}
