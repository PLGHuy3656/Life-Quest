import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { mediaApi } from '@/services/api/mediaApi'
import { collaborationApi, type WorkHubCollaborationDto } from '@/services/api/collaborationApi'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Archive,
  Check,
  ChevronRight,
  Edit3,
  Info,
  PauseCircle,
  PawPrint,
  PlayCircle,
  Plus,
  Share2,
  Sparkles,
  Swords,
  Trash2,
  X
} from 'lucide-react'
import { HabitDuelStreakSheet } from '@/features/collaboration/HabitDuelStreakSheet'
import { ShareProofToSocialModal } from '@/features/dashboard/ShareProofToSocialModal'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { useStreaksQuery } from '@/hooks/useDashboardData'
import {
  useExecutionMutations,
  useQuestMutations,
  useScheduleMutations,
  useTaskExecutionsQuery,
  useUserSchedulesQuery
} from '@/hooks/useWorkData'
import { schedulesApi, type UserQuestSchedule } from '@/services/api/schedulesApi'
import { useAuthStore } from '@/stores/authStore'
import type { QuestExecution } from '@/types/domain'
import { BUSINESS_TIMEZONE, formatBusinessDate, formatLocalDate, parseLocalDate } from '@/utils/date'
import { validateCreationTitle } from './creationContract'
import { FoxPawPinButton } from './FoxPawPinButton'
import {
  HabitCollaborationAndChallengesSection,
  type HabitDomainFilter
} from './HabitCollaborationAndChallengesSection'
import { HabitDetailModal } from './HabitDetailModal'
import { PROTOTYPE_HABITS, WEEK_DAYS, type PrototypeHabit } from './habitPrototypeData'
import { WorkHubSwitcher } from './WorkHubSwitcher'
import styles from './WorkPage.module.css'

const CATEGORY_META: Record<PrototypeHabit['category'], { label: string; className: string }> = {
  health: { label: 'Sức khỏe', className: styles.habitCatHealth },
  focus: { label: 'Tập trung', className: styles.habitCatFocus },
  mind: { label: 'Học tập', className: styles.habitCatMind }
}

// Maps Monday-first index (0=T2..6=CN) to JS getDay() (0=CN, 1=T2..6=T7)
const MON0_TO_JS_DOW = [1, 2, 3, 4, 5, 6, 0] as const

interface CurrentWeekDay {
  dayLabel: string
  dateLabel: string
  ymd: string
  jsDow: number
  isToday: boolean
}

function buildCurrentWeekDays(now = new Date()): CurrentWeekDay[] {
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const todayDow = (todayMid.getDay() + 6) % 7 // 0 = T2 .. 6 = CN
  const monday = new Date(
    todayMid.getFullYear(),
    todayMid.getMonth(),
    todayMid.getDate() - todayDow
  )

  return WEEK_DAYS.map((dayLabel, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx)
    return {
      dayLabel,
      dateLabel: `${d.getDate()}/${d.getMonth() + 1}`,
      ymd: formatLocalDate(d),
      jsDow: d.getDay(),
      isToday: idx === todayDow
    }
  })
}

function getScheduleDateKey(iso: string | null | undefined, timezone: string): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return formatBusinessDate(d, timezone)
}

function isSchedulePlannedOnDay(schedule: UserQuestSchedule, day: CurrentWeekDay): boolean {
  if (!schedule.isActive) return false
  const startKey = getScheduleDateKey(schedule.startAt, schedule.timezone)
  const endKey = getScheduleDateKey(schedule.endAt, schedule.timezone)
  if (startKey && day.ymd < startKey) return false
  if (endKey && day.ymd > endKey) return false

  const rule = schedule.recurrenceRule
  if (!rule || rule.frequency === 'DAILY') return true
  if (rule.frequency === 'WEEKLY') {
    const days = Array.isArray(rule.daysOfWeek) ? rule.daysOfWeek : []
    return days.length === 0 ? true : days.includes(day.jsDow)
  }
  if (rule.frequency === 'MONTHLY') {
    return day.ymd.slice(8, 10) === startKey?.slice(8, 10)
  }
  return false
}

function formatCadenceLabel(schedule: UserQuestSchedule): string {
  const rule = schedule.recurrenceRule
  const timeSuffix = rule?.timeOfDay ? ` · ${rule.timeOfDay}` : ''
  if (!rule || rule.frequency === 'DAILY') return `Mỗi ngày${timeSuffix}`
  if (rule.frequency === 'WEEKLY') {
    const days = Array.isArray(rule.daysOfWeek) ? rule.daysOfWeek : []
    if (days.length === 0 || days.length === 7) return `Mỗi ngày${timeSuffix}`
    const labels = WEEK_DAYS.filter((_, idx) => days.includes(MON0_TO_JS_DOW[idx]))
    return `${labels.join(', ')}${timeSuffix}`
  }
  return `Hằng tháng${timeSuffix}`
}

function getExecutionDateKey(ex: QuestExecution, timezone: string): string | null {
  return getScheduleDateKey(ex.scheduledAt ?? ex.startedAt ?? ex.completedAt, timezone)
}

