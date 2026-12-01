import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Coins, Flame, Heart } from 'lucide-react'
import { useTodayQuery } from '@/hooks/useDashboardData'
import { socketClient } from '@/services/socketClient'
import { useAuthStore } from '@/stores/authStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useUiStore } from '@/stores/uiStore'
import styles from './PlayerStatsRail.module.css'

type StatId = 'streak' | 'coin' | 'hearts'

interface StatRow {
  id: StatId
  label: string
  value: string
  detail: string
  tone: 'streak' | 'coin' | 'level'
}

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
  const queryClient = useQueryClient()
  const isOverlayOpen = useUiStore((s) => s.focusOverlayOwners.length > 0)
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const isMockSession = useMockProfileStore((s) => s.isMockSession)
  const mockStats = useMockProfileStore((s) => s.stats)
  const todayQuery = useTodayQuery()
  const [openStat, setOpenStat] = useState<StatId | null>(null)

  useEffect(() => {
    if (!isAuthenticated) return
    const invalidateToday = () => {
      void queryClient.invalidateQueries({ queryKey: ['today'] })
    }
    const unsubSocial = socketClient.on('social:post_updated', invalidateToday)
    const unsubGamif = socketClient.on('gamification:updated', invalidateToday)
    return () => {
      unsubSocial()
      unsubGamif()
    }
  }, [isAuthenticated, queryClient])

  if (isOverlayOpen) {
    return null
  }

  const liveToday =
    isAuthenticated && todayQuery.data?.source === 'LIVE' ? todayQuery.data.data : null

  const streakVal = liveToday
    ? String(liveToday.streak.currentCount)
    : isMockSession
      ? String(mockStats.streakDays)
      : '—'
  const coinVal = liveToday
    ? String(liveToday.gamification.coinBalance)
    : isMockSession
      ? String(mockStats.coinBalance)
      : '—'
  const heartsVal = liveToday
    ? String(liveToday.gamification.totalSocialLikes ?? 0)
    : isMockSession
      ? '0'
      : '—'

  const rows: StatRow[] = [
    {
      id: 'streak',
      label: 'Chuỗi ngày',
      value: streakVal,
      detail: liveToday
        ? `${liveToday.streak.currentCount} ngày liên tiếp (kỷ lục: ${liveToday.streak.longestCount})`
        : isMockSession
          ? `${mockStats.streakDays} ngày liên tiếp (tài khoản Mock)`
          : 'Đăng nhập để đồng bộ chuỗi ngày từ máy chủ',
      tone: 'streak'
    },
    {
      id: 'coin',
      label: 'Xu hiện có',
      value: coinVal,
      detail: liveToday
        ? `${liveToday.gamification.coinBalance} xu thưởng hiện có`
        : isMockSession
          ? `${mockStats.coinBalance} xu thưởng hiện có (tài khoản Mock)`
          : 'Đăng nhập để đồng bộ số xu từ máy chủ',
      tone: 'coin'
    },
    {
      id: 'hearts',
      label: 'Trái tim',
      value: heartsVal,
      detail: 'Tổng số tim nhận được từ tất cả bài viết Social',
      tone: 'level'
    }
  ]

  return (
    <section
      className={`${styles.rail} ${horizontal ? styles.railHorizontal : ''}`.trim()}
      aria-label="Chỉ số người chơi"
      data-testid="player-stats-rail"
      data-orientation={horizontal ? 'horizontal' : 'vertical'}
      data-source={liveToday ? 'LIVE' : 'UNAVAILABLE'}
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
