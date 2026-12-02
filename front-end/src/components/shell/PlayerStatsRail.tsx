import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Coins, Flame, Heart } from 'lucide-react'
import { useGamificationMeQuery, useStreaksQuery, useTodayQuery } from '@/hooks/useDashboardData'
import { shopApi } from '@/services/api/shopApi'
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
  const qc = useQueryClient()
  const railRef = useRef<HTMLElement>(null)
  const [openStat, setOpenStat] = useState<StatId | null>(null)
  const [pinnedHearts, setPinnedHearts] = useState(false)
  const [heartBuyMsg, setHeartBuyMsg] = useState<string | null>(null)
  const [heartBuyErr, setHeartBuyErr] = useState<string | null>(null)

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
  const isMissingHeart = Boolean(liveHeart && liveHeart.balance < liveHeart.maxBalance)
  const isHeartsPopoverOpen = openStat === 'hearts' || pinnedHearts

  const heartRecoveryQuery = useQuery({
    queryKey: ['heart-recovery'],
    queryFn: () => shopApi.getHeartRecoveryStatus(),
    enabled: isAuthenticated && isMissingHeart && isHeartsPopoverOpen,
    staleTime: 10_000,
  })

  const recoverHeartMut = useMutation({
    mutationFn: () => {
      const key =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `sidebar-heart-${crypto.randomUUID()}`
          : `sidebar-heart-${Date.now()}-${Math.random().toString(36).slice(2)}`
      return shopApi.recoverHeartWithCoin(key)
    },
    onSuccess: (res) => {
      setHeartBuyErr(null)
      setHeartBuyMsg(`Đã hồi +1 Tim (${res.balanceAfter}/${res.maxBalance})!`)
      void qc.invalidateQueries({ queryKey: ['heart-recovery'] })
      void qc.invalidateQueries({ queryKey: ['gamification'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err: Error) => {
      setHeartBuyMsg(null)
      setHeartBuyErr(err.message || 'Không thể mua Tim lúc này.')
    },
  })

  useEffect(() => {
    if (!pinnedHearts) return
    const onDocDown = (e: MouseEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) {
        setPinnedHearts(false)
        setOpenStat(null)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedHearts(false)
        setOpenStat(null)
      }
    }
    document.addEventListener('mousedown', onDocDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [pinnedHearts])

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
      ref={railRef}
      className={`${styles.rail} ${horizontal ? styles.railHorizontal : ''}`.trim()}
      aria-label="Chỉ số người chơi"
      data-testid="player-stats-rail"
      data-orientation={horizontal ? 'horizontal' : 'vertical'}
      data-source={liveGamification || liveToday ? 'LIVE' : 'UNAVAILABLE'}
      data-total-xp={liveGamification ? String(liveGamification.totalXp) : ''}
      data-level={liveGamification ? String(liveGamification.level) : ''}
      onMouseLeave={() => {
        if (!pinnedHearts) setOpenStat(null)
      }}
    >
      {rows.map((row) => {
        const isHeartsRow = row.id === 'hearts'
        const canQuickBuyHeart = isHeartsRow && isMissingHeart
        const isOpen = isHeartsRow ? isHeartsPopoverOpen : openStat === row.id
        const Icon = row.id === 'streak' ? Flame : row.id === 'coin' ? Coins : Heart
        const hrStatus = heartRecoveryQuery.data
        const coinPrice = hrStatus?.coinRecovery.priceCoin ?? 100
        const canClickBuy = Boolean(
          hrStatus
            ? hrStatus.coinRecovery.eligible
            : liveGamification && liveGamification.coinBalance >= coinPrice,
        )
        const ineligibleReason = hrStatus?.coinRecovery.reasonIfIneligible
          ? hrStatus.coinRecovery.purchasedToday
            ? 'Đã mua hôm nay (tối đa 1 lượt/ngày)'
            : (liveGamification?.coinBalance ?? 0) < coinPrice
              ? `Cần ${coinPrice} Xu để hồi +1 Tim`
              : hrStatus.coinRecovery.reasonIfIneligible
          : liveGamification && liveGamification.coinBalance < coinPrice
            ? `Cần ${coinPrice} Xu để hồi +1 Tim`
            : null

        return (
          <div key={row.id} className={styles.itemWrap}>
            <button
              type="button"
              className={`${styles.statBtn} ${styles[`tone_${row.tone}`]}`}
              data-testid={`player-stat-${row.id}`}
              aria-label={`${row.label}: ${row.value} — ${row.detail}`}
              aria-describedby={isOpen ? `player-stat-tip-${row.id}` : undefined}
              onMouseEnter={() => {
                setOpenStat(row.id)
                if (isHeartsRow) {
                  setHeartBuyMsg(null)
                  setHeartBuyErr(null)
                }
              }}
              onFocus={() => setOpenStat(row.id)}
              onBlur={() => {
                if (!canQuickBuyHeart) {
                  setOpenStat((cur) => (cur === row.id ? null : cur))
                }
              }}
              onClick={() => {
                if (canQuickBuyHeart) {
                  setHeartBuyMsg(null)
                  setHeartBuyErr(null)
                  setPinnedHearts((prev) => {
                    const next = !prev
                    setOpenStat(next ? 'hearts' : null)
                    return next
                  })
                } else {
                  setPinnedHearts(false)
                  setOpenStat((cur) => (cur === row.id ? null : row.id))
                }
              }}
            >
              {canQuickBuyHeart && (
                <span className={styles.heartBuyDot} aria-hidden="true">
                  +
                </span>
              )}
              <span className={styles.iconCircle} aria-hidden="true">
                <Icon size={14} strokeWidth={2.25} />
              </span>
              <span className={styles.valueText}>{row.value}</span>
            </button>

            {isOpen && (
              <div
                id={`player-stat-tip-${row.id}`}
                role={canQuickBuyHeart ? 'dialog' : 'tooltip'}
                aria-label={canQuickBuyHeart ? 'Hồi phục Trái tim nhanh' : undefined}
                className={`${styles.tooltip} ${canQuickBuyHeart ? styles.tooltipInteractive : ''}`.trim()}
                data-testid={`player-stat-tooltip-${row.id}`}
              >
                <span className={styles.tipTitle}>
                  {row.label}
                  {liveHeart && isHeartsRow ? ` (${liveHeart.balance}/${liveHeart.maxBalance})` : ''}
                </span>
                <span className={styles.tipDetail}>{row.detail}</span>

                {canQuickBuyHeart && (
                  <>
                    {hrStatus && (
                      <div className={styles.tipMetaRow}>
                        Kỷ luật: {hrStatus.disciplineRecovery.currentDays}/{hrStatus.disciplineRecovery.targetDays} ngày
                        {hrStatus.naturalRecovery.active && hrStatus.naturalRecovery.remainingMs !== null
                          ? ` · Tự hồi sau ~${Math.max(1, Math.ceil(hrStatus.naturalRecovery.remainingMs / 3_600_000))} giờ`
                          : ''}
                      </div>
                    )}
                    <button
                      type="button"
                      className={styles.tipBuyBtn}
                      disabled={!canClickBuy || recoverHeartMut.isPending}
                      data-testid="sidebar-heart-buy-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        recoverHeartMut.mutate()
                      }}
                    >
                      <Coins size={12} aria-hidden="true" />
                      <span>
                        {recoverHeartMut.isPending
                          ? 'Đang hồi phục...'
                          : `Mua +1 Tim (${coinPrice} Xu)`}
                      </span>
                    </button>
                    {ineligibleReason && !heartBuyMsg && (
                      <span className={styles.tipMetaRow} data-testid="sidebar-heart-ineligible">
                        {ineligibleReason}
                      </span>
                    )}
                    {heartBuyMsg && (
                      <span className={styles.tipFeedbackOk} role="status" data-testid="sidebar-heart-success">
                        {heartBuyMsg}
                      </span>
                    )}
                    {heartBuyErr && (
                      <span className={styles.tipFeedbackErr} role="alert" data-testid="sidebar-heart-error">
                        {heartBuyErr}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
