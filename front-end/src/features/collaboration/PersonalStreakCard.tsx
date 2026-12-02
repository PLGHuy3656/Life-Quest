import { CheckCircle2, Flame, ShieldCheck, Sparkles, Trophy } from 'lucide-react'
import { DEMO_TODAY_KEY } from '@/stores/challengesStore'
import {
  usePersonalStreakStore,
  type PersonalStreakDayStatus,
} from '@/stores/personalStreakStore'
import styles from './Collaboration.module.css'

const STATUS_BADGE: Record<PersonalStreakDayStatus, { label: string; tone: string }> = {
  PENDING: { label: 'Chờ hoàn thành hôm nay', tone: styles.status_TODO },
  MAINTAINED: { label: 'Đã giữ chuỗi hôm nay', tone: styles.status_DONE },
  AT_RISK: { label: 'Sắp đến hạn hôm nay', tone: styles.status_REVIEW },
  LOST: { label: 'Chuỗi tạm ngắt', tone: styles.status_IN_PROGRESS },
  NEUTRAL: { label: 'Ngày trung tính', tone: styles.status_TODO },
  UPCOMING: { label: 'Sắp tới', tone: styles.status_TODO },
}

export interface PersonalStreakCardProps {
  compact?: boolean
}

export function PersonalStreakCard({ compact = false }: PersonalStreakCardProps = {}) {
  const currentStreak = usePersonalStreakStore((s) => s.currentStreak)
  const bestStreak = usePersonalStreakStore((s) => s.bestStreak)
  const state = usePersonalStreakStore((s) => s.state)
  const sevenDayHistory = usePersonalStreakStore((s) => s.sevenDayHistory)
  const scheduledTasks = usePersonalStreakStore((s) => s.scheduledTasks)
  const scheduledHabits = usePersonalStreakStore((s) => s.scheduledHabits)
  const completeDemoTask = usePersonalStreakStore((s) => s.completeDemoTask)
  const checkInDemoHabit = usePersonalStreakStore((s) => s.checkInDemoHabit)

  const todayTasks = scheduledTasks.filter((t) => t.dueDayKey === DEMO_TODAY_KEY)
  const todayHabits = scheduledHabits.filter((h) => h.scheduledDayKey === DEMO_TODAY_KEY)
  const todayRec = sevenDayHistory.find((d) => d.dayKey === DEMO_TODAY_KEY)
  const badge = STATUS_BADGE[state]

  if (compact) {
    return (
      <section
        aria-label="Chuỗi kỷ luật cá nhân tóm tắt"
        data-testid="personal-streak-compact"
        style={{
          background: 'linear-gradient(135deg, var(--lq-surface-warm) 0%, var(--lq-surface) 100%)',
          border: '1px solid var(--lq-border-warm)',
          borderRadius: 'var(--lq-radius-card)',
          boxShadow: 'var(--lq-shadow-card)',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Flame size={16} color="#f26b3a" aria-hidden="true" />
          <strong style={{ fontSize: 13.5, color: '#16324a' }}>
            <span data-testid="personal-streak-compact-days">{currentStreak}</span> ngày kỷ luật
          </strong>
          <span className={`${styles.statusPill} ${badge.tone}`}>{badge.label}</span>
          <span style={{ fontSize: 11.5, color: '#5b6d82' }}>
            Hôm nay: Task {todayRec?.tasksCompletedOnTime ?? 0}/{todayTasks.length} · Habit{' '}
            {todayRec?.habitsCheckedInOnTime ?? 0}/{todayHabits.length}
          </span>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: '#5b6d82' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: '#16324a' }}>
            <Trophy size={12} color="#d99b1e" aria-hidden="true" />
            Kỷ lục {bestStreak} ngày
          </span>
          <span className={styles.rolePill}>DEMO</span>
        </div>
      </section>
    )
  }

  return (
    <section
      className={styles.projectCard}
      style={{ marginTop: 0 }}
      aria-label="Chuỗi kỷ luật cá nhân"
      data-testid="personal-streak-card"
    >
      <div className={styles.projectHead}>
        <div>
          <div className={styles.pillRow} style={{ marginBottom: 4 }}>
            <span className={styles.rolePill}>
              <Flame size={12} color="#f26b3a" aria-hidden="true" />
              <span>Personal Streak · DEMO</span>
            </span>
            <span className={`${styles.statusPill} ${badge.tone}`} data-testid="personal-streak-state">
              {badge.label}
            </span>
          </div>
          <h2 className={styles.projectTitle}>
            <span data-testid="personal-streak-days">{currentStreak}</span> ngày kỷ luật liên tiếp
          </h2>
        </div>

        <div style={{ textAlign: 'right', fontSize: 12, color: '#5b6d82' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800, color: '#16324a' }}>
            <Trophy size={13} color="#d99b1e" aria-hidden="true" />
            <span>Kỷ lục: {bestStreak} ngày</span>
          </div>
          <div>Múi giờ: Asia/Ho_Chi_Minh</div>
        </div>
      </div>

      {/* 7-Day History Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: 6,
        }}
        aria-label="Lịch sử 7 ngày gần nhất"
        data-testid="personal-streak-7day"
      >
        {sevenDayHistory.map((day) => {
          const bg =
            day.status === 'MAINTAINED'
              ? '#e8f7f4'
              : day.status === 'AT_RISK'
                ? '#fff6e0'
                : day.status === 'LOST'
                  ? '#fff0ea'
                  : '#f1f5f9'
          const color =
            day.status === 'MAINTAINED'
              ? '#0f6d5d'
              : day.status === 'AT_RISK'
                ? '#9a5b00'
                : day.status === 'LOST'
                  ? '#c84c1f'
                  : '#64748b'
          return (
            <div
              key={day.dayKey}
              style={{
                background: bg,
                color,
                borderRadius: 10,
                padding: '7px 4px',
                textAlign: 'center',
                fontSize: 11.5,
                fontWeight: 800,
              }}
              title={`${day.dayKey}: ${STATUS_BADGE[day.status].label}`}
            >
              <div>{day.label}</div>
              <div style={{ fontSize: 10, marginTop: 2 }}>
                {day.status === 'MAINTAINED'
                  ? '✓'
                  : day.status === 'NEUTRAL'
                    ? '—'
                    : day.status === 'LOST'
                      ? '×'
                      : '•'}
              </div>
            </div>
          )
        })}
      </div>

      {/* Today's Mixed Task & Habit Conditions */}
      <div className={styles.milestoneBlock}>
        <div className={styles.projectHead}>
          <strong style={{ fontSize: 13 }}>
            Điều kiện hôm nay: Task ({todayRec?.tasksCompletedOnTime ?? 0}/{todayTasks.length}) ·
            Habit ({todayRec?.habitsCheckedInOnTime ?? 0}/{todayHabits.length})
          </strong>
          <span style={{ fontSize: 11, color: '#64748b' }}>
            Hoàn thành đủ &amp; đúng hạn cả hai
          </span>
        </div>

        <div className={styles.pillRow}>
          {todayTasks.map((t) => {
            const done = Boolean(t.completedAtIso)
            return (
              <button
                key={t.id}
                type="button"
                disabled={done}
                className={done ? styles.btnTeal : styles.btnSecondary}
                onClick={() => completeDemoTask(t.id)}
                data-testid={`personal-task-btn-${t.id}`}
              >
                <CheckCircle2 size={13} aria-hidden="true" />
                <span>
                  Task: {t.title} {done ? '✓' : '(Demo)'}
                </span>
              </button>
            )
          })}

          {todayHabits.map((h) => {
            const done = Boolean(h.checkedInAtIso)
            return (
              <button
                key={h.id}
                type="button"
                disabled={done}
                className={done ? styles.btnTeal : styles.btnSecondary}
                onClick={() => checkInDemoHabit(h.id)}
                data-testid={`personal-habit-btn-${h.id}`}
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>
                  Habit: {h.title} {done ? '✓' : '(Demo)'}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className={styles.infoBox}>
        <ShieldCheck size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
        Tách biệt hoàn toàn với <strong>Social Streak</strong>. Ngày không có Task/Habit đến hạn là{' '}
        <strong>Ngày trung tính</strong> (không tự thưởng, không mất chuỗi). Chế độ xem trước cục bộ
        — không thay đổi chuỗi tài khoản thật.
      </div>
    </section>
  )
}
