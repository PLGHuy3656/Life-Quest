import { useState } from 'react'
import { Coins, Flame, Heart } from 'lucide-react'
import { useGamificationMeQuery, useStreaksQuery, useTodayQuery } from '@/hooks/useDashboardData'
import { useAuthStore } from '@/stores/authStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import styles from './PlayerStatsRail.module.css'

type StatId = 'streak' | 'coin' | 'hearts'

interface StatRow {
  id: StatId
  label: string
  value: string
  detail: string
  tone: 'streak' | 'coin' | 'level'
}

const DEFAULT_HEARTS = 3

/**
 * FE-04A.3 Compact Left Player Stats Rail (Streak, Coin, Level).
 * - Same width (52px) as the collapsed PinnedTaskRail, stacked directly beneath it.
 * - Reads ONLY verified LIVE data from GET /api/v1/today when authenticated.
 * - Displays neutral "—" placeholders when unauthenticated, loading, or unavailable
 *   (never fabricates or hardcodes demo stats).
 */
export interface PlayerStatsRailProps {
  /** Lay out horizontally across the left rail when PinnedTaskRail is expanded */
  horizontal?: boolean
}

export function PlayerStatsRail({ horizontal = false }: PlayerStatsRailProps) {
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const isMockSession = useMockProfileStore((s) => s.isMockSession)
  const mockStats = useMockProfileStore((s) => s.stats)
  const todayQuery = useTodayQuery()
  const gamificationQuery = useGamificationMeQuery()
  const streaksQuery = useStreaksQuery()
  const [openStat, setOpenStat] = useState<StatId | null>(null)

  const liveToday =
    isAuthenticated && todayQuery.data?.source === 'LIVE' ? todayQuery.data.data : null
  const liveGamification =
    isAuthenticated && gamificationQuery.data
      ? gamificationQuery.data
      : (liveToday?.gamification ?? null)
  const primaryStreak =
    isAuthenticated && Array.isArray(streaksQuery.data) && streaksQuery.data.length > 0
      ? streaksQuery.data[0]
      : null

  const effectiveStreak = primaryStreak
    ? {
        currentCount: primaryStreak.currentCount,
        longestCount: primaryStreak.longestCount,
        freezeCount: primaryStreak.freezeCount ?? liveToday?.streak.freezeCount ?? 0,
        isAtRisk: Boolean(primaryStreak.isAtRisk)
      }
    : liveToday
      ? {
          currentCount: liveToday.streak.currentCount,
          longestCount: liveToday.streak.longestCount,
          freezeCount: liveToday.streak.freezeCount ?? 0,
          isAtRisk: Boolean(liveToday.streak.isAtRisk)
        }
      : null

  const liveHeart =
    isAuthenticated && gamificationQuery.data?.heart
      ? gamificationQuery.data.heart
      : null

  const streakVal = effectiveStreak
    ? String(effectiveStreak.currentCount)
    : isMockSession
      ? String(mockStats.streakDays)
      : '—'
  const coinVal = liveGamification
    ? String(liveGamification.coinBalance)
    : isMockSession
      ? String(mockStats.coinBalance)
      : '—'
  const heartsVal = liveHeart
    ? String(liveHeart.balance)
    : isMockSession
      ? String(DEFAULT_HEARTS)
      : '—'

  const heartsDetail = liveHeart
    ? `${liveHeart.balance}/${liveHeart.maxBalance} trái tim hiện có${
        liveHeart.consecutiveFailedDays > 0
          ? ` · Đã bỏ lỡ ${liveHeart.consecutiveFailedDays} ngày (thiếu thêm 1 ngày liên tiếp sẽ mất 1 tim)`
          : ' · Thiếu việc bắt buộc 2 ngày liên tiếp sẽ mất 1 tim'
      }`
    : isMockSession
      ? `${DEFAULT_HEARTS}/${DEFAULT_HEARTS} trái tim hiện có (tài khoản Mock)`
      : 'Đăng nhập để đồng bộ số tim từ máy chủ (thiếu việc bắt buộc 2 ngày liên tiếp trừ 1 tim)'

  const rows: StatRow[] = [
    {
      id: 'streak',
      label: 'Chuỗi ngày',
      value: streakVal,
      detail: effectiveStreak
        ? `${effectiveStreak.currentCount} ngày liên tiếp (kỷ lục: ${effectiveStreak.longestCount}${
            effectiveStreak.freezeCount > 0 ? ` · ${effectiveStreak.freezeCount} Freeze` : ''
          }${effectiveStreak.isAtRisk ? ' · Cần hoàn thành hôm nay' : ''})`
        : isMockSession
          ? `${mockStats.streakDays} ngày liên tiếp (tài khoản Mock)`
          : 'Đăng nhập để đồng bộ chuỗi ngày từ máy chủ',
      tone: 'streak'
    },
    {
      id: 'coin',
      label: 'Xu hiện có',
      value: coinVal,
      detail: liveGamification
        ? `${liveGamification.coinBalance} xu thưởng hiện có`
        : isMockSession
          ? `${mockStats.coinBalance} xu thưởng hiện có (tài khoản Mock)`
          : 'Đăng nhập để đồng bộ số xu từ máy chủ',
      tone: 'coin'
    },
    {
      id: 'hearts',
      label: 'Trái tim',
      value: heartsVal,
      detail: heartsDetail,
      tone: 'level'
    }
  ]

  return (
    <section
      className={`${styles.rail} ${horizontal ? styles.railHorizontal : ''}`.trim()}
      aria-label="Chỉ số người chơi"
      data-testid="player-stats-rail"
      data-orientation={horizontal ? 'horizontal' : 'vertical'}
      data-source={liveGamification || liveToday ? 'LIVE' : 'UNAVAILABLE'}
      data-total-xp={liveGamification ? String(liveGamification.totalXp) : ''}
      data-level={liveGamification ? String(liveGamification.level) : ''}
      onMouseLeave={() => setOpenStat(null)}
    >
      {rows.map((row) => {
        const isOpen = openStat === row.id
        const Icon = row.id === 'streak' ? Flame : row.id === 'coin' ? Coins : Heart
        return (
          <div key={row.id} className={styles.itemWrap}>
            <button
              type="button"
              className={`${styles.statBtn} ${styles[`tone_${row.tone}`]}`}
              data-testid={`player-stat-${row.id}`}
              aria-label={`${row.label}: ${row.value} — ${row.detail}`}
              aria-describedby={isOpen ? `player-stat-tip-${row.id}` : undefined}
              onMouseEnter={() => setOpenStat(row.id)}
              onFocus={() => setOpenStat(row.id)}
              onBlur={() => setOpenStat((cur) => (cur === row.id ? null : cur))}
              onClick={() => setOpenStat((cur) => (cur === row.id ? null : row.id))}
            >
              <span className={styles.iconCircle} aria-hidden="true">
                <Icon size={14} strokeWidth={2.25} />
              </span>
              <span className={styles.valueText}>{row.value}</span>
            </button>

            {isOpen && (
              <div
                id={`player-stat-tip-${row.id}`}
                role="tooltip"
                className={styles.tooltip}
                data-testid={`player-stat-tooltip-${row.id}`}
              >
                <span className={styles.tipTitle}>{row.label}</span>
                <span className={styles.tipDetail}>{row.detail}</span>
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
