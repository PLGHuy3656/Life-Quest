import { useEffect, useState } from 'react'
import type { HabitHistory } from '@/services/api/schedulesApi'
import { ProofPhotoForm, SavedProofPhoto, type ProofSubmitOptions } from './ProofPhotoForm'
import { Link } from 'react-router-dom'
import { CalendarDays, Check, ChevronRight, PawPrint, Send, Share2, X } from 'lucide-react'
import { FoxPawPinButton } from './FoxPawPinButton'
import { LiveTaskShareModal } from '@/features/collaboration/LiveTaskShareModal'
import { ShareProofToSocialModal } from '@/features/dashboard/ShareProofToSocialModal'
import { WEEK_DAYS, type HabitDayCellState, type PrototypeHabit } from './habitPrototypeData'
import styles from './WorkPage.module.css'

export interface HabitDetailModalProps {
  habit: PrototypeHabit | null
  pinned?: boolean
  onTogglePin?: () => void
  onClose: () => void
  live?: {
    questId?: string
    history: HabitHistory | undefined
    historyError: boolean
    goalId: string | null
    canCheckIn: boolean
    onPhoto: (file: File, options?: ProofSubmitOptions) => Promise<unknown>
  }
}

const CATEGORY_LABEL: Record<PrototypeHabit['category'], string> = {
  health: 'Sức khỏe',
  focus: 'Tập trung',
  mind: 'Học tập'
}

interface CalendarCell {
  key: string
  dayName: string
  shortDate: string
  fullLabel: string
  state: HabitDayCellState | 'unscheduled'
  isToday?: boolean
}

function buildFourWeekCells(habit: PrototypeHabit, now = new Date()): CalendarCell[] {
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const todayDow = (todayMid.getDay() + 6) % 7 // 0 = T2 .. 6 = CN
  const startMonday = new Date(
    todayMid.getFullYear(),
    todayMid.getMonth(),
    todayMid.getDate() - todayDow - 21
  )

  return Array.from({ length: 28 }, (_, idx) => {
    const cellDate = new Date(
      startMonday.getFullYear(),
      startMonday.getMonth(),
      startMonday.getDate() + idx
    )
    const dayIdx = idx % 7
    const dayName = WEEK_DAYS[dayIdx]
    const shortDate = `${cellDate.getDate()}/${cellDate.getMonth() + 1}`

    let state: HabitDayCellState
    if (cellDate.getTime() === todayMid.getTime()) {
      state = 'today'
    } else if (cellDate.getTime() > todayMid.getTime()) {
      state = 'future'
    } else {
      const pattern = habit.previewFourWeeks[idx]
      state = pattern === 'missed' ? 'missed' : 'done'
    }

    const statusText =
      state === 'done'
        ? 'Đã check-in (mẫu)'
        : state === 'today'
          ? 'Hôm nay (chưa check-in)'
          : state === 'future'
            ? 'Chưa đến'
            : 'Chưa hoàn thành'

    return {
      key: `${cellDate.getFullYear()}-${cellDate.getMonth() + 1}-${cellDate.getDate()}`,
      dayName,
      shortDate,
      fullLabel: `${dayName}, ${shortDate}: ${statusText}`,
      state
    }
  })
}

/**
 * Floating Centered Modal for Habit Detail (opened directly on /work/habits without leaving the page).
 * - Matches the approved visual reference:
 *   Header badges + Send/Pin/Close actions -> Title & schedule subtitle ->
 *   3 pastel stat cards -> 4-week calendar grid showing BOTH weekday (T2..CN) and date (dd/mm) ->
 *   Linked Quest banner -> Primary Check-in CTA (honest PENDING API notice).
 */
