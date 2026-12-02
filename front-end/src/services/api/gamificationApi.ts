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

export interface HeartSummary {
  balance: number
  maxBalance: number
  consecutiveFailedDays: number
  lastEvaluatedDate: string | null
  activatedAt: string
  policyVersion: string
}

export interface HeartLedgerEntry {
  id: string
  evaluationId: string | null
  delta: number
  balanceAfter: number
  reason: string
  businessDate: string | null
  createdAt: string
}

export interface HeartLedgerResponse {
  summary: HeartSummary
  ledgers: HeartLedgerEntry[]
  recentEvaluations: Array<{
    id: string
    businessDate: string
    requiredCount: number
    completedCount: number
    outcome: 'SUCCESS' | 'FAILED' | 'EMPTY_DAY'
    consecutiveFailedAfter: number
    heartDelta: number
    heartBalanceAfter: number
    evaluatedAt: string
  }>
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface GamificationOverview {
  totalXp: number
  level: number
  coinBalance: number
  currentLevelBaseXp: number
  nextLevelXp: number
  progressPercentage: number
  heart?: HeartSummary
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
  getHeartLedger: (params?: { page?: number; limit?: number }) =>
    apiRequest<HeartLedgerResponse>('/gamification/me/heart-ledger', {
      method: 'GET',
      query: {
        ...(params?.page ? { page: params.page } : {}),
        ...(params?.limit ? { limit: params.limit } : {}),
      },
    }),
}
