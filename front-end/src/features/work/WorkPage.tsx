import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  AlarmClock,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { QUEST_TYPE_META } from '@/components/ui/questIconMeta'
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { AlarmMinigameModal } from '@/features/ai/AlarmMinigameModal'
import { ProofCompletionModal } from '@/features/ai/ProofCompletionModal'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import {
  useExecutionMutations,
  useQuestMutations,
  useTaskExecutionsQuery,
  useWorkGoalsQuery,
  useWorkQuestsQuery
} from '@/hooks/useWorkData'
import { aiPipelineApi } from '@/services/api/aiPipelineApi'
import { gamificationApi } from '@/services/api/gamificationApi'
import { schedulesApi } from '@/services/api/schedulesApi'
import { todayApi } from '@/services/api/todayApi'
import { aiNotificationBus } from '@/services/notifications/aiNotificationBus'
import { completePreviewQuest } from '@/services/repositories/previewWorkState'
import { dailyWakeupState } from '@/services/repositories/dailyWakeupState'
import type { ProofJournalEntry } from '@/services/api/proofsApi'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import { maybePromptMorningWakeup } from '@/services/notifications/morningWakeupPrompt'
import type { Goal, Quest } from '@/types/domain'
import { FoxPawPinButton } from './FoxPawPinButton'
import { WorkHubSwitcher } from './WorkHubSwitcher'
import {
  classifyTaskTimeState,
  filterQuestsByBucket,
  formatDueLabel,
  formatStartLabel,
  getPriorityMeta,
  mergeCompletedFromExecutions,
  sortQuests,
  toHoChiMinhDateKey,
  type TaskFilterBucket,
  type TaskSortKey
} from './taskUtils'
import styles from './WorkPage.module.css'

const FILTER_OPTIONS: { key: TaskFilterBucket; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'today', label: 'Hôm nay' },
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'overdue', label: 'Quá hạn' },
  { key: 'completed', label: 'Hoàn thành' },
  { key: 'archived', label: 'Lưu trữ' }
]

interface TaskCardRowProps {
  quest: Quest
  linkedGoal: Goal | null
  nowMs: number
  onOpenDetail: (questId: string) => void
  onTogglePin: (quest: Quest) => void
  pinDisabled?: boolean
  isAuthenticated?: boolean
  onCompleteTask?: (quest: Quest) => void
  onStartTask?: (quest: Quest) => void
  onAbandonTask?: (quest: Quest) => void
  onOpenProofModal?: (quest: Quest, executionId: string) => void
  inProgressExecutionId?: string | null
  isAbandoned?: boolean
  verifiedProof?: ProofJournalEntry | null
  onViewVerifiedProof?: (entry: ProofJournalEntry) => void
  completeDisabled?: boolean
  scheduledTimeLabel?: string | null
  onQuickSchedule?: (quest: Quest, timeOfDay: string) => Promise<void>
  schedulingDisabled?: boolean
}