export function HabitDetailModal({
  habit,
  pinned = false,
  onTogglePin,
  onClose,
  live
}: HabitDetailModalProps) {
  const [notice, setNotice] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareProofTarget, setShareProofTarget] = useState<{
    executionId: string
    proofUrl: string
    dateLabel: string
  } | null>(null)

  useEffect(() => {
    setNotice(null)
    setSelectedDate(null)
    setShareOpen(false)
    setShareProofTarget(null)
  }, [habit?.id])

  useEffect(() => {
    if (!habit) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [habit, onClose])

  if (!habit) return null

  const cells: CalendarCell[] = live
    ? (live.history?.days ?? []).map((day, index) => ({
      key: day.date,
      dayName: WEEK_DAYS[index % 7],
      shortDate: `${day.date.slice(8)}/${day.date.slice(5, 7)}`,
      fullLabel: `${day.date} · ${({ COMPLETED: 'Đã check-in', INCOMPLETE: 'Chưa hoàn thành', MISSED: 'Bỏ lỡ', UNSCHEDULED: 'Không có lịch', FUTURE: 'Chưa đến ngày' })[day.status]}`,
      isToday: day.date === live.history?.today,
      state: day.status === 'COMPLETED' ? 'done' : day.status === 'UNSCHEDULED' ? 'unscheduled' : day.status === 'FUTURE' ? 'future' : day.status === 'MISSED' ? 'missed' : 'today',
    }))
    : buildFourWeekCells(habit)

  return (
    <div
      className={styles.habitModalBackdrop}
      role="presentation"
      onClick={onClose}
      data-testid="habit-detail-backdrop"
    >
      <div
        className={styles.habitModalDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="habit-modal-title"
        data-testid="habit-detail-modal"
        data-habit-id={habit.id}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar: Category pills on left, Send / Pin / Close on right */}
        <div className={styles.habitModalTopRow}>
          <div className={styles.habitModalBadges}>
            <span className={styles.habitTypeBadge}>Habit</span>
            <span className={styles.habitCategoryBadge}>{live ? 'Cá nhân' : CATEGORY_LABEL[habit.category]}</span>
            {!live && <span className={styles.pendingPill}>MẪU GIAO DIỆN</span>}
          </div>

          <div className={styles.habitModalTopActions}>
            <button
              type="button"
              className={styles.habitModalActionChip}
              data-testid="habit-detail-share-btn"
              onClick={() => {
                if (live) {
                  setShareOpen(true)
                } else {
                  setNotice('Gửi thói quen cho bạn bè ở chế độ xem trước cục bộ.')
                }
              }}
            >
              <Send size={13} aria-hidden="true" /> Chia sẻ / Đồng hành
            </button>
            <FoxPawPinButton
              pinned={pinned}
              taskTitle={habit.title}
              onToggle={() => {
                onTogglePin?.()
                setNotice(
                  !pinned
                    ? 'Đã đánh dấu ghim xem trước — lưu ghim thói quen lên Bảng ghim chờ Backend Habit API.'
                    : 'Đã bỏ đánh dấu ghim xem trước.'
                )
              }}
            />
            <button
              type="button"
              className={styles.habitModalCloseBtn}
              onClick={onClose}
              aria-label="Đóng chi tiết thói quen"
              data-testid="habit-modal-close"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Title & Reminder Subtitle */}
        <div className={styles.habitDetailHeader}>
          <h2 id="habit-modal-title" className={styles.habitModalTitle}>
            {habit.title}
          </h2>
          <p className={styles.habitDetailSubtitle}>{habit.reminderText}</p>
        </div>

        {/* 3 Pastel Stat Cards */}
        <div className={styles.habitStatGrid} data-testid="habit-stat-grid">
          <div className={`${styles.habitStatCard} ${styles.habitStatStreak}`}>
            <span className={styles.habitStatLabelStreak}>
              <PawPrint size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
              Chuỗi hiện tại
            </span>
            <div className={styles.habitStatValueRow}>
              <strong className={styles.habitStatNumber} data-testid="habit-current-streak">
                {live ? (live.history ? live.history.currentStreak : '—') : habit.previewCurrentStreak}
              </strong>
              <span className={styles.habitStatUnit}>{live ? 'lượt' : 'ngày'}</span>
            </div>
          </div>

          <div className={`${styles.habitStatCard} ${styles.habitStatRecord}`}>
            <span className={styles.habitStatLabelRecord}>Kỷ lục</span>
            <div className={styles.habitStatValueRow}>
              <strong className={styles.habitStatNumber} data-testid="habit-best-streak">
                {live ? (live.history ? live.history.longestStreak : '—') : habit.previewBestStreak}
              </strong>
              <span className={styles.habitStatUnit}>{live ? 'lượt' : 'ngày'}</span>
            </div>
          </div>

          <div className={`${styles.habitStatCard} ${styles.habitStatWeek}`}>
            <span className={styles.habitStatLabelWeek}>Tuần này</span>
            <div className={styles.habitStatValueRow}>
              <strong className={styles.habitStatNumber} data-testid="habit-week-stat">
                {live ? (live.history ? `${live.history.weekCompleted}/${live.history.weekScheduled}` : '—') : `${habit.previewWeekDone}/${habit.previewWeekTarget}`}
              </strong>
            </div>
          </div>
        </div>

        {/* 4-Week Calendar Heatmap showing BOTH weekday header (T2..CN) and date (dd/mm) */}
        <section className={styles.habitHeatmapSection} aria-label="4 tuần gần đây">
          <h3 className={styles.sectionHeading} style={{ marginBottom: 8 }}>
            4 tuần gần đây
          </h3>

          <div className={styles.habitHeatmapWeekdays} aria-hidden="true">
            {WEEK_DAYS.map((day) => (
              <span key={day} className={styles.habitHeatmapWeekdayLabel}>
                {day}
              </span>
            ))}
          </div>

          <div className={styles.habitHeatmapGrid} data-testid="habit-heatmap-grid" role="grid">
            {cells.map((cell) => {
              const isSelected = Boolean(live && selectedDate === cell.key)
              return (
                <button
                  key={cell.key}
                  type="button"
                  role="gridcell"
                  aria-label={cell.fullLabel}
                  aria-pressed={live ? isSelected : undefined}
                  title={cell.fullLabel}
                  data-state={cell.state}
                  data-date={cell.key}
                  onClick={live ? () => setSelectedDate((cur) => (cur === cell.key ? null : cell.key)) : undefined}
                  style={live ? {
                    opacity: cell.state === 'unscheduled' ? 0.45 : undefined,
                    outline: isSelected ? '2px solid #16324a' : cell.isToday ? '2px solid #E78332' : undefined,
                    cursor: 'pointer'
                  } : undefined}
                  className={`${styles.habitHeatmapCell} ${
                    cell.state === 'done'
                      ? styles.heatmapDone
                      : cell.state === 'today'
                        ? styles.heatmapToday
                        : cell.state === 'future'
                          ? styles.heatmapFuture
                          : styles.heatmapMissed
                  }`}
                >
                  <span className={styles.heatmapCellDate}>{cell.shortDate}</span>
                </button>
              )
            })}
          </div>

          {live && !live.history && <p role={live.historyError ? 'alert' : 'status'}>
            {live.historyError ? 'Chưa tải được lịch check-in.' : 'Đang tải lịch check-in…'}
          </p>}
          {live && selectedDate && (() => {
            const detail = live.history?.days.find((d) => d.date === selectedDate)
            if (!detail) return null
            const displayDate = `${detail.date.slice(8)}/${detail.date.slice(5, 7)}/${detail.date.slice(0, 4)}`
            return (
              <div className={styles.habitDateDetailCard} data-testid="habit-date-detail-card">
                <div className={styles.habitDateDetailHead}>
                  <CalendarDays size={14} aria-hidden="true" />
                  <strong>Ngày {displayDate}</strong>
                  <span className={styles.habitDateDetailStatus} data-status={detail.status}>
                    {detail.status === 'COMPLETED'
                      ? 'Đã hoàn thành'
                      : detail.status === 'INCOMPLETE'
                        ? 'Hôm nay (chưa check-in)'
                        : detail.status === 'MISSED'
                          ? 'Đã bỏ lỡ'
                          : detail.status === 'FUTURE'
                            ? 'Ngày sắp tới'
                            : 'Không có lịch'}
                  </span>
                </div>
                {detail.status === 'COMPLETED' && (
                  <div className={styles.habitDateDetailBody}>
                    {detail.completedAt && (
                      <p className={styles.habitDateDetailMeta}>
                        Hoàn thành lúc {new Date(detail.completedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                        {(detail.xpEarned || detail.coinEarned) ? ` · +${detail.xpEarned ?? 0} XP · +${detail.coinEarned ?? 0} Xu` : ''}
                      </p>
                    )}
                    {detail.proofUrl ? (
                      <>
                        <SavedProofPhoto pointer={detail.proofUrl} className={styles.completedProofImage} alt={`Ảnh minh chứng ngày ${displayDate}`} />
                        {detail.executionId && (
                          <div style={{ marginTop: 10 }}>
                            <button
                              type="button"
                              className={styles.habitModalActionChip}
                              style={{ background: '#e78332', color: '#fff', borderColor: '#e78332', fontWeight: 700 }}
                              data-testid="habit-occurrence-share-social-btn"
                              data-execution-id={detail.executionId}
                              onClick={() =>
                                setShareProofTarget({
                                  executionId: detail.executionId!,
                                  proofUrl: detail.proofUrl!,
                                  dateLabel: displayDate
                                })
                              }
                            >
                              <Share2 size={13} aria-hidden="true" /> Chia sẻ thành quả
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className={styles.habitDateDetailMeta}>Chưa có ảnh minh chứng lưu trữ cho ngày này.</p>
                    )}
                  </div>
                )}
                {detail.status === 'MISSED' && (
                  <p className={styles.habitDateDetailMeta}>Ngày này đã qua hạn check-in và không hỗ trợ check-in bù nhận thưởng.</p>
                )}
                {detail.status === 'UNSCHEDULED' && (
                  <p className={styles.habitDateDetailMeta}>Thói quen không có lịch bắt buộc vào ngày này.</p>
                )}
                {detail.status === 'FUTURE' && (
                  <p className={styles.habitDateDetailMeta}>Chưa đến thời điểm thực hiện lượt check-in này.</p>
                )}
                {detail.status === 'INCOMPLETE' && (
                  <p className={styles.habitDateDetailMeta}>Hãy tải ảnh minh chứng ở biểu mẫu bên dưới để hoàn thành hôm nay.</p>
                )}
              </div>
            )
          })()}
          <p className={styles.habitHeatmapCaption}>
            Ô cam viền là hôm nay · bấm vào từng ngày để xem trạng thái hoặc ảnh minh chứng đã lưu.
          </p>
        </section>

        {/* Linked Quest Banner */}
        {(!live || live.goalId) && <Link
          to={live?.goalId ? `/work/quests/${live.goalId}` : '/work/quests'}
          className={styles.habitQuestBanner}
          onClick={onClose}
          data-testid="habit-linked-quest-banner"
        >
          <span>{live ? 'Xem Quest liên kết' : `Góp vào Quest “${habit.linkedQuest}”`}</span>
          <ChevronRight size={16} aria-hidden="true" />
        </Link>}

        {/* Primary Check-in CTA */}
        {live ? (
          live.canCheckIn ? <ProofPhotoForm label="Check-in với ảnh" onSubmitPhoto={live.onPhoto} /> : null
        ) : <button
          type="button"
          className={styles.habitCheckinBtn}
          onClick={() =>
            setNotice(
              `Check-in thói quen & cộng +${habit.previewXp} XP đang chờ Backend Habit Execution API — chưa ghi nhận chuỗi ngày lên máy chủ.`
            )
          }
          data-testid="habit-checkin-btn"
        >
          <Check size={16} aria-hidden="true" /> Check-in hôm nay · +{habit.previewXp} XP
        </button>}

        {notice && (
          <div
            className={styles.evidenceActionNotice}
            role="status"
            style={{ marginTop: 10 }}
            data-testid="habit-modal-notice"
          >
            {notice}
          </div>
        )}
      </div>

      {live && shareProofTarget && (
        <ShareProofToSocialModal
          open={Boolean(shareProofTarget)}
          executionId={shareProofTarget.executionId}
          title={habit.title}
          proofUrl={shareProofTarget.proofUrl}
          subtitle={`Minh chứng thói quen · Ngày ${shareProofTarget.dateLabel}`}
          defaultCaption={`Hoàn thành thói quen "${habit.title}" ngày ${shareProofTarget.dateLabel}!`}
          onClose={() => setShareProofTarget(null)}
        />
      )}

      {live && shareOpen && (() => {
        const todayEntry = live.history?.days?.find((d) => d.date === live.history?.today && d.status === 'COMPLETED')
        return (
          <LiveTaskShareModal
            open={shareOpen}
            taskId={live.questId || habit.id}
            taskTitle={habit.title}
            resourceKind="HABIT"
            isHabit
            completedExecutionId={todayEntry?.executionId ?? null}
            hasProof={Boolean(todayEntry?.proofUrl)}
            onClose={() => setShareOpen(false)}
          />
        )
      })()}
    </div>
  )
}
