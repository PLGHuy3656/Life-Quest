import { Flame, Coins, Sparkles } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { ErrorBanner, LoadingSkeleton, SourceBadge } from '@/components/ui/StateViews'
import type { GamificationOverview } from '@/services/api/gamificationApi'
import type { DataSourceMode } from '@/types/api'
import type { TodayData, UserMe } from '@/types/domain'
import styles from './HeroSection.module.css'

function getVietnameseGreeting(hour: number): string {
  if (hour < 12) return 'Chào buổi sáng'
  if (hour < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

export interface HeroSectionProps {
  user?: UserMe
  today?: TodayData
  gamification?: GamificationOverview | null
  source: DataSourceMode
  isLoading: boolean
  error?: unknown
  onRetry: () => void
}

export function HeroSection({
  user,
  today,
  gamification,
  source,
  isLoading,
  error,
  onRetry
}: HeroSectionProps) {
  if (isLoading) {
    return (
      <Card variant="tinted">
        <LoadingSkeleton height={210} />
      </Card>
    )
  }

  if (error) {
    return (
      <Card variant="tinted" data-testid="hero-info-card">
        <ErrorBanner error={error} onRetry={onRetry} />
      </Card>
    )
  }

  // Neutral fallback — never hardcodes any personal name
  const displayName = user?.profile?.displayName?.trim() || user?.username?.trim() || 'Bạn'
  const greetingPrefix = getVietnameseGreeting(new Date().getHours())

  const level = gamification?.level ?? today?.gamification.level ?? 1
  const totalXp = gamification?.totalXp ?? today?.gamification.totalXp ?? 0
  const xpPercent =
    gamification?.progressPercentage ??
    Math.min(100, Math.max(0, Math.round(((totalXp - (level - 1) * 100) / 100) * 100)))
  const coinBalance = gamification?.coinBalance ?? today?.gamification.coinBalance ?? 0
  const streakCount = today?.streak.currentCount ?? 0
  const focusMinutes = Math.round((today?.summary.totalFocusDurationSeconds ?? 0) / 60)

  return (
    <Card variant="tinted" compact data-testid="hero-info-card">
      <div className={styles.left}>
        <div>
          <div className={styles.topRow}>
            <Chip tone="neutral">
              <Sparkles size={13} aria-hidden="true" />
              <span>{user?.profile?.title || 'Hành trình hôm nay'}</span>
            </Chip>
            <SourceBadge source={source} />
          </div>

          <h1 className={styles.greeting}>
            {greetingPrefix}, {displayName}!
          </h1>
          <p className={styles.subtitle}>
            {today
              ? `Hôm nay (${today.date}) • Hoàn thành ${today.summary.completedTasks}/${today.summary.totalTasks} nhiệm vụ.`
              : 'Bắt đầu ngày mới với những bước tiến nhỏ nhưng đều đặn.'}
          </p>
        </div>

        <div className={styles.statsRow}>
          <div className={styles.statTile}>
            <span className={styles.statLabel}>Chuỗi ngày (Streak)</span>
            <span className={styles.statValue}>
              <Flame size={16} style={{ display: 'inline', verticalAlign: '-2px', color: '#F26B3A' }} />{' '}
              {streakCount} ngày
            </span>
            <span className={styles.statHint}>
              {today?.streak.isQualifiedToday ? 'Đã giữ chuỗi hôm nay' : 'API streak đang ở mức 0'}
            </span>
          </div>

          <div className={styles.statTile}>
            <span className={styles.statLabel}>Xu thưởng (Coin)</span>
            <span className={styles.statValue}>
              <Coins size={16} style={{ display: 'inline', verticalAlign: '-2px', color: '#D49A00' }} />{' '}
              {coinBalance.toLocaleString('vi-VN')}
            </span>
            <span className={styles.statHint}>Đồng bộ UserGamification</span>
          </div>

          <div className={styles.statTile}>
            <span className={styles.statLabel}>Tập trung hôm nay</span>
            <span className={styles.statValue}>{focusMinutes} phút</span>
            <span className={styles.statHint}>Từ GET /api/v1/today</span>
          </div>
        </div>

        <div className={styles.progressStrip}>
          <div className={styles.xpMeta}>
            <div className={styles.xpHead}>
              <span>Cấp độ {level}</span>
              <span>{totalXp.toLocaleString('vi-VN')} XP</span>
            </div>
            <div className={styles.xpBarTrack} aria-hidden="true">
              <div className={styles.xpBarFill} style={{ width: `${xpPercent}%` }} />
            </div>
          </div>
          <ProgressRing
            percentage={today?.summary.completionRatePercentage ?? 0}
            size={48}
            strokeWidth={5}
            onDark
          />
        </div>
      </div>
    </Card>
  )
}
