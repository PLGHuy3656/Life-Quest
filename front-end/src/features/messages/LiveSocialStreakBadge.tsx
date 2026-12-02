import { Flame, Sparkles, Trophy } from 'lucide-react'
import type { SocialStreakSummaryDto } from '@/services/api/collaborationApi'

export interface LiveSocialStreakBadgeProps {
  streak?: SocialStreakSummaryDto | null
  compact?: boolean
  onClick?: () => void
}

export function LiveSocialStreakBadge({
  streak,
  compact = false,
  onClick,
}: LiveSocialStreakBadgeProps) {
  if (!streak) return null

  const isActive = streak.status === 'ACTIVE'
  const isLost = streak.status === 'LOST'

  let bg = '#fff7ec'
  let border = '#f3d7b3'
  let color = '#9a4d12'
  let label = `Chuỗi ${streak.formationDays}/3`

  if (isActive) {
    bg = streak.todayQualified ? '#ecfdf3' : '#fff3e8'
    border = streak.todayQualified ? '#abefc6' : '#f7c9a6'
    color = streak.todayQualified ? '#067647' : '#c2410c'
    label = compact
      ? `${streak.currentStreak}d`
      : `Chuỗi ${streak.currentStreak} ngày`
  } else if (isLost) {
    bg = '#f8f5ef'
    border = '#dfd3c0'
    color = '#667085'
    label = compact
      ? `${streak.formationDays}/3`
      : `Mất chuỗi · ${streak.formationDays}/3`
  } else if (compact) {
    label = `${streak.formationDays}/3`
  }

  const tooltip = isActive
    ? `Chuỗi đồng hành ${streak.currentStreak} ngày (Dài nhất: ${streak.longestStreak} ngày) • Hôm nay: ${streak.todayContributorCount}/${streak.requiredContributors}`
    : `Đang hình thành chuỗi (${streak.formationDays}/3 ngày liên tiếp) • Hôm nay: ${streak.todayContributorCount}/${streak.requiredContributors}`

  return (
    <button
      type="button"
      onClick={onClick}
      title={tooltip}
      data-testid="live-social-streak-badge"
      data-streak-status={streak.status}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: compact ? '2px 7px' : '4px 10px',
        borderRadius: 999,
        border: `1px solid ${border}`,
        background: bg,
        color,
        fontSize: compact ? 11 : 12,
        fontWeight: 700,
        cursor: onClick ? 'pointer' : 'default',
        whiteSpace: 'nowrap',
      }}
    >
      {isActive ? (
        <Flame size={compact ? 11 : 13} aria-hidden="true" />
      ) : (
        <Sparkles size={compact ? 11 : 13} aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  )
}

export interface LiveSocialStreakPanelProps {
  streak?: SocialStreakSummaryDto | null
  onOpenShareActivity?: () => void
}

export function LiveSocialStreakPanel({
  streak,
  onOpenShareActivity,
}: LiveSocialStreakPanelProps) {
  if (!streak) return null

  const isActive = streak.status === 'ACTIVE'
  const isLost = streak.status === 'LOST'
  const statusLabel = isActive
    ? 'Chuỗi đang hoạt động'
    : isLost
      ? 'Đã mất chuỗi — bắt đầu lại'
      : streak.formationDays > 0
        ? `Đang hình thành (${streak.formationDays}/3 ngày)`
        : 'Chưa hình thành (0/3 ngày)'

  const progressRatio =
    streak.requiredContributors > 0
      ? Math.min(100, Math.round((streak.todayContributorCount / streak.requiredContributors) * 100))
      : 0

  return (
    <section
      data-testid="live-social-streak-panel"
      style={{
        padding: 14,
        borderRadius: 14,
        border: '1px solid #eadfce',
        background: isActive ? '#fffaf4' : '#fdfbf7',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <span
            style={{
              width: 28,
              height: 28,
              borderRadius: 10,
              background: isActive ? '#ffedd5' : '#f3ece0',
              color: isActive ? '#c2410c' : '#16324a',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Flame size={15} aria-hidden="true" />
          </span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#16324a' }}>Chuỗi đồng hành</div>
            <div style={{ fontSize: 11.5, color: '#667085' }}>{statusLabel}</div>
          </div>
        </div>
        <span
          style={{
            padding: '3px 9px',
            borderRadius: 999,
            background: isActive ? '#fff0e2' : '#f3ece0',
            color: isActive ? '#c2410c' : '#475467',
            fontSize: 12,
            fontWeight: 800,
          }}
        >
          {isActive ? `${streak.currentStreak} ngày` : `${streak.formationDays}/3`}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475467' }}>
          <span>Hôm nay ({streak.businessDay})</span>
          <strong style={{ color: streak.todayQualified ? '#067647' : '#16324a' }}>
            {streak.todayContributorCount}/{streak.requiredContributors} thành viên
          </strong>
        </div>
        <div
          style={{
            height: 7,
            borderRadius: 999,
            background: '#efe7da',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${progressRatio}%`,
              height: '100%',
              background: streak.todayQualified ? '#16a34a' : '#f26b3a',
              borderRadius: 999,
              transition: 'width 0.25s ease',
            }}
          />
        </div>
        <div style={{ fontSize: 11.5, color: '#667085', lineHeight: 1.4 }}>
          {streak.todayQualified
            ? 'Hôm nay đã đạt điều kiện giữ Chuỗi!'
            : `Cần thêm ${streak.remainingContributors} thành viên chia sẻ hoạt động hoàn thành hôm nay.`}
          {streak.todayContributedByMe && ' (Bạn đã đóng góp hôm nay)'}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: 6,
          borderTop: '1px dashed #e5dac7',
          fontSize: 11.5,
          color: '#475467',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Trophy size={12} aria-hidden="true" />
          Kỷ lục: <strong style={{ color: '#16324a' }}>{streak.longestStreak} ngày</strong>
        </span>
        {onOpenShareActivity && (
          <button
            type="button"
            data-testid="streak-panel-share-btn"
            onClick={onOpenShareActivity}
            style={{
              padding: '5px 10px',
              borderRadius: 9,
              border: '1px solid #f26b3a',
              background: '#fff3eb',
              color: '#c2410c',
              fontSize: 11.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Chia sẻ hoàn thành
          </button>
        )}
      </div>
    </section>
  )
}