function TaskCardRow({
  quest,
  linkedGoal,
  nowMs,
  onOpenDetail,
  onTogglePin,
  pinDisabled = false,
  isAuthenticated = false,
  onCompleteTask,
  onStartTask,
  onAbandonTask,
  onOpenProofModal,
  inProgressExecutionId = null,
  isAbandoned = false,
  verifiedProof = null,
  onViewVerifiedProof,
  completeDisabled = false,
  scheduledTimeLabel = null,
  onQuickSchedule,
  schedulingDisabled = false
}: TaskCardRowProps) {
  const [pickingTime, setPickingTime] = useState(false)
  const [selectedTime, setSelectedTime] = useState('09:00')
  const typeMeta = QUEST_TYPE_META[quest.type]
  const TypeIcon = typeMeta.Icon
  const timeState = classifyTaskTimeState(quest, nowMs)
  const startLabel = formatStartLabel(quest.startAt, nowMs)
  const dueLabel = formatDueLabel(quest.dueAt, nowMs)
  const priorityMeta = getPriorityMeta(quest.priority)

  const isUrgent = timeState === 'overdue' || timeState === 'due_soon'
  const isStartingSoon = timeState === 'starting_soon'
  const isCompleted = Boolean(quest.completedAt) || quest.status === 'COMPLETED'
  const isExpired = Boolean(quest.dueAt && new Date(quest.dueAt).getTime() < nowMs && !isCompleted)
  const canQuickComplete = isAuthenticated
    ? Boolean(
        quest.status === 'ACTIVE' &&
          !isCompleted &&
          !isExpired &&
          !isAbandoned &&
          inProgressExecutionId &&
          verifiedProof &&
          onCompleteTask
      )
    : Boolean(quest.status === 'ACTIVE' && !isCompleted && onCompleteTask)

  return (
    <article
      data-testid="task-card"
      data-quest-id={quest.id}
      data-pinned={quest.isPinned ? 'true' : 'false'}
      data-time-state={timeState}
      className={`${styles.taskCard} ${
        timeState === 'overdue' && quest.status === 'ACTIVE'
          ? styles.taskCardOverdue
          : quest.isPinned
            ? styles.taskCardPinned
            : ''
      }`}
    >
      <div className={styles.taskLeftControls}>
        <button
          type="button"
          disabled={!canQuickComplete || completeDisabled}
          className={styles.checkPendingBtn}
          style={
            isCompleted
              ? { color: '#168c78', borderColor: '#168c78', opacity: 1 }
              : canQuickComplete
                ? { cursor: 'pointer', opacity: 1 }
                : undefined
          }
          onClick={canQuickComplete ? () => onCompleteTask?.(quest) : undefined}
          data-testid={canQuickComplete ? 'task-complete-btn' : undefined}
          title={
            isCompleted
              ? 'Nhiệm vụ đã hoàn thành'
              : isExpired
                ? 'Nhiệm vụ đã hết hạn'
                : isAbandoned
                  ? 'Nhiệm vụ đã bị hủy'
                  : canQuickComplete
                    ? isAuthenticated
                      ? 'Đánh dấu hoàn thành nhiệm vụ'
                      : 'Hoàn thành thử (Mock) để kích hoạt AI nhắc tiến độ 50%/80%'
                    : isAuthenticated && !inProgressExecutionId
                      ? 'Hãy bấm Bắt đầu trước'
                      : 'Cần nộp ảnh xác thực để hoàn thành'
          }
          aria-label={
            isCompleted
              ? `${quest.title} đã hoàn thành`
              : `Hoàn thành ${quest.title}`
          }
        >
          {isCompleted ? (
            <CheckCircle2 size={14} aria-hidden="true" />
          ) : (
            <Circle size={12} aria-hidden="true" />
          )}
        </button>

        <span
          className={styles.typeIconWrap}
          style={{ background: typeMeta.softBg, color: typeMeta.color }}
          title={typeMeta.label}
        >
          <TypeIcon size={15} strokeWidth={2.2} aria-hidden="true" />
        </span>
    </div>

      {/* Low-noise 3-tier hierarchy: PRIMARY title -> SECONDARY start/due -> TERTIARY quiet metadata */}
      <button
        type="button"
        className={styles.taskMainBtn}
        onClick={() => onOpenDetail(quest.id)}
        aria-label={`Mở chi tiết nhiệm vụ ${quest.title}`}
      >
        <div className={styles.taskTitleRow}>
          <span className={styles.taskTitle}>{quest.title}</span>
    </div>

        <div className={styles.taskTimeRow}>
          {scheduledTimeLabel ? (
            <span className={`${styles.timeCue} ${styles.timeCueAccent}`}>
              <Clock size={11} aria-hidden="true" />
              Hôm nay · {scheduledTimeLabel}
            </span>
          ) : startLabel ? (
            <span className={`${styles.timeCue} ${isStartingSoon ? styles.timeCueAccent : ''}`}>
              <Clock size={11} aria-hidden="true" />
              {startLabel}
            </span>
          ) : null}
          {(scheduledTimeLabel || startLabel) && (
            <span className={styles.timeDotSep} aria-hidden="true">
              ·
            </span>
          )}
          <span
            className={`${styles.timeCue} ${
              timeState === 'overdue'
                ? styles.timeCueDanger
                : isUrgent
                  ? styles.timeCueAccent
                  : ''
            }`}
          >
            <CalendarClock size={11} aria-hidden="true" />
            {dueLabel}
          </span>
    </div>

        <div className={styles.taskQuietMeta}>
          <span
            style={{
              background: quest.goalId
                ? '#eef2ff'
                : quest.targetUnit === 'habit'
                  ? '#fdf2f8'
                  : '#f0fdfa',
              color: quest.goalId
                ? '#4338ca'
                : quest.targetUnit === 'habit'
                  ? '#be185d'
                  : '#0f766e',
              padding: '1px 7px',
              borderRadius: 999,
              fontWeight: 700,
              fontSize: 10.5
            }}
          >
            {quest.goalId ? 'Hành trình' : quest.targetUnit === 'habit' ? 'Habit' : 'Daily'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{typeMeta.label}</span>
          <span aria-hidden="true">·</span>
          <span>
            +{quest.xpReward > 0 ? quest.xpReward : 25} XP • +{quest.coinReward > 0 ? quest.coinReward : 20} Coin
          </span>
          {quest.priority === 1 && (
            <>
              <span aria-hidden="true">·</span>
              <span className={styles.quietHighPriority}>{priorityMeta.label}</span>
            </>
          )}
          {linkedGoal && (
            <>
              <span aria-hidden="true">·</span>
              <span className={styles.quietGoalName} title={linkedGoal.title}>
                {linkedGoal.title}
              </span>
            </>
          )}
    </div>
      </button>

      <div className={styles.taskActions}>
        {isCompleted ? (
          <>
            <span
              title="Đã xong hôm nay — Mở lại sau 00:00"
              style={{
                border: '1px solid #6ee7b7',
                background: '#ecfdf5',
                color: '#065f46',
                borderRadius: 10,
                padding: '5px 9px',
                fontSize: 11,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              <CheckCircle2 size={12} aria-hidden="true" />
              <span>✅ Đã hoàn thành hôm nay</span>
            </span>
            {verifiedProof && (
              <button
                type="button"
                onClick={() => onViewVerifiedProof?.(verifiedProof)}
                aria-label={`Xem ảnh đã xác thực của ${quest.title}`}
                title="Xem ảnh xác thực"
                style={{
                  border: '1px solid #bbf7d0',
                  background: '#f0fdf4',
                  color: '#15803d',
                  borderRadius: 10,
                  padding: '5px 8px',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                📷
              </button>
            )}
          </>
        ) : isExpired ? (
          <span
            style={{
              border: '1px solid #fecaca',
              background: '#fef2f2',
              color: '#b91c1c',
              borderRadius: 10,
              padding: '5px 8px',
              fontSize: 11,
              fontWeight: 700
            }}
          >
            ⏰ Hết hạn / Đã hủy
          </span>
        ) : isAbandoned && !isCompleted ? (
          <span
            style={{
              border: '1px solid #fecaca',
              background: '#fef2f2',
              color: '#b91c1c',
              borderRadius: 10,
              padding: '5px 8px',
              fontSize: 11,
              fontWeight: 700
            }}
          >
            ❌ Đã hủy
          </span>
        ) : verifiedProof ? (
          <button
            type="button"
            onClick={() => onViewVerifiedProof?.(verifiedProof)}
            aria-label={`Xem ảnh đã xác thực của ${quest.title}`}
            title="Nhấn để xem ảnh xác thực"
            style={{
              border: '1px solid #6ee7b7',
              background: '#ecfdf5',
              color: '#065f46',
              borderRadius: 10,
              padding: '5px 9px',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            <CheckCircle2 size={12} aria-hidden="true" />
            <span>✅ Đã gửi ảnh xác thực</span>
          </button>
        ) : isAuthenticated && quest.status === 'ACTIVE' && !isCompleted ? (
          inProgressExecutionId ? (
            <>
              <button
                type="button"
                onClick={() => onOpenProofModal?.(quest, inProgressExecutionId)}
                style={{
                  border: '1px solid #fdba74',
                  background: '#fff7ed',
                  color: '#c2410c',
                  borderRadius: 10,
                  padding: '5px 9px',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                📷 Nộp ảnh xác thực
              </button>
              <button
                type="button"
                onClick={() => onAbandonTask?.(quest)}
                style={{
                  border: '1px solid #fecaca',
                  background: '#fef2f2',
                  color: '#b91c1c',
                  borderRadius: 10,
                  padding: '5px 8px',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                ✕ Hủy
              </button>
            </>
          ) : onQuickSchedule ? (
            pickingTime ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <input
                  type="time"
                  value={selectedTime}
                  onChange={(e) => setSelectedTime(e.target.value)}
                  aria-label={`Chọn giờ cho ${quest.title}`}
                  style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: 8,
                    padding: '3px 6px',
                    fontSize: 11,
                    background: '#fff'
                  }}
                />
                <button
                  type="button"
                  disabled={schedulingDisabled}
                  onClick={() => {
                    void onQuickSchedule(quest, selectedTime).then(() => setPickingTime(false))
                  }}
                  style={{
                    border: '1px solid #14b8a6',
                    background: '#0d9488',
                    color: '#fff',
                    borderRadius: 8,
                    padding: '4px 8px',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: schedulingDisabled ? 'not-allowed' : 'pointer'
                  }}
                >
                  Đặt giờ
                </button>
                <button
                  type="button"
                  onClick={() => setPickingTime(false)}
                  style={{
                    border: '1px solid #e2e8f0',
                    background: '#fff',
                    color: '#64748b',
                    borderRadius: 8,
                    padding: '4px 6px',
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPickingTime(true)}
                style={{
                  border: '1px solid #fdba74',
                  background: '#fff7ed',
                  color: '#c2410c',
                  borderRadius: 10,
                  padding: '5px 9px',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                ⏰ Chọn &amp; Đặt giờ
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => onStartTask?.(quest)}
              style={{
                border: '1px solid #99f6e4',
                background: '#f0fdfa',
                color: '#0f766e',
                borderRadius: 10,
                padding: '5px 9px',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ▶ Bắt đầu
            </button>
          )
        ) : null}
        {quest.status === 'ACTIVE' && (
          <FoxPawPinButton
            pinned={quest.isPinned}
            taskTitle={quest.title}
            disabled={pinDisabled}
            onToggle={() => onTogglePin(quest)}
          />
        )}

        <button
          type="button"
          className={styles.iconActionBtn}
          onClick={() => onOpenDetail(quest.id)}
          aria-label={`Xem chi tiết ${quest.title}`}
          title="Mở trang chi tiết nhiệm vụ"
        >
          <ChevronRight size={15} aria-hidden="true" />
        </button>
    </div>
    </article>
  )
}

export function WorkPage() {
  const isOverlayOpen = useUiStore((s) => s.focusOverlayOwners.length > 0)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [actionError, setActionError] = useState<string | null>(null)
  const [progressNudgeBanner, setProgressNudgeBanner] = useState<string | null>(null)
  const [viewingProof, setViewingProof] = useState<ProofJournalEntry | null>(null)
  const currentUserId = useAuthStore((s) => s.user?.id ?? 'guest')
  const [alarmModalOpen, setAlarmModalOpen] = useState(false)
  const [dailyWakeupDone, setDailyWakeupDone] = useState(() =>
    dailyWakeupState.isCompleted(currentUserId)
  )

  useEffect(() => {
    setDailyWakeupDone(dailyWakeupState.isCompleted(currentUserId))
    const unsubAlarm = dailyWakeupState.subscribe(() => {
      setDailyWakeupDone(dailyWakeupState.isCompleted(currentUserId))
    })
    return () => {
      unsubAlarm()
    }
  }, [currentUserId])

  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const ensuredDefaultsUserRef = useRef<string | null>(null)
  const [completingQuestId, setCompletingQuestId] = useState<string | null>(null)
  const [schedulingQuestId, setSchedulingQuestId] = useState<string | null>(null)

  useEffect(() => {
    if (!isAuthenticated || currentUserId === 'guest') return
    if (ensuredDefaultsUserRef.current === currentUserId) return
    ensuredDefaultsUserRef.current = currentUserId
    void gamificationApi
      .ensureDailyDefaults()
      .then((res) => {
        if (res.createdCount > 0) {
          void queryClient.invalidateQueries({ queryKey: ['work', 'quests'] })
          void queryClient.invalidateQueries({ queryKey: ['today'] })
        }
      })
      .catch(() => undefined)
  }, [isAuthenticated, currentUserId, queryClient])
  const [proofModalTarget, setProofModalTarget] = useState<{
    quest: Quest
    executionId: string
  } | null>(null)
  const [isScrolled, setIsScrolled] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 24)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Sticky glass filter/search/sort state
  const [bucket, setBucket] = useState<TaskFilterBucket>('all')
  const [filterGoalId, setFilterGoalId] = useState<string>('')
  const [questSearch, setQuestSearch] = useState<string>('')
  const [sortBy, setSortBy] = useState<TaskSortKey>('smart')

  const executionsQuery = useTaskExecutionsQuery()
  const executions = useMemo(
    () => (Array.isArray(executionsQuery.data) ? executionsQuery.data : []),
    [executionsQuery.data]
  )

  const inProgressExecByQuest = useMemo(() => {
    const map = new Map<string, string>()
    for (const ex of executions) {
      if (ex.status === 'IN_PROGRESS' && !map.has(ex.questId)) {
        map.set(ex.questId, ex.id)
      }
    }
    return map
  }, [executions])

  const latestExecStatusByQuest = useMemo(() => {
    const map = new Map<string, string>()
    for (const ex of executions) {
      if (!map.has(ex.questId)) {
        map.set(ex.questId, ex.status)
      }
    }
    return map
  }, [executions])

  const abandonedQuestIds = useMemo(() => {
    const set = new Set<string>()
    for (const [questId, status] of latestExecStatusByQuest.entries()) {
      if (status === 'ABANDONED') set.add(questId)
    }
    return set
  }, [latestExecStatusByQuest])

  const handleStartTask = async (q: Quest) => {
    if (!isAuthenticated) return
    setActionError(null)
    try {
      const existing = executions.filter((ex) => ex.questId === q.id)
      let target = existing.find((ex) => ex.status === 'IN_PROGRESS')
      if (!target) {
        const planned = existing.find((ex) => ex.status === 'PLANNED')
        const created = planned ?? (await execMut.createExecution.mutateAsync({ questId: q.id }))
        target = await execMut.startExecution.mutateAsync(created.id)
      }
      const notice = `Đã bắt đầu theo dõi: "${q.title}" — Hãy nộp ảnh xác thực khi xong!`
      setProgressNudgeBanner(notice)
      aiNotificationBus.push({
        title: `▶ Đã bắt đầu "${q.title}"`,
        body: 'Nhiệm vụ đã được đưa lên mục Ưu tiên. Hãy nộp ảnh xác thực khi hoàn thành!',
        category: 'PROGRESS',
        priority: 'NORMAL'
      })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể bắt đầu nhiệm vụ.')
    }
  }

  const handleAbandonTask = async (q: Quest) => {
    const execId = inProgressExecByQuest.get(q.id)
    if (!execId) return
    setActionError(null)
    try {
      await execMut.abandonExecution.mutateAsync(execId)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['work', 'quests'] }),
        queryClient.invalidateQueries({ queryKey: ['work', 'executions'] }),
        queryClient.invalidateQueries({ queryKey: ['work', 'schedules'] }),
        queryClient.invalidateQueries({ queryKey: ['today'] })
      ])
      setProgressNudgeBanner(`Đã hủy nhiệm vụ "${q.title}" và trả về danh sách Chưa đặt lịch.`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể hủy nhiệm vụ.')
    }
  }

  const verifiedProofByQuest = useMemo(() => {
    const map = new Map<string, ProofJournalEntry>()
    for (const ex of executions) {
      const first = ex.proofs?.find((p) => p.media?.url)
      if (!first?.media?.url || map.has(ex.questId)) continue
      map.set(ex.questId, {
        id: first.id,
        questId: ex.questId,
        questTitle: 'Minh chứng nhiệm vụ',
        imageDataUrl: first.media.url,
        caption: `Đã lưu minh chứng (${first.visibility})`,
        shareTarget: first.visibility === 'PRIVATE' ? 'PRIVATE_JOURNAL' : 'SOCIAL_FEED',
        confidenceScore: 1,
        createdAt: first.createdAt,
        legitVotes: 0,
        flagVotes: 0,
        reviewStatus: 'COMMUNITY_VERIFIED'
      })
    }
    return map
  }, [executions])

  const goalsQuery = useWorkGoalsQuery()
  const goals = useMemo(() => goalsQuery.data ?? [], [goalsQuery.data])

  // Primary action-first feed always reads ACTIVE quests
  const activeQuestsQuery = useWorkQuestsQuery({ status: 'ACTIVE' })
  const activeQuests = useMemo(
    () => mergeCompletedFromExecutions(activeQuestsQuery.data ?? [], executions),
    [activeQuestsQuery.data, executions]
  )

  // Filtered query (switches to ARCHIVED only when requested)
  const apiStatus = bucket === 'archived' ? 'ARCHIVED' : 'ACTIVE'
  const filteredQuestsQuery = useWorkQuestsQuery({
    status: apiStatus,
    goalId: filterGoalId || undefined,
    search: questSearch.trim() || undefined
  })
  const filteredRaw = useMemo(
    () => mergeCompletedFromExecutions(filteredQuestsQuery.data ?? [], executions),
    [executions, filteredQuestsQuery.data]
  )

  const goalMap = useMemo(() => {
    const map = new Map<string, Goal>()
    for (const g of goals) map.set(g.id, g)
    return map
  }, [goals])

  const todayQuery = useQuery({
    queryKey: ['today'],
    queryFn: () => todayApi.getToday(),
    enabled: isAuthenticated
  })

  const scheduledTodayMap = useMemo(() => {
    const map = new Map<string, string>()
    const list = todayQuery.data?.schedules ?? []
    for (const item of list) {
      if (!map.has(item.questId)) {
        map.set(item.questId, item.timeOfDay)
      }
    }
    return map
  }, [todayQuery.data])

  const nowMs = Date.now()
  const todayKey = toHoChiMinhDateKey(new Date(nowMs))

  const handleQuickSchedule = async (q: Quest, timeOfDay: string) => {
    if (!isAuthenticated || schedulingQuestId) return
    setActionError(null)
    setSchedulingQuestId(q.id)
    try {
      const [hh, mm] = (timeOfDay || '09:00').split(':')
      const startAtIso = `${todayKey}T${(hh || '09').padStart(2, '0')}:${(mm || '00').padStart(2, '0')}:00+07:00`
      await schedulesApi.create(q.id, {
        scheduleType: 'RECURRING',
        timezone: 'Asia/Ho_Chi_Minh',
        startAt: new Date(startAtIso).toISOString(),
        recurrenceRule: {
          frequency: 'DAILY',
          timeOfDay: `${(hh || '09').padStart(2, '0')}:${(mm || '00').padStart(2, '0')}`
        }
      })
      setProgressNudgeBanner(
        `Đã đặt lịch "${q.title}" lúc ${timeOfDay} — Đã chuyển lên mục 🕒 Hôm nay!`
      )
      maybePromptMorningWakeup({ taskTitle: q.title, time: timeOfDay, questId: q.id })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['today'] }),
        queryClient.invalidateQueries({ queryKey: ['work', 'quests'] }),
        queryClient.invalidateQueries({ queryKey: ['work', 'executions'] }),
        queryClient.invalidateQueries({ queryKey: ['work', 'schedules'] }),
        queryClient.invalidateQueries({ queryKey: ['work', 'schedules', q.id] })
      ])
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể đặt lịch cho nhiệm vụ này.')
    } finally {
      setSchedulingQuestId(null)
    }
  }

  // Khu vực 1: Ưu tiên & Hành trình (CHỈ gồm Quest Hành trình hoặc Task được người dùng Ghim/Ưu tiên)
  const inProgressPriorityQuests = useMemo(
    () =>
      activeQuests.filter(
        (q) =>
          !q.completedAt &&
          q.status !== 'COMPLETED' &&
          (Boolean(q.goalId) || q.isPinned === true) &&
          !(q.dueAt && new Date(q.dueAt).getTime() < nowMs)
      ),
    [activeQuests, nowMs]
  )

  const priorityIdSet = useMemo(
    () => new Set(inProgressPriorityQuests.map((q) => q.id)),
    [inProgressPriorityQuests]
  )

  // Khu vực 2: Hôm nay (Daily Task & Habit Task đã được chọn & đặt giờ hoặc đã xong hôm nay)
  const todayScheduledQuests = useMemo(
    () =>
      activeQuests.filter((q) => {
        if (q.goalId || priorityIdSet.has(q.id)) return false
        const isDoneToday = Boolean(q.completedAt) || q.status === 'COMPLETED'
        const hasActiveSchedule = scheduledTodayMap.has(q.id)
        if (!isDoneToday && !hasActiveSchedule && abandonedQuestIds.has(q.id)) return false
        const isScheduledToday =
          hasActiveSchedule ||
          inProgressExecByQuest.has(q.id) ||
          Boolean(q.startAt && toHoChiMinhDateKey(q.startAt) === todayKey)
        return isDoneToday || isScheduledToday
      }),
    [activeQuests, priorityIdSet, abandonedQuestIds, scheduledTodayMap, inProgressExecByQuest, todayKey]
  )

  // Bộ đếm Daily: X/5 • Habit: Y/2
  const { dailySelectedCount, habitSelectedCount } = useMemo(() => {
    let dailyCount = 0
    let habitCount = 0
    for (const q of activeQuests) {
      if (q.goalId) continue
      const isDoneToday = Boolean(q.completedAt) || q.status === 'COMPLETED'
      const hasActiveSchedule = scheduledTodayMap.has(q.id)
      if (!isDoneToday && !hasActiveSchedule && abandonedQuestIds.has(q.id)) continue
      const isSelectedForToday =
        hasActiveSchedule ||
        inProgressExecByQuest.has(q.id) ||
        isDoneToday ||
        Boolean(q.startAt && toHoChiMinhDateKey(q.startAt) === todayKey)
      if (!isSelectedForToday) continue
      if (q.targetUnit === 'habit') habitCount += 1
      else dailyCount += 1
    }
    return { dailySelectedCount: dailyCount, habitSelectedCount: habitCount }
  }, [activeQuests, scheduledTodayMap, inProgressExecByQuest, abandonedQuestIds, todayKey])

  // Khu vực 3: Sắp tới & Chưa đặt lịch (Gợi ý Daily & Habit chưa đặt giờ)
  const todayIdSet = useMemo(
    () => new Set(todayScheduledQuests.map((q) => q.id)),
    [todayScheduledQuests]
  )

  const unscheduledSuggestionQuests = useMemo(
    () =>
      activeQuests.filter(
        (q) => !priorityIdSet.has(q.id) && !todayIdSet.has(q.id)
      ),
    [activeQuests, priorityIdSet, todayIdSet]
  )

  const bucketCounts = useMemo(
    () => ({
      all: filterQuestsByBucket(activeQuests, 'all', nowMs).length,
      today: filterQuestsByBucket(activeQuests, 'today', nowMs).length,
      upcoming: filterQuestsByBucket(activeQuests, 'upcoming', nowMs).length,
      overdue: filterQuestsByBucket(activeQuests, 'overdue', nowMs).length,
      completed: filterQuestsByBucket(activeQuests, 'completed', nowMs).length
    }),
    [activeQuests, nowMs]
  )

  const hasFilterActive =
    bucket !== 'all' || Boolean(filterGoalId) || Boolean(questSearch.trim()) || sortBy !== 'smart'

  const filteredVisibleQuests = useMemo(() => {
    const filtered = filterQuestsByBucket(filteredRaw, bucket, nowMs)
    return sortQuests(filtered, sortBy, nowMs)
  }, [filteredRaw, bucket, sortBy, nowMs])

  const questMut = useQuestMutations()
  const execMut = useExecutionMutations()
  const pinBusy = questMut.pinQuest.isPending || questMut.unpinQuest.isPending

  const handleCompleteTask = async (q: Quest) => {
    if (completingQuestId) return
    setActionError(null)
    setProgressNudgeBanner(null)

    if (!isAuthenticated) {
      // Dev Preview Mock completion + real AI Progress Coach (50% / 80% / 100%)
      setCompletingQuestId(q.id)
      try {
        const res = completePreviewQuest(q.id)
        queryClient.invalidateQueries({ queryKey: ['work'] })
        queryClient.invalidateQueries({ queryKey: ['dashboard'] })

        const nudge = await aiPipelineApi.evaluateProgressNudge({
          entityType: 'GOAL',
          entityId: res.entityId,
          title: res.entityTitle,
          completedCount: res.completedCount,
          totalCount: res.totalCount,
          nextStepTitle: res.nextStepTitle
        })
        if (nudge.triggered) {
          foxDialogueBus.emitCustomBubble({
            text: nudge.foxMessage,
            emotion: nudge.emotion,
            actionRoute: '/work/quests',
            actionLabel: nudge.nextActionLabel
          })
          aiNotificationBus.push({
            title: nudge.pushPayload.title,
            body: nudge.foxMessage,
            category: 'PROGRESS',
            priority: nudge.pushPayload.priority
          })
          setProgressNudgeBanner(`[AI Coach · ${nudge.progressPercent}%] ${nudge.foxMessage}`)
        } else {
          setProgressNudgeBanner(
            `[Mock] Đã hoàn thành "${q.title}" (${res.completedCount}/${res.totalCount} · ${nudge.progressPercent}%). Chạm 50% Fox sẽ tự động nhắc nhở!`
          )
        }
      } catch {
        setProgressNudgeBanner(`[Mock] Đã hoàn thành "${q.title}"!`)
      } finally {
        setCompletingQuestId(null)
      }
      return
    }

    if (q.proofRequirement === 'REQUIRED' || q.targetValue) {
      navigate(`/work/tasks/${encodeURIComponent(q.id)}`)
      return
    }
    setCompletingQuestId(q.id)
    try {
      const existing = executions.filter((ex) => ex.questId === q.id)
      if (existing.some((ex) => ex.status === 'COMPLETED')) return
      let target = existing.find((ex) => ex.status === 'IN_PROGRESS')
      if (!target) {
        const planned = existing.find((ex) => ex.status === 'PLANNED')
        const created = planned ?? (await execMut.createExecution.mutateAsync({ questId: q.id }))
        target = await execMut.startExecution.mutateAsync(created.id)
      }
      let completedRewardText = ''
      try {
        const res = await execMut.completeExecution.mutateAsync(target.id)
        const r = res?.rewardsEarned
        if (r && (r.xp > 0 || r.coin > 0)) {
          const bonusPart =
            typeof r.currentStreak === 'number' && r.currentStreak > 0
              ? ` • Chuỗi ${r.currentStreak} ngày (+${r.streakBonusPct ?? 0}%)`
              : ''
          completedRewardText = `+${r.xp} XP • +${r.coin} Coin${bonusPart}`
          setProgressNudgeBanner(`🎉 Hoàn thành "${q.title}": ${completedRewardText}`)
        }
      } catch (completeErr) {
        const msg = completeErr instanceof Error ? completeErr.message.toLowerCase() : ''
        if (!msg.includes('already completed')) {
          throw completeErr
        }
        await queryClient.invalidateQueries({ queryKey: ['work', 'executions'] })
        await queryClient.invalidateQueries({ queryKey: ['work', 'quests'] })
      }

      // Fire non-blocking AI Progress Coach nudge for LIVE completions too
      const goalQuests = q.goalId ? activeQuests.filter((item) => item.goalId === q.goalId) : activeQuests
      const doneNow = goalQuests.filter((item) => Boolean(item.completedAt) || item.id === q.id).length
      const linkedGoal = q.goalId ? goalMap.get(q.goalId) : null
      try {
        const nudge = await aiPipelineApi.evaluateProgressNudge({
          entityType: linkedGoal ? 'GOAL' : 'QUEST',
          entityId: linkedGoal?.id ?? q.id,
          title: linkedGoal?.title ?? q.title,
          completedCount: doneNow,
          totalCount: Math.max(1, goalQuests.length)
        })
        if (nudge.triggered) {
          foxDialogueBus.emitCustomBubble({
            text: nudge.foxMessage,
            emotion: nudge.emotion
          })
          aiNotificationBus.push({
            title: nudge.pushPayload.title,
            body: nudge.foxMessage,
            category: 'PROGRESS',
            priority: nudge.pushPayload.priority
          })
          setProgressNudgeBanner(`[AI Coach · ${nudge.progressPercent}%] ${nudge.foxMessage}`)
        }
      } catch {
        // Non-blocking AI nudge
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể hoàn thành nhiệm vụ.')
    } finally {
      setCompletingQuestId(null)
    }
  }

  const handleOpenDetail = (questId: string) => {
    navigate(`/work/tasks/${encodeURIComponent(questId)}`)
  }

  const resetFilters = () => {
    setBucket('all')
    setFilterGoalId('')
    setQuestSearch('')
    setSortBy('smart')
  }

  const handleTogglePin = async (q: Quest) => {
    setActionError(null)
    try {
      if (q.isPinned) {
        await questMut.unpinQuest.mutateAsync(q.id)
      } else {
        await questMut.pinQuest.mutateAsync(q.id)
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái ghim.')
    }
  }

  const activeBucketLabel = FILTER_OPTIONS.find((o) => o.key === bucket)?.label ?? 'Tất cả'

  return (
    <div className={styles.stack} data-testid="work-task-page">
      <WorkHubSwitcher />

      {/* Daily 07:00 Morning Alarm Bonus Mission Banner (Pinned at top) */}
      <div
        data-testid="daily-0700-alarm-banner"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '12px 16px',
          borderRadius: 16,
          border: dailyWakeupDone ? '1.5px solid #34d399' : '1.5px solid #f87171',
          background: dailyWakeupDone
            ? 'linear-gradient(90deg, #ecfdf5, #f0fdf4)'
            : 'linear-gradient(90deg, #fef2f2, #fee2e2)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ position: 'relative', display: 'inline-flex' }}>
            <AlarmClock size={22} color={dailyWakeupDone ? '#059669' : '#dc2626'} />
            {!dailyWakeupDone && (
              <span
                style={{
                  position: 'absolute',
                  top: -6,
                  right: -7,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 999,
                  background: '#dc2626',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 4px'
                }}
              >
                1
              </span>
            )}
    </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 13.5, color: dailyWakeupDone ? '#065f46' : '#991b1b' }}>
              {dailyWakeupDone
                ? '🦊 Cáo sẵn sàng! (Đã xong Daily 07:00)'
                : '💤 Đánh thức cáo · 07:00 (Bonus +50 Coin · +50 XP — Tối đa 2 lần/ngày)'}
    </div>
            <div style={{ fontSize: 12, color: dailyWakeupDone ? '#047857' : '#b91c1c' }}>
              {dailyWakeupDone
                ? 'Fox đã tỉnh táo và sẵn sàng đồng hành hôm nay! Hẹn 07:00 sáng mai.'
                : 'Fox đang ngủ Zzz... Chơi 1 mini-game để đánh thức cáo và nhận Bonus đầu ngày (tối đa 2 lần/ngày, không nhân Streak).'}
    </div>
    </div>
    </div>
        <button
          type="button"
          onClick={() => setAlarmModalOpen(true)}
          style={{
            padding: '8px 13px',
            borderRadius: 12,
            border: 'none',
            background: dailyWakeupDone ? '#059669' : '#dc2626',
            color: '#fff',
            fontWeight: 700,
            fontSize: 12,
            cursor: 'pointer',
            whiteSpace: 'nowrap'
          }}
        >
          {dailyWakeupDone ? 'Cáo sẵn sàng' : 'Đánh thức cáo'}
        </button>
    </div>

      {actionError && (
        <div className={styles.errorBox} role="alert">
          {actionError}
    </div>
      )}

      {progressNudgeBanner && (
        <div className={styles.pendingNotice} role="status" data-testid="ai-progress-nudge-banner">
          {progressNudgeBanner}
    </div>
      )}

      {/* Main Center Task Area: shows filtered results directly when filtering/searching, or action-first sections by default */}
      {hasFilterActive ? (
        <section
          className={styles.taskSection}
          aria-label="Kết quả lọc và tìm kiếm"
          data-testid="task-filtered-results"
        >
          <div className={styles.sectionHeaderRow}>
            <h2 className={styles.sectionTitle}>
              <SlidersHorizontal size={14} aria-hidden="true" />
              Kết quả: {activeBucketLabel}
              {questSearch.trim() ? ` · "${questSearch.trim()}"` : ''}
            </h2>
            <button
              type="button"
              className={styles.resetFilterBtn}
              onClick={resetFilters}
              aria-label="Xóa bộ lọc"
            >
              <RotateCcw size={12} aria-hidden="true" /> Đặt lại
            </button>
    </div>

          {bucket === 'completed' && !isAuthenticated && (
            <div className={styles.pendingNotice} role="status">
              Đăng nhập tài khoản để xem và ghi nhận nhiệm vụ đã hoàn thành từ Backend.
    </div>
          )}

          {filteredQuestsQuery.isLoading ? (
            <div className={styles.taskList}>
              <LoadingSkeleton height={78} />
              <LoadingSkeleton height={78} />
    </div>
          ) : filteredQuestsQuery.error ? (
            <ErrorBanner
              error={filteredQuestsQuery.error}
              onRetry={() => filteredQuestsQuery.refetch()}
            />
          ) : filteredVisibleQuests.length === 0 ? (
            <Card>
              <EmptyState
                title="Không tìm thấy nhiệm vụ phù hợp"
                description="Thử đổi bộ lọc hoặc từ khóa tìm kiếm ở thanh bên dưới."
              />
            </Card>
          ) : (
            <div className={styles.taskList} data-testid="task-list">
              {filteredVisibleQuests.map((q) => (
                <TaskCardRow
                  key={q.id}
                  quest={q}
                  linkedGoal={q.goalId ? (goalMap.get(q.goalId) ?? null) : null}
                  nowMs={nowMs}
                  onOpenDetail={handleOpenDetail}
                  onTogglePin={handleTogglePin}
                  pinDisabled={pinBusy}
                  isAuthenticated={isAuthenticated}
                  onCompleteTask={(target) => void handleCompleteTask(target)}
                  onStartTask={(target) => void handleStartTask(target)}
                  onAbandonTask={(target) => void handleAbandonTask(target)}
                  onOpenProofModal={(target, execId) =>
                    setProofModalTarget({ quest: target, executionId: execId })
                  }
                  inProgressExecutionId={inProgressExecByQuest.get(q.id) ?? null}
                  isAbandoned={abandonedQuestIds.has(q.id)}
                  verifiedProof={verifiedProofByQuest.get(q.id) ?? null}
                  onViewVerifiedProof={setViewingProof}
                  completeDisabled={completingQuestId === q.id}
                />
              ))}
    </div>
          )}
        </section>
      ) : activeQuestsQuery.isLoading ? (
        <div className={styles.taskList}>
          <LoadingSkeleton height={78} />
          <LoadingSkeleton height={78} />
          <LoadingSkeleton height={78} />
    </div>
      ) : activeQuestsQuery.error ? (
        <ErrorBanner
          error={activeQuestsQuery.error}
          onRetry={() => activeQuestsQuery.refetch()}
        />
      ) : activeQuests.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có nhiệm vụ nào đang mở"
            description="Tạo nhiệm vụ mới ngay ở khung Fox đồng hành bên phải để bắt đầu hôm nay."
          />
        </Card>
      ) : (
        <div className={styles.actionSections} data-testid="task-list">
          {/* Khu vực 1: Ưu tiên & Hành trình */}
          {inProgressPriorityQuests.length > 0 && (
            <section
              className={styles.taskSection}
              aria-label="Ưu tiên & Hành trình"
              data-testid="section-in-progress-priority"
            >
              <div className={styles.sectionHeaderRow}>
                <h2 className={`${styles.sectionTitle} ${styles.sectionTitleUrgent}`}>
                  🔥 Ưu tiên &amp; Hành trình
                </h2>
                <span className={styles.sectionCount}>{inProgressPriorityQuests.length}</span>
              </div>
              <div className={styles.taskList}>
                {inProgressPriorityQuests.map((q) => (
                  <TaskCardRow
                    key={`prio-${q.id}`}
                    quest={q}
                    linkedGoal={q.goalId ? (goalMap.get(q.goalId) ?? null) : null}
                    nowMs={nowMs}
                    onOpenDetail={handleOpenDetail}
                    onTogglePin={handleTogglePin}
                    onCompleteTask={(target) => void handleCompleteTask(target)}
                    onStartTask={(target) => void handleStartTask(target)}
                    onAbandonTask={(target) => void handleAbandonTask(target)}
                    onOpenProofModal={(target, execId) =>
                      setProofModalTarget({ quest: target, executionId: execId })
                    }
                    inProgressExecutionId={inProgressExecByQuest.get(q.id) ?? null}
                    isAbandoned={abandonedQuestIds.has(q.id)}
                    verifiedProof={verifiedProofByQuest.get(q.id) ?? null}
                    onViewVerifiedProof={setViewingProof}
                    scheduledTimeLabel={scheduledTodayMap.get(q.id) ?? null}
                    isAuthenticated={isAuthenticated}
                    pinDisabled={pinBusy}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Khu vực 2: Hôm nay (Daily X/5 • Habit Y/2) */}
          <section className={styles.taskSection} aria-label="Hôm nay" data-testid="section-today">
            <div className={styles.sectionHeaderRow}>
              <h2 className={styles.sectionTitle}>
                <Clock size={14} aria-hidden="true" />
                🕒 Hôm nay
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#0f766e',
                    background: '#f0fdfa',
                    border: '1px solid #99f6e4',
                    borderRadius: 999,
                    padding: '2px 10px'
                  }}
                >
                  Daily: {dailySelectedCount}/5 • Habit: {habitSelectedCount}/2
                </span>
                <span className={styles.sectionCount}>{todayScheduledQuests.length}</span>
              </div>
            </div>
            {todayScheduledQuests.length === 0 ? (
              <p className={styles.quietEmptyLine}>
                Chưa có Daily Task hoặc Habit nào được đặt giờ hôm nay. Hãy chọn từ danh sách gợi ý bên dưới!
              </p>
            ) : (
              <div className={styles.taskList}>
                {todayScheduledQuests.map((q) => (
                  <TaskCardRow
                    key={q.id}
                    quest={q}
                    linkedGoal={q.goalId ? (goalMap.get(q.goalId) ?? null) : null}
                    nowMs={nowMs}
                    onOpenDetail={handleOpenDetail}
                    onTogglePin={handleTogglePin}
                    onCompleteTask={(target) => void handleCompleteTask(target)}
                    onStartTask={(target) => void handleStartTask(target)}
                    onAbandonTask={(target) => void handleAbandonTask(target)}
                    onOpenProofModal={(target, execId) =>
                      setProofModalTarget({ quest: target, executionId: execId })
                    }
                    inProgressExecutionId={inProgressExecByQuest.get(q.id) ?? null}
                    isAbandoned={abandonedQuestIds.has(q.id)}
                    verifiedProof={verifiedProofByQuest.get(q.id) ?? null}
                    onViewVerifiedProof={setViewingProof}
                    scheduledTimeLabel={scheduledTodayMap.get(q.id) ?? null}
                    isAuthenticated={isAuthenticated}
                    pinDisabled={pinBusy}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Khu vực 3: Sắp tới & Chưa đặt lịch (Gợi ý Daily & Habit) */}
          <section
            className={styles.taskSection}
            aria-label="Sắp tới & Chưa đặt lịch (Gợi ý Daily & Habit)"
            data-testid="section-upcoming"
          >
            <div className={styles.sectionHeaderRow}>
              <h2 className={styles.sectionTitle}>
                <Calendar size={14} aria-hidden="true" />
                📅 Sắp tới &amp; Chưa đặt lịch (Gợi ý Daily &amp; Habit)
              </h2>
              <span className={styles.sectionCount}>{unscheduledSuggestionQuests.length}</span>
            </div>
            {unscheduledSuggestionQuests.length === 0 ? (
              <p className={styles.quietEmptyLine}>
                Bạn đã đặt giờ cho tất cả nhiệm vụ gợi ý hôm nay!
              </p>
            ) : (
              <div className={styles.taskList}>
                {unscheduledSuggestionQuests.map((q) => (
                  <TaskCardRow
                    key={q.id}
                    quest={q}
                    linkedGoal={q.goalId ? (goalMap.get(q.goalId) ?? null) : null}
                    nowMs={nowMs}
                    onOpenDetail={handleOpenDetail}
                    onTogglePin={handleTogglePin}
                    onCompleteTask={(target) => void handleCompleteTask(target)}
                    onQuickSchedule={handleQuickSchedule}
                    schedulingDisabled={schedulingQuestId === q.id}
                    verifiedProof={verifiedProofByQuest.get(q.id) ?? null}
                    onViewVerifiedProof={setViewingProof}
                    isAuthenticated={isAuthenticated}
                    pinDisabled={pinBusy}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Sticky Glass Search & Filter Dock (Controls ONLY — results always render cleanly above) */}
      <section
        id="task-advanced-search"
        style={{ display: isOverlayOpen ? 'none' : undefined }}
        className={`${styles.toolbarCard} ${styles.stickyGlassToolbar} ${
          isScrolled ? styles.stickyGlassScrolled : ''
        }`.trim()}
        aria-label="Tìm kiếm và quản lý toàn bộ nhiệm vụ"
        data-testid="task-advanced-section"
        data-scrolled={isScrolled ? 'true' : 'false'}
      >
        <div className={styles.sectionHeaderRow}>
          <h2 className={styles.sectionTitle}>
            <SlidersHorizontal size={14} aria-hidden="true" />
            Tìm kiếm &amp; Quản lý toàn bộ
          </h2>
          <span className={styles.quietCountText}>
            {bucketCounts.all} đang mở · {bucketCounts.overdue} quá hạn
          </span>
    </div>

        <div className={styles.filterPills} role="group" aria-label="Lọc theo trạng thái">
          {FILTER_OPTIONS.map((opt) => {
            const active = bucket === opt.key
            const count = opt.key === 'archived' ? null : bucketCounts[opt.key]
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                className={`${styles.filterPill} ${
                  active
                    ? opt.key === 'overdue'
                      ? styles.filterPillDangerActive
                      : styles.filterPillActive
                    : ''
                }`}
                onClick={() => setBucket(opt.key)}
              >
                <span>{opt.label}</span>
                {count !== null && <span className={styles.filterCount}>{count}</span>}
              </button>
            )
          })}
    </div>

        <div className={styles.searchRow}>
          <div className={styles.searchWrap}>
            <Search size={14} className={styles.searchIcon} aria-hidden="true" />
            <input
              ref={searchInputRef}
              aria-label="Tìm nhiệm vụ"
              className={styles.searchInput}
              value={questSearch}
              onChange={(e) => setQuestSearch(e.target.value)}
              placeholder="Tìm theo tên nhiệm vụ..."
            />
    </div>

          <select
            aria-label="Lọc theo hành trình"
            className={styles.select}
            value={filterGoalId}
            onChange={(e) => setFilterGoalId(e.target.value)}
          >
            <option value="">Tất cả hành trình</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Sắp xếp nhiệm vụ"
            className={styles.select}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TaskSortKey)}
          >
            <option value="smart">Ưu tiên thời gian</option>
            <option value="due_asc">Hạn gần nhất</option>
            <option value="priority_asc">Ưu tiên cao</option>
            <option value="updated_desc">Mới cập nhật</option>
            <option value="title_asc">Tên A–Z</option>
          </select>
    </div>
      </section>

      <AlarmMinigameModal
        open={alarmModalOpen}
        onClose={() => setAlarmModalOpen(false)}
        onStatusChange={setDailyWakeupDone}
      />

      {viewingProof && (
        <div
          role="dialog"
          aria-label="Xem ảnh đã xác thực"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1160,
            background: 'rgba(15,23,42,0.58)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setViewingProof(null)}
        >
          <div
            style={{
              width: 'min(480px, 100%)',
              background: '#fffaf4',
              borderRadius: 20,
              padding: 18,
              border: '1.5px solid #a7f3d0',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#065f46', fontWeight: 800, fontSize: 15 }}>
                <CheckCircle2 size={18} color="#059669" />
                <span>Ảnh đã xác thực (Verified)</span>
    </div>
              <button
                type="button"
                aria-label="Đóng xem ảnh"
                onClick={() => setViewingProof(null)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 10,
                  border: '1px solid #e5d8c8',
                  background: '#fff',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={15} />
              </button>
    </div>
            <img
              src={viewingProof.imageDataUrl}
              alt={viewingProof.questTitle}
              style={{ width: '100%', maxHeight: 280, objectFit: 'contain', borderRadius: 14, background: '#fff' }}
            />
            <div style={{ fontWeight: 700, fontSize: 13.5, color: '#182640' }}>{viewingProof.questTitle}</div>
            <div style={{ fontSize: 12.5, color: '#475569' }}>{viewingProof.caption}</div>
            <div style={{ fontSize: 11.5, color: '#047857', fontWeight: 700 }}>
              {viewingProof.shareTarget === 'SOCIAL_FEED'
                ? '🌐 Đã đăng lên Bảng tin Social (Cộng đồng đánh giá)'
                : viewingProof.shareTarget === 'GROUP_CHAT'
                  ? '💬 Đã chia sẻ Nhóm chat'
                  : '📓 Đã lưu Nhật ký cá nhân'}
    </div>
    </div>
    </div>
      )}
      {proofModalTarget && (
        <ProofCompletionModal
          open={Boolean(proofModalTarget)}
          questId={proofModalTarget.quest.id}
          questTitle={proofModalTarget.quest.title}
          questDescription={proofModalTarget.quest.description ?? undefined}
          executionId={proofModalTarget.executionId}
          category="task"
          onClose={() => setProofModalTarget(null)}
          onVerifiedComplete={() => {
            setProofModalTarget(null)
          }}
        />
      )}
    </div>
  )
}
