import { apiRequest } from './httpClient'

export interface StreakRuleRecord {
  id: string
  userId: string
  ruleType: string
  targetId: string | null
  targetValue: number | null
  frequency: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface StreakRecord {
  id: string
  userId: string
  ruleId: string
  currentCount: number
  longestCount: number
  lastQualifiedDate: string | null
  startedAt: string | null
  updatedAt: string
  isQualifiedToday?: boolean
  isAtRisk?: boolean
  freezeCount?: number
  timezone?: string
  rule: StreakRuleRecord | null
}

export const streaksApi = {
  async listMyStreaks(): Promise<StreakRecord[]> {
    const data = await apiRequest<unknown>('/streaks', { method: 'GET' })
    return Array.isArray(data) ? (data as StreakRecord[]) : []
  },

  async listRules(isActive?: boolean): Promise<StreakRuleRecord[]> {
    const data = await apiRequest<unknown>('/streak-rules', {
      method: 'GET',
      query: isActive !== undefined ? { isActive } : undefined
    })
    return Array.isArray(data) ? (data as StreakRuleRecord[]) : []
  }
}
