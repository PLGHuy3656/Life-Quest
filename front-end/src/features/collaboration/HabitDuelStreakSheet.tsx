import { useEffect, useMemo, useState } from 'react'
import { Calendar, Check, Swords, X } from 'lucide-react'
import { DEMO_TODAY_KEY } from '@/stores/challengesStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import type { HabitDuelDurationDays } from './collaborationTypes'
import styles from './Collaboration.module.css'

export interface HabitDuelStreakSheetProps {
  open: boolean
  habitId: string
  habitTitle: string
  onClose: () => void
}

const DURATION_OPTIONS: readonly { days: HabitDuelDurationDays; tag: string }[] = [
  { days: 7, tag: 'Sprint ngắn' },
  { days: 14, tag: 'Tạo nhịp' },
  { days: 30, tag: 'Bền bỉ' },
]

const AVATAR_BG: Record<string, string> = {
  coral: '#f26b3a',
  teal: '#168c78',
  navy: '#16324a',
  gold: '#d99b1e',
  slate: '#64748b',
}

function addDaysIso(startIso: string, days: number): string {
  const base = new Date(`${startIso}T00:00:00Z`)
  if (Number.isNaN(base.getTime())) return startIso
  base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}

export function HabitDuelStreakSheet({
  open,
  habitId,
  habitTitle,
  onClose,
}: HabitDuelStreakSheetProps) {
  const [opponentId, setOpponentId] = useState<string>('user-giahuy')
  const [durationDays, setDurationDays] = useState<HabitDuelDurationDays>(7)
  const [startDate, setStartDate] = useState<string>(DEMO_TODAY_KEY)
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  const allPeople = useFriendsStore((s) => s.people)
  // FE-18J Privacy: Habit Duel 1v1 requires FRIEND relation (group membership !== friendship; blocked excluded)
  const friends = useMemo(
    () => allPeople.filter((p) => p.relation === 'FRIEND'),
    [allPeople]
  )
  const createHabitDuel = useSocialCollaborationStore((s) => s.createHabitDuel)

  const selectedOpponent = useMemo(
    () => friends.find((f) => f.id === opponentId) ?? friends[0] ?? null,
    [friends, opponentId]
  )
  const computedEndDate = useMemo(() => addDaysIso(startDate, durationDays), [startDate, durationDays])

  useEffect(() => {
    if (open) setFeedback(null)
  }, [open, habitId])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const handleCreateDuel = () => {
    const res = createHabitDuel({
      habitId,
      habitTitle,
      opponentUserId: opponentId,
      durationDays,
      commonStartDate: startDate,
    })
    setFeedback(
      res.ok
        ? {
            kind: 'success',
            text: `Đã gửi lời mời Habit Duel 1v1 “${habitTitle}” (${durationDays} ngày: ${startDate} → ${computedEndDate} · chờ đối thủ Chấp nhận · DEMO).`,
          }
        : { kind: 'error', text: res.message }
    )
  }

  return (
    <div
      className={styles.sheetBackdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={styles.sheetDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="habit-duel-sheet-title"
        data-testid="habit-duel-streak-sheet"
      >
        {/* Synced Facebook-style Centered Header */}
        <div className={styles.fbShareHeader}>
          <h2 id="habit-duel-sheet-title" className={styles.fbShareTitle}>
            Thách đấu Habit 1v1
          </h2>
          <button
            type="button"
            className={styles.fbCloseBtn}
            onClick={onClose}
            aria-label="Đóng"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.sheetBody}>
          {/* Synced Top Summary & 1v1 VS Matchup Block */}
          <div className={styles.fbComposerCard} data-testid="habit-duel-matchup-preview">
            <div className={styles.duelMatchupBanner}>
              <div className={styles.duelPlayerCol}>
                <span className={styles.duelAvatar} style={{ background: '#16324a' }}>
                  LQ
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className={styles.duelPlayerName}>Bạn</div>
                  <div className={styles.duelPlayerRole}>Người mời</div>
                </div>
              </div>

              <div className={styles.duelVsCenter}>
                <span className={styles.duelVsPill}>VS</span>
                <span className={styles.duelWindowText}>{durationDays} ngày</span>
              </div>

              <div className={`${styles.duelPlayerCol} ${styles.duelPlayerColRight}`}>
                <span
                  className={styles.duelAvatar}
                  style={{
                    background: selectedOpponent
                      ? AVATAR_BG[selectedOpponent.avatarTone] ?? '#168c78'
                      : '#64748b',
                  }}
                >
                  {selectedOpponent?.initials ?? '?'}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className={styles.duelPlayerName}>
                    {selectedOpponent?.displayName ?? 'Chọn bạn'}
                  </div>
                  <div className={styles.duelPlayerRole}>Bạn bè</div>
                </div>
              </div>
            </div>

            <div className={styles.fbTaskPreviewChip}>
              <span
                style={{
                  fontWeight: 700,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {habitTitle || 'Thói quen hàng ngày'}
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#168c78', flexShrink: 0 }}>
                Không cược Xu · Hòa = DRAW
              </span>
            </div>
          </div>

          {/* Synced Horizontal Circular Avatar Strip (Facebook-style) */}
          <div>
            <div className={styles.fbSectionTitle}>
              <span>Chọn đối thủ (Bạn bè)</span>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>
                {selectedOpponent ? `Đang chọn: ${selectedOpponent.displayName}` : `${friends.length} người hợp lệ`}
              </span>
            </div>
            <div className={styles.fbAvatarStrip}>
              {friends.map((p) => {
                const selected = opponentId === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={styles.fbAvatarItem}
                    onClick={() => setOpponentId(p.id)}
                    data-testid={`habit-duel-opp-${p.slug}`}
                  >
                    <span
                      className={`${styles.fbAvatarCircleWrap} ${
                        selected ? styles.fbAvatarCircleWrapSelected : ''
                      }`.trim()}
                    >
                      <span
                        className={styles.fbAvatarCircle}
                        style={{ background: AVATAR_BG[p.avatarTone] ?? '#168c78' }}
                      >
                        {p.initials}
                      </span>
                      {selected && (
                        <span className={styles.fbAvatarCheckBadge} aria-hidden="true">
                          <Check size={11} />
                        </span>
                      )}
                    </span>
                    <span className={styles.fbAvatarName}>{p.displayName}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 3-Col Duration Selector Cards */}
          <div>
            <div className={styles.fbSectionTitle} style={{ marginBottom: 6 }}>
              <span>Thời lượng thi đấu</span>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>
                Chuỗi liên tiếp dài nhất thắng
              </span>
            </div>
            <div className={styles.duelDurationGrid}>
              {DURATION_OPTIONS.map((opt) => {
                const active = durationDays === opt.days
                return (
                  <button
                    key={opt.days}
                    type="button"
                    className={`${styles.duelDurationCard} ${
                      active ? styles.duelDurationCardActive : ''
                    }`.trim()}
                    onClick={() => setDurationDays(opt.days)}
                    data-testid={`habit-duel-duration-${opt.days}`}
                  >
                    <span className={styles.duelDurationDays}>{opt.days} ngày</span>
                    <span className={styles.duelDurationTag}>{opt.tag}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Start Date + Computed End Date Side-by-Side */}
          <div className={styles.duelDateRow}>
            <label style={{ fontSize: 12, fontWeight: 800, color: '#16324a' }}>
              Ngày bắt đầu chung
              <input
                type="date"
                className={styles.selectInput}
                style={{ width: '100%', marginTop: 5 }}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                data-testid="habit-duel-start-date"
              />
            </label>

            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#16324a', marginBottom: 5 }}>
                Ngày kết thúc
              </div>
              <div className={styles.duelEndDateBox}>
                <Calendar size={13} color="#168c78" aria-hidden="true" />
                <span>{computedEndDate}</span>
              </div>
            </div>
          </div>

          {feedback && (
            <div
              className={feedback.kind === 'success' ? styles.successBox : styles.errorBox}
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              data-testid="habit-duel-sheet-feedback"
            >
              {feedback.text}
            </div>
          )}
        </div>

        <div className={styles.sheetFooter}>
          <button type="button" className={styles.btnSecondary} onClick={onClose}>
            Đóng
          </button>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={handleCreateDuel}
            data-testid="habit-duel-submit-btn"
          >
            <Swords size={14} aria-hidden="true" />
            <span>Gửi lời mời Habit Duel</span>
          </button>
        </div>
      </div>
    </div>
  )
}