export function HabitsPage() {
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const [isScrolled, setIsScrolled] = useState(false)
  const [selectedLiveScheduleId, setSelectedLiveScheduleId] = useState<string | null>(null)
  const [selectedHabit, setSelectedHabit] = useState<PrototypeHabit | null>(null)
  const [duelSheetHabit, setDuelSheetHabit] = useState<PrototypeHabit | null>(null)
  const [pinnedHabitIds, setPinnedHabitIds] = useState<Record<string, boolean>>({
    'hab-proto-1': true
  })

  // Live Habit management state
  const [createOpen, setCreateOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newFrequency, setNewFrequency] = useState<'DAILY' | 'WEEKLY'>('DAILY')
  const [newWeekdays, setNewWeekdays] = useState<number[]>([1, 2, 3, 4, 5])
  const [newTimeOfDay, setNewTimeOfDay] = useState('08:00')
  const [newEndDate, setNewEndDate] = useState('')
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editFrequency, setEditFrequency] = useState<'DAILY' | 'WEEKLY'>('DAILY')
  const [editTimeOfDay, setEditTimeOfDay] = useState('08:00')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [rewardFeedback, setRewardFeedback] = useState<string | null>(null)
  const [completedHabitShare, setCompletedHabitShare] = useState<{
    executionId: string
    title: string
    proofUrl: string | null
    dateLabel: string
  } | null>(null)
  const [habitShareModalOpen, setHabitShareModalOpen] = useState(false)

  const todayYmd = formatBusinessDate(new Date())
  const currentWeekDays = useMemo(() => buildCurrentWeekDays(parseLocalDate(todayYmd)), [todayYmd])

  // Live Backend Queries (account-scoped, ZERO mock fallback when authenticated)
  const schedulesQuery = useUserSchedulesQuery({ scheduleType: 'RECURRING' })
  const executionsQuery = useTaskExecutionsQuery()
  const streaksQuery = useStreaksQuery()
  const questMut = useQuestMutations()
  const execMut = useExecutionMutations()
  const scheduleMut = useScheduleMutations(undefined)

  const liveSchedules = useMemo(
    () => (Array.isArray(schedulesQuery.data) ? schedulesQuery.data : []),
    [schedulesQuery.data]
  )
  const liveExecutions = useMemo(
    () => (Array.isArray(executionsQuery.data) ? executionsQuery.data : []),
    [executionsQuery.data]
  )
  const selectedLiveSchedule = liveSchedules.find((schedule) => schedule.id === selectedLiveScheduleId)
  const ownerId = useAuthStore((state) => state.user?.id)
  const historyQuery = useQuery({
    queryKey: ['habit-history', ownerId, selectedLiveScheduleId],
    queryFn: () => schedulesApi.history(selectedLiveScheduleId!),
    enabled: Boolean(ownerId && selectedLiveScheduleId),
  })
  const primaryStreak = useMemo(() => {
    const list = Array.isArray(streaksQuery.data) ? streaksQuery.data : []
    return list[0] ?? null
  }, [streaksQuery.data])

  const completedDaysBySchedule = useMemo(() => {
    const map = new Map<string, Set<string>>()
    const schedulesById = new Map(liveSchedules.map((schedule) => [schedule.id, schedule]))
    const legacySchedules = new Map<string, UserQuestSchedule | null>()
    for (const schedule of liveSchedules) {
      legacySchedules.set(schedule.questId, legacySchedules.has(schedule.questId) ? null : schedule)
    }
    for (const ex of liveExecutions) {
      if (ex.status !== 'COMPLETED') continue
      const schedule = ex.scheduleId ? schedulesById.get(ex.scheduleId) : legacySchedules.get(ex.questId)
      if (!schedule) continue
      const key = getExecutionDateKey(ex, schedule.timezone)
      if (!key) continue
      const set = map.get(schedule.id) ?? new Set<string>()
      set.add(key)
      map.set(schedule.id, set)
    }
    return map
  }, [liveExecutions, liveSchedules])

  const toggleHabitPin = (habitId: string) => {
    setPinnedHabitIds((prev) => ({ ...prev, [habitId]: !prev[habitId] }))
  }

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const toggleWeekday = (jsDow: number) => {
    setNewWeekdays((prev) =>
      prev.includes(jsDow)
        ? prev.length > 1
          ? prev.filter((d) => d !== jsDow)
          : prev
        : [...prev, jsDow]
    )
  }

  const handleCreateHabit = async (e: FormEvent) => {
    e.preventDefault()
    setActionError(null)
    setRewardFeedback(null)

    const titleErr = validateCreationTitle(newTitle)
    if (titleErr) {
      setActionError(titleErr)
      return
    }

    const startAt = new Date(`${todayYmd}T00:00:00+07:00`)
    const endAt = newEndDate ? new Date(`${newEndDate}T23:59:59+07:00`) : null
    if (endAt && startAt >= endAt) {
      setActionError('Ngày kết thúc phải sau ngày bắt đầu.')
      return
    }

    setBusyId('create')
    try {
      // Uses existing Reward Policy V1 LOW tier (priority: 3 -> 10 XP / 5 Coin)
      const createdQuest = await questMut.createQuest.mutateAsync({
        title: newTitle.trim(),
        type: 'SIMPLE',
        priority: 3,
        proofRequirement: 'REQUIRED'
      })

      await schedulesApi.create(createdQuest.id, {
        scheduleType: 'RECURRING',
        timezone: BUSINESS_TIMEZONE,
        startAt: startAt.toISOString(),
        endAt: endAt ? endAt.toISOString() : null,
        recurrenceRule: {
          frequency: newFrequency,
          interval: 1,
          ...(newFrequency === 'WEEKLY' ? { daysOfWeek: newWeekdays } : {}),
          timeOfDay: newTimeOfDay || '08:00'
        }
      })

      await schedulesQuery.refetch()
      setNewTitle('')
      setNewEndDate('')
      setCreateOpen(false)
      setRewardFeedback(`Đã tạo thói quen "${createdQuest.title}" (+${createdQuest.xpReward} XP · +${createdQuest.coinReward} Xu mỗi ngày hoàn thành).`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể tạo thói quen lúc này.')
    } finally {
      setBusyId(null)
    }
  }

  const handleCompleteToday = async (
    schedule: UserQuestSchedule,
    file: File,
    options?: { acknowledgeSimilarProof?: boolean }
  ) => {
    if (busyId || !schedule.isActive) throw new Error('Lịch check-in hiện không khả dụng.')
    setActionError(null)
    setRewardFeedback(null)
    setBusyId(schedule.id)
    try {
      const running = liveExecutions.find((execution) =>
        execution.questId === schedule.questId && (execution.scheduleId === schedule.id || !execution.scheduleId) &&
        execution.status === 'IN_PROGRESS' && getExecutionDateKey(execution, BUSINESS_TIMEZONE) === todayYmd
      )
      const execution = running ?? await execMut.createExecution.mutateAsync({
        questId: schedule.questId,
        scheduleId: schedule.id,
        startImmediately: true
      })
      const uploaded = await mediaApi.uploadProof(execution.id, file)
      const result = await execMut.completeExecution.mutateAsync({
        executionId: execution.id,
        acknowledgeSimilarProof: options?.acknowledgeSimilarProof
      })
      await historyQuery.refetch()
      const xp = result?.rewardsEarned?.xp ?? 0
      const coin = result?.rewardsEarned?.coin ?? 0
      const displayDate = `${todayYmd.slice(8)}/${todayYmd.slice(5, 7)}/${todayYmd.slice(0, 4)}`
      setRewardFeedback(`Hoàn thành thói quen "${schedule.quest.title}"! Nhận +${xp} XP và +${coin} Xu.`)
      setCompletedHabitShare({
        executionId: execution.id,
        title: schedule.quest.title,
        proofUrl: uploaded.url ?? null,
        dateLabel: displayDate
      })
      setSelectedLiveScheduleId(null)
    } finally {
      await executionsQuery.refetch()
      setBusyId(null)
    }
  }

  const handleToggleScheduleActive = async (schedule: UserQuestSchedule) => {
    if (busyId) return
    setActionError(null)
    setBusyId(schedule.id)
    try {
      if (schedule.isActive) {
        await scheduleMut.deactivateSchedule.mutateAsync(schedule.id)
      } else {
        await scheduleMut.updateSchedule.mutateAsync({
          scheduleId: schedule.id,
          input: { isActive: true }
        })
      }
      await schedulesQuery.refetch()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái lịch.')
    } finally {
      setBusyId(null)
    }
  }

  const startEditHabit = (schedule: UserQuestSchedule) => {
    setEditingScheduleId(schedule.id)
    setEditTitle(schedule.quest.title)
    setEditFrequency(schedule.recurrenceRule?.frequency === 'WEEKLY' ? 'WEEKLY' : 'DAILY')
    setEditTimeOfDay(schedule.recurrenceRule?.timeOfDay ?? '08:00')
    setActionError(null)
  }

  const handleSaveEditHabit = async (schedule: UserQuestSchedule, e: FormEvent) => {
    e.preventDefault()
    const titleErr = validateCreationTitle(editTitle)
    if (titleErr) {
      setActionError(titleErr)
      return
    }
    setBusyId(schedule.id)
    setActionError(null)
    try {
      await questMut.updateQuest.mutateAsync({
        questId: schedule.questId,
        input: { title: editTitle.trim() }
      })
      await scheduleMut.updateSchedule.mutateAsync({
        scheduleId: schedule.id,
        input: {
          recurrenceRule: {
            frequency: editFrequency,
            interval: 1,
            ...(editFrequency === 'WEEKLY'
              ? { daysOfWeek: schedule.recurrenceRule?.daysOfWeek ?? [1, 2, 3, 4, 5] }
              : {}),
            timeOfDay: editTimeOfDay || '08:00'
          }
        }
      })
      await schedulesQuery.refetch()
      setEditingScheduleId(null)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể lưu chỉnh sửa thói quen.')
    } finally {
      setBusyId(null)
    }
  }

  const handleArchiveHabit = async (schedule: UserQuestSchedule) => {
    if (busyId) return
    setBusyId(schedule.id)
    setActionError(null)
    try {
      await questMut.archiveQuest.mutateAsync(schedule.questId)
      await schedulesQuery.refetch()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể lưu trữ thói quen.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDeleteHabit = async (schedule: UserQuestSchedule) => {
    if (busyId) return
    setBusyId(schedule.id)
    setActionError(null)
    try {
      await questMut.deleteQuest.mutateAsync(schedule.questId)
      await schedulesQuery.refetch()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể xóa thói quen.')
    } finally {
      setBusyId(null)
    }
  }

  const [searchParams, setSearchParams] = useSearchParams()
  const urlFilter = searchParams.get('filter')
  const urlChallengeId = searchParams.get('challengeId')
  const [habitFilter, setHabitFilter] = useState<HabitDomainFilter>(() =>
    urlFilter === 'personal' || urlFilter === 'collab' || urlFilter === 'challenges' ? urlFilter : 'all'
  )
  const [hub, setHub] = useState<WorkHubCollaborationDto | null>(null)

  const loadHabitHub = useCallback(async () => {
    if (!isAuthenticated) {
      setHub(null)
      return
    }
    try {
      const data = await collaborationApi.getHub()
      if (data && Array.isArray(data.collaborations) && Array.isArray(data.challenges)) {
        setHub(data)
      }
    } catch {
      // Ignore if endpoint is unavailable
    }
  }, [isAuthenticated])

  useEffect(() => {
    void loadHabitHub()
  }, [loadHabitHub])

  const habitCollaborations = useMemo(
    () => (hub?.collaborations ?? []).filter((c) => c.activityKind === 'HABIT'),
    [hub]
  )
  const habitChallenges = useMemo(() => hub?.challenges ?? [], [hub])

  if (isAuthenticated) {
    const activeSchedules = liveSchedules.filter((s) => s.isActive)
    const todayDay = currentWeekDays.find((d) => d.isToday) ?? currentWeekDays[0]
    const showPersonalHabits = habitFilter === 'all' || habitFilter === 'personal'

    return (
      <div className={styles.stack} data-testid="work-habits-page" data-mode="live">
        <WorkHubSwitcher />

        <div
          role="tablist"
          aria-label="Phân loại Thói quen và Thách đấu"
          data-testid="habit-domain-filters"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}
        >
          {(
            [
              { key: 'all', label: `Tất cả (${liveSchedules.length + habitCollaborations.length + habitChallenges.length})` },
              { key: 'personal', label: `Cá nhân (${liveSchedules.length})` },
              { key: 'collab', label: `Đồng hành (${habitCollaborations.length})` },
              { key: 'challenges', label: `Thách đấu (${habitChallenges.length})` }
            ] as const
          ).map((tab) => {
            const active = habitFilter === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`habit-filter-${tab.key}`}
                onClick={() => {
                  setHabitFilter(tab.key)
                  if (tab.key === 'all') {
                    setSearchParams({}, { replace: true })
                  } else {
                    setSearchParams({ filter: tab.key }, { replace: true })
                  }
                }}
                style={{
                  padding: '6px 13px',
                  borderRadius: 999,
                  border: active ? '1px solid #16324a' : '1px solid #e4d8c5',
                  background: active ? '#16324a' : '#fffdf9',
                  color: active ? '#ffffff' : '#16324a',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <HabitCollaborationAndChallengesSection
          filter={habitFilter}
          habitCollaborations={habitCollaborations}
          challenges={habitChallenges}
          initialChallengeId={urlChallengeId}
          initialChallengeDate={searchParams.get('date')}
          onMutated={async () => {
            await Promise.all([loadHabitHub(), schedulesQuery.refetch(), executionsQuery.refetch()])
          }}
        />

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10
          }}
        >
          <span className={styles.itemMeta} data-testid="habit-live-summary">
            Đang hoạt động: <strong>{activeSchedules.length}</strong> / {liveSchedules.length} thói quen
            {primaryStreak ? ` · Chuỗi hiện tại: ${primaryStreak.currentCount} ngày` : ''}
          </span>
          <Button
            variant="accent"
            size="sm"
            onClick={() => {
              setCreateOpen((v) => !v)
              setActionError(null)
            }}
            data-testid="habit-create-toggle-btn"
          >
            {createOpen ? <X size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
            {createOpen ? 'Đóng biểu mẫu' : 'Tạo thói quen'}
          </Button>
        </div>

        {actionError && (
          <div className={styles.errorBox} role="alert" data-testid="habit-error-alert">
            {actionError}
          </div>
        )}

        {rewardFeedback && !actionError && (
          <div
            className={styles.completionBoundary}
            role="status"
            data-testid="habit-reward-feedback"
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>{rewardFeedback}</span>
            {completedHabitShare && completedHabitShare.proofUrl && (
              <div className={styles.btnGroup} style={{ marginLeft: 'auto' }} data-testid="habit-complete-share-prompt">
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => setHabitShareModalOpen(true)}
                  data-testid="habit-complete-share-proof-btn"
                >
                  <Share2 size={13} aria-hidden="true" /> Chia sẻ thành quả
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCompletedHabitShare(null)}
                  data-testid="habit-complete-share-dismiss-btn"
                >
                  Để sau
                </Button>
              </div>
            )}
          </div>
        )}

        {createOpen && (
          <Card>
            <form
              onSubmit={(e) => void handleCreateHabit(e)}
              style={{ display: 'grid', gap: 10 }}
              data-testid="habit-create-form"
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <input
                  type="text"
                  className={styles.input}
                  style={{ flex: '1 1 220px' }}
                  placeholder="Tên thói quen (ví dụ: Đọc sách 20 phút mỗi tối)"
                  aria-label="Tên thói quen"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  maxLength={100}
                  data-testid="habit-title-input"
                />
                <select
                  className={styles.input}
                  aria-label="Tần suất lặp lại"
                  value={newFrequency}
                  onChange={(e) => setNewFrequency(e.target.value as 'DAILY' | 'WEEKLY')}
                  data-testid="habit-frequency-select"
                >
                  <option value="DAILY">Hằng ngày (DAILY)</option>
                  <option value="WEEKLY">Theo thứ trong tuần (WEEKLY)</option>
                </select>
                <input
                  type="time"
                  className={styles.input}
                  aria-label="Giờ thực hiện"
                  value={newTimeOfDay}
                  onChange={(e) => setNewTimeOfDay(e.target.value)}
                  data-testid="habit-time-input"
                />
                <input
                  type="date"
                  className={styles.input}
                  aria-label="Ngày kết thúc (tùy chọn)"
                  value={newEndDate}
                  onChange={(e) => setNewEndDate(e.target.value)}
                  data-testid="habit-end-date-input"
                />
              </div>

              {newFrequency === 'WEEKLY' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Chọn thứ trong tuần">
                  {WEEK_DAYS.map((label, idx) => {
                    const jsDow = MON0_TO_JS_DOW[idx]
                    const selected = newWeekdays.includes(jsDow)
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleWeekday(jsDow)}
                        aria-pressed={selected}
                        data-testid={`habit-weekday-${jsDow}`}
                        className={styles.input}
                        style={{
                          padding: '4px 10px',
                          cursor: 'pointer',
                          fontWeight: 700,
                          background: selected ? '#F26B3A' : undefined,
                          color: selected ? '#FFFFFF' : undefined
                        }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className={styles.itemMeta}>
                  Mức thưởng chuẩn: +10 XP · +5 Xu cho mỗi ngày hoàn thành hợp lệ.
                </span>
                <Button
                  type="submit"
                  variant="accent"
                  size="sm"
                  disabled={busyId === 'create'}
                  data-testid="habit-create-submit-btn"
                >
                  Lưu thói quen
                </Button>
              </div>
            </form>
          </Card>
        )}

        {showPersonalHabits && (schedulesQuery.isLoading ? (
          <div className={styles.taskList}>
            <LoadingSkeleton height={72} />
            <LoadingSkeleton height={72} />
          </div>
        ) : schedulesQuery.error ? (
          <ErrorBanner error={schedulesQuery.error} onRetry={() => void schedulesQuery.refetch()} />
        ) : liveSchedules.length === 0 ? (
          <Card>
            <EmptyState
              title="Chưa có thói quen lặp lại nào"
              description="Nhấn “Tạo thói quen” ở trên để thiết lập lịch lặp hằng ngày hoặc theo thứ trên máy chủ."
            />
          </Card>
        ) : (
          <div className={styles.taskList} data-testid="habit-list">
            {liveSchedules.map((schedule) => {
              const quest = schedule.quest
              const completedSet = completedDaysBySchedule.get(schedule.id) ?? new Set<string>()
              const completedToday = completedSet.has(todayYmd)
              const plannedToday = isSchedulePlannedOnDay(schedule, todayDay)
              const todayIdx = currentWeekDays.findIndex((d) => d.isToday)
              const isEditing = editingScheduleId === schedule.id
              const completedCountThisWeek = currentWeekDays.filter((d) => completedSet.has(d.ymd)).length

              return (
                <article
                  key={schedule.id}
                  className={styles.habitRowCard}
                  data-testid="habit-card"
                  data-habit-id={schedule.id}
                  data-active={schedule.isActive ? 'true' : 'false'}
                  style={!schedule.isActive ? { opacity: 0.65 } : undefined}
                >
                  <button
                    type="button"
                    className={styles.habitCheckCircle}
                    disabled={
                      !schedule.isActive || !plannedToday || completedToday || busyId !== null
                    }
                    onClick={() => setSelectedLiveScheduleId(schedule.id)}
                    data-testid={`habit-checkin-${schedule.id}`}
                    aria-label={
                      completedToday
                        ? `${quest.title} đã hoàn thành hôm nay`
                        : !schedule.isActive
                          ? `${quest.title} đang tạm dừng`
                          : `Hoàn thành ${quest.title} hôm nay`
                    }
                    style={
                      completedToday
                        ? { background: '#168C78', borderColor: '#168C78', color: '#FFFFFF' }
                        : undefined
                    }
                  >
                    <Check size={15} aria-hidden="true" />
                  </button>

                  <div className={styles.habitRowInfo}>
                    {isEditing ? (
                      <form
                        onSubmit={(e) => void handleSaveEditHabit(schedule, e)}
                        style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}
                      >
                        <input
                          type="text"
                          className={styles.input}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          aria-label="Sửa tên thói quen"
                          data-testid="habit-edit-title-input"
                        />
                        <select
                          className={styles.input}
                          value={editFrequency}
                          onChange={(e) => setEditFrequency(e.target.value as 'DAILY' | 'WEEKLY')}
                        >
                          <option value="DAILY">DAILY</option>
                          <option value="WEEKLY">WEEKLY</option>
                        </select>
                        <input
                          type="time"
                          className={styles.input}
                          value={editTimeOfDay}
                          onChange={(e) => setEditTimeOfDay(e.target.value)}
                        />
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={busyId !== null}
                          data-testid="habit-edit-save-btn"
                        >
                          Lưu
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingScheduleId(null)}
                        >
                          Hủy
                        </Button>
                      </form>
                    ) : (
                      <>
                        <button type="button" className={styles.habitTitleBtn} onClick={() => setSelectedLiveScheduleId(schedule.id)}>{quest.title}</button>
                        <div className={styles.habitSubline}>
                          <span
                            className={`${styles.habitCatPill} ${
                              schedule.isActive ? styles.habitCatFocus : styles.habitCatMind
                            }`}
                          >
                            {schedule.isActive ? 'Đang bật' : 'Tạm dừng'}
                          </span>
                          <span className={styles.habitCadenceText}>
                            {formatCadenceLabel(schedule)} · +{quest.xpReward} XP · +{quest.coinReward} Xu
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* 7-Day Real Execution Weekly Dots (T2..CN) */}
                  <div className={styles.habitDotsGroup} aria-label="Tiến độ trong tuần">
                    {currentWeekDays.map((day, idx) => {
                      const planned = isSchedulePlannedOnDay(schedule, day)
                      const done = completedSet.has(day.ymd)
                      const isToday = day.isToday
                      const isFuture = todayIdx >= 0 && idx > todayIdx
                      const dotClass = done
                        ? styles.habitDotDone
                        : isToday
                          ? styles.habitDotToday
                          : isFuture
                            ? styles.habitDotFuture
                            : planned
                              ? styles.habitDotOff
                              : styles.habitDotOff

                      return (
                        <span
                          key={day.dayLabel}
                          className={styles.habitDotCol}
                          title={`${day.dayLabel} (${day.dateLabel})${done ? ' — Đã hoàn thành' : ''}`}
                        >
                          <span className={`${styles.habitDot} ${dotClass}`} />
                          <span
                            className={`${styles.habitDotLabel} ${
                              isToday ? styles.habitDotLabelToday : ''
                            }`}
                          >
                            {day.dayLabel}
                          </span>
                        </span>
                      )
                    })}
                  </div>

                  <div className={styles.habitStreakCol} data-testid="habit-paw-streak">
                    <span className={styles.habitStreakTop}>
                      <PawPrint size={14} className={styles.habitPawIcon} aria-hidden="true" />
                      <strong className={styles.habitStreakNum}>{completedCountThisWeek}</strong>
                    </span>
                    <span className={styles.habitStreakSub}>lần tuần này</span>
                  </div>

                  <div className={styles.taskActions}>
                    <FoxPawPinButton
                      pinned={quest.isPinned}
                      taskTitle={quest.title}
                      disabled={questMut.pinQuest.isPending || questMut.unpinQuest.isPending}
                      onToggle={() =>
                        void (quest.isPinned
                          ? questMut.unpinQuest.mutateAsync(quest.id)
                          : questMut.pinQuest.mutateAsync(quest.id))
                      }
                    />
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      onClick={() => startEditHabit(schedule)}
                      aria-label={`Sửa ${quest.title}`}
                      title="Sửa thói quen"
                      data-testid={`habit-edit-${schedule.id}`}
                    >
                      <Edit3 size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      disabled={busyId !== null}
                      onClick={() => void handleToggleScheduleActive(schedule)}
                      aria-label={schedule.isActive ? `Tạm dừng ${quest.title}` : `Kích hoạt ${quest.title}`}
                      title={schedule.isActive ? 'Tạm dừng lịch lặp' : 'Kích hoạt lại lịch lặp'}
                      data-testid={`habit-toggle-${schedule.id}`}
                    >
                      {schedule.isActive ? (
                        <PauseCircle size={15} aria-hidden="true" />
                      ) : (
                        <PlayCircle size={15} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      disabled={busyId !== null}
                      onClick={() => void handleArchiveHabit(schedule)}
                      aria-label={`Lưu trữ ${quest.title}`}
                      title="Lưu trữ"
                    >
                      <Archive size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      disabled={busyId !== null}
                      onClick={() => void handleDeleteHabit(schedule)}
                      aria-label={`Xóa ${quest.title}`}
                      title="Xóa thói quen"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      onClick={() => setSelectedLiveScheduleId(schedule.id)}
                      aria-label={`Mở chi tiết ${quest.title}`}
                      data-testid={`habit-open-${schedule.id}`}
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        ))}

        {/* Live Weekly Rhythm Dock */}
        <section
          className={`${styles.habitStickyRhythm} ${styles.stickyGlassToolbar} ${
            isScrolled ? styles.stickyGlassScrolled : ''
          }`.trim()}
          aria-label="Nhịp thói quen trong tuần"
          data-testid="habit-weekly-rhythm"
        >
          <div className={styles.weekHeader}>
            <h2 className={styles.sectionHeading}>Nhịp thói quen trong tuần</h2>
            <span className={styles.pendingPill}>DỮ LIỆU THẬT</span>
          </div>

          <div className={styles.weekGrid} role="list" aria-label="Các ngày trong tuần">
            {currentWeekDays.map((day) => {
              const plannedCount = activeSchedules.filter((s) =>
                isSchedulePlannedOnDay(s, day)
              ).length
              const doneCount = activeSchedules.filter(
                (s) =>
                  isSchedulePlannedOnDay(s, day) &&
                  (completedDaysBySchedule.get(s.id)?.has(day.ymd) ?? false)
              ).length
              const pct = plannedCount > 0 ? Math.round((doneCount / plannedCount) * 100) : 0
              return (
                <div
                  key={day.dayLabel}
                  className={`${styles.weekDayCell} ${day.isToday ? styles.weekDayCellToday : ''}`}
                  role="listitem"
                >
                  <span className={styles.weekDayLabel}>{day.dayLabel}</span>
                  <span className={styles.weekDayCount}>
                    {doneCount}/{plannedCount}
                  </span>
                  <span className={styles.weekDayBar}>
                    <span className={styles.weekDayBarFill} style={{ width: `${pct}%` }} />
                  </span>
                </div>
              )
            })}
          </div>
        </section>
        {completedHabitShare && (
          <ShareProofToSocialModal
            open={habitShareModalOpen}
            executionId={completedHabitShare.executionId}
            title={completedHabitShare.title}
            proofUrl={completedHabitShare.proofUrl}
            subtitle={`Minh chứng thói quen · Ngày ${completedHabitShare.dateLabel}`}
            defaultCaption={`Hoàn thành thói quen "${completedHabitShare.title}" ngày ${completedHabitShare.dateLabel}!`}
            onClose={() => setHabitShareModalOpen(false)}
          />
        )}

        {selectedLiveSchedule && (
          <HabitDetailModal
            key={selectedLiveSchedule.id}
            habit={{
              id: selectedLiveSchedule.id,
              title: selectedLiveSchedule.quest.title,
              cadence: formatCadenceLabel(selectedLiveSchedule),
              shortCadence: formatCadenceLabel(selectedLiveSchedule),
              reminderText: `${formatCadenceLabel(selectedLiveSchedule)}${selectedLiveSchedule.endAt ? ` · Đến ${formatBusinessDate(new Date(selectedLiveSchedule.endAt))}` : ''}`,
              linkedQuest: '',
              category: 'focus',
              plannedDays: [],
              previewCurrentStreak: 0, previewBestStreak: 0,
              previewWeekDone: 0, previewWeekTarget: 0, previewXp: 0, previewFourWeeks: [],
            }}
            live={{
              questId: selectedLiveSchedule.quest.id,
              history: historyQuery.data,
              historyError: historyQuery.isError,
              goalId: selectedLiveSchedule.quest.goalId,
              canCheckIn: selectedLiveSchedule.isActive &&
                Boolean(historyQuery.data?.days.some((day) => day.date === historyQuery.data?.today && day.status === 'INCOMPLETE')),
              onPhoto: (file, options) => handleCompleteToday(selectedLiveSchedule, file, options),
            }}
            onClose={() => { if (!busyId) setSelectedLiveScheduleId(null) }}
          />
        )}
      </div>
    )
  }

  /* Unauthenticated Preview Mode (preserved for mocked unit/E2E tests) */
  return (
    <div className={styles.stack} data-testid="work-habits-page">
      <WorkHubSwitcher />

      {/* Honest Prototype Notice */}
      <div className={styles.pendingNotice} role="status" data-testid="habit-pending-banner">
        <Info size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />
        <strong>XEM TRƯỚC (CHƯA ĐĂNG NHẬP):</strong> Đăng nhập tài khoản để tạo, quản lý và
        check-in thói quen thật được đồng bộ qua máy chủ LifeQuest.
      </div>

      {/* Habit Cards */}
      <div className={styles.taskList} data-testid="habit-list">
        {PROTOTYPE_HABITS.map((habit) => {
          const catMeta = CATEGORY_META[habit.category]
          const todayIdx = currentWeekDays.findIndex((d) => d.isToday)
          return (
            <article
              key={habit.id}
              className={`${styles.habitRowCard} ${styles.habitCardClickable}`}
              data-testid="habit-card"
              onClick={() => setSelectedHabit(habit)}
            >
              <button
                type="button"
                className={styles.habitCheckCircle}
                disabled
                onClick={(e) => e.stopPropagation()}
                title="Đăng nhập để check-in thói quen thật"
                aria-label={`Check-in ${habit.title} (chưa đăng nhập)`}
              >
                <Check size={15} aria-hidden="true" />
              </button>

              <div className={styles.habitRowInfo}>
                <span className={styles.taskTitle}>{habit.title}</span>
                <div className={styles.habitSubline}>
                  <span className={`${styles.habitCatPill} ${catMeta.className}`}>
                    {catMeta.label}
                  </span>
                  <span className={styles.habitCadenceText}>{habit.shortCadence}</span>
                </div>
              </div>

              <div className={styles.habitDotsGroup} aria-label="Tiến độ trong tuần">
                {currentWeekDays.map((day, idx) => {
                  const planned = habit.plannedDays[idx]
                  const isToday = day.isToday
                  const isFuture = todayIdx >= 0 && idx > todayIdx
                  const dotClass = isToday
                    ? styles.habitDotToday
                    : isFuture
                      ? styles.habitDotFuture
                      : planned
                        ? styles.habitDotDone
                        : styles.habitDotOff

                  return (
                    <span
                      key={day.dayLabel}
                      className={styles.habitDotCol}
                      title={`${day.dayLabel} (${day.dateLabel})`}
                    >
                      <span className={`${styles.habitDot} ${dotClass}`} />
                      <span
                        className={`${styles.habitDotLabel} ${
                          isToday ? styles.habitDotLabelToday : ''
                        }`}
                      >
                        {day.dayLabel}
                      </span>
                    </span>
                  )
                })}
              </div>

              <div
                className={styles.habitStreakCol}
                title="Chuỗi ngày liên tiếp (mẫu xem trước)"
                data-testid="habit-paw-streak"
              >
                <span className={styles.habitStreakTop}>
                  <PawPrint size={14} className={styles.habitPawIcon} aria-hidden="true" />
                  <strong className={styles.habitStreakNum}>{habit.previewCurrentStreak}</strong>
                </span>
                <span className={styles.habitStreakSub}>ngày liên tiếp</span>
              </div>

              {/* Synced Fox-Paw Pin Stamp + Habit Duel/Streak + Chevron */}
              <div className={styles.taskActions} onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={styles.iconActionBtn}
                  onClick={() => setDuelSheetHabit(habit)}
                  aria-label={`Thách đấu Habit 1v1 ${habit.title}`}
                  title="Thách đấu Habit 1v1"
                  data-testid={`habit-duel-btn-${habit.id}`}
                >
                  <Swords size={15} aria-hidden="true" />
                </button>
                <FoxPawPinButton
                  pinned={Boolean(pinnedHabitIds[habit.id])}
                  taskTitle={habit.title}
                  onToggle={() => toggleHabitPin(habit.id)}
                />
                <button
                  type="button"
                  className={styles.iconActionBtn}
                  onClick={() => setSelectedHabit(habit)}
                  aria-label={`Xem chi tiết ${habit.title}`}
                  data-testid={`habit-open-${habit.id}`}
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </article>
          )
        })}
      </div>

      <section
        className={`${styles.habitStickyRhythm} ${styles.stickyGlassToolbar} ${
          isScrolled ? styles.stickyGlassScrolled : ''
        }`.trim()}
        aria-label="Nhịp thói quen trong tuần"
        data-testid="habit-weekly-rhythm"
      >
        <div className={styles.weekHeader}>
          <h2 className={styles.sectionHeading}>Nhịp thói quen trong tuần</h2>
          <span className={styles.pendingPill}>LỊCH DỰ KIẾN</span>
        </div>

        <div className={styles.weekGrid} role="list" aria-label="Các ngày trong tuần">
          {currentWeekDays.map((day, i) => (
            <div
              key={day.dayLabel}
              className={`${styles.weekDayCell} ${day.isToday ? styles.weekDayCellToday : ''}`}
              role="listitem"
            >
              <span className={styles.weekDayLabel}>{day.dayLabel}</span>
              <span className={styles.weekDayCount}>{day.dateLabel}</span>
              <span className={styles.weekDayBar}>
                <span
                  className={styles.weekDayBarFill}
                  style={{
                    width: `${Math.round(
                      (PROTOTYPE_HABITS.filter((h) => h.plannedDays[i]).length /
                        PROTOTYPE_HABITS.length) *
                        100
                    )}%`
                  }}
                />
              </span>
            </div>
          ))}
        </div>
      </section>

      <HabitDetailModal
        habit={selectedHabit}
        pinned={selectedHabit ? Boolean(pinnedHabitIds[selectedHabit.id]) : false}
        onTogglePin={() => {
          if (selectedHabit) toggleHabitPin(selectedHabit.id)
        }}
        onClose={() => setSelectedHabit(null)}
      />

      {/* FE-18H v2 Habit Duel & Social Streak Sheet */}
      <HabitDuelStreakSheet
        open={Boolean(duelSheetHabit)}
        habitId={duelSheetHabit?.id ?? 'hab-proto-1'}
        habitTitle={duelSheetHabit?.title ?? ''}
        onClose={() => setDuelSheetHabit(null)}
      />
    </div>
  )
}
