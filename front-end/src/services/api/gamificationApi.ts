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

export interface DailyBonusResult {
  granted: boolean
  xp: number
  coin: number
  countToday: number
  maxPerDay: number
  message?: string
}

export interface EnsureDailyDefaultsResult {
  createdCount: number
}

export const gamificationApi = {
  getCoinTransactions: (params?: { type?: CoinTransactionType; limit?: number }) =>
    apiRequest<CoinTransactionRecord[] | CoinTransactionsResponse>('/gamification/me/coin-transactions', {
      method: 'GET',
      query: {
        ...(params?.type ? { type: params.type } : {}),
        ...(params?.limit ? { limit: params.limit } : {})
      }
    }),

  claimDailyBonus: (reason = 'DAILY_BONUS', kind?: 'DAILY_BONUS' | 'WAKEUP') =>
    apiRequest<DailyBonusResult>('/gamification/bonus', {
      method: 'POST',
      body: { reason, ...(kind ? { kind } : {}) }
    }),

  ensureDailyDefaults: () =>
    apiRequest<EnsureDailyDefaultsResult>('/gamification/daily-defaults/ensure', {
      method: 'POST'
    })
}
