import { useQuery } from '@tanstack/react-query'
import { formatMatchedReferenceText, mediaApi, type ProofIntegrityOutcome } from '@/services/api/mediaApi'
import { ProofPhotoForm, SavedProofPhoto } from './ProofPhotoForm'
import { formatBusinessDate } from '@/utils/date'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Edit3,
  Flag,
  FolderKanban,
  Milestone as MilestoneIcon,
  MoreHorizontal,
  PlayCircle,
  Plus,
  RotateCcw,
  Share2,
  SkipForward,
  Sparkles,
  Tag,
  Timer,
  Trash2,
  X,
  XCircle
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { QUEST_TYPE_META } from '@/components/ui/questIconMeta'
import { Sheet } from '@/components/ui/Sheet'
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { ShareProofToSocialModal } from '@/features/dashboard/ShareProofToSocialModal'
import {
  useExecutionMutations,
  useGoalMilestonesQuery,
  useQuestMutations,
  useScheduleMutations,
  useTaskExecutionsQuery,
  useTaskSchedulesQuery,
  useWorkGoalsQuery,
  useWorkQuestByIdQuery
} from '@/hooks/useWorkData'
import { useAuthStore } from '@/stores/authStore'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import {
  computeRemainingMs,
  formatTimerMMSS,
  useFocusSessionStore
} from '@/stores/focusSessionStore'
import type { ProofRequirement, QuestType } from '@/types/domain'
import { TASK_CATEGORY_OPTIONS, validateCreationTitle } from './creationContract'
import { FoxPawPinButton } from './FoxPawPinButton'
import { TaskEvidenceSection } from './TaskEvidenceSection'
import {
  TaskShareCollabSheet,
  type TaskSocialActionTab
} from '@/features/collaboration/TaskShareCollabSheet'
import { LiveTaskShareModal } from '@/features/collaboration/LiveTaskShareModal'
import {
  classifyDetailTimingState,
  formatFullDateTime,
  formatRemainingDuration,
  getDetailTimingLabel,
  getPriorityMeta,
  getQuestStatusLabel,
  toDatetimeLocalValue
} from './taskUtils'
import styles from './WorkPage.module.css'

/**
 * FE-04B.1 Refined Task Detail Page (/work/tasks/:taskId).
 * Information order:
 * 1. Task Overview (Breadcrumb, Title, restrained status, Start/Due timing above fold, Fox-paw pin, Edit + Overflow menu)
 * 2. Description
 * 3. Focus Session V1
 * 4. Adaptive Local Evidence Preview
 * 5. Relationships & Metadata (neutral restrained text/icons)
 * 6. Activity Information (createdAt / updatedAt only)
 */
export function TaskDetailPage() {
  const { taskId } = useParams<{ taskId: string }>()
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))

  const questQuery = useWorkQuestByIdQuery(taskId)
  const quest = questQuery.data ?? null
  const goalsQuery = useWorkGoalsQuery()
  const goals = goalsQuery.data ?? []
  const milestonesQuery = useGoalMilestonesQuery(quest?.goalId ?? null)
  const executionsQuery = useTaskExecutionsQuery(quest?.id)
  const schedulesQuery = useTaskSchedulesQuery(quest?.id)
  const questMut = useQuestMutations()
  const execMut = useExecutionMutations()
  const scheduleMut = useScheduleMutations(quest?.id)

  const isLiveTask = useAuthStore((state) => Boolean(state.accessToken.trim()) && state.accessToken !== 'mock-local-session-token')
  const executions = Array.isArray(executionsQuery.data) ? executionsQuery.data : []
  const schedules = Array.isArray(schedulesQuery.data)
    ? schedulesQuery.data.filter((s) => s.isActive)
    : []
  const recurringSchedule = schedules.find((schedule) => schedule.scheduleType === 'RECURRING')
  const hasRecurringSchedule = Boolean(recurringSchedule)
  const currentExecutions = recurringSchedule
    ? executions.filter((execution) => {
        if (execution.scheduleId && execution.scheduleId !== recurringSchedule.id) return false
        const occurrence = execution.scheduledAt ?? execution.startedAt ?? execution.completedAt
        return occurrence && formatBusinessDate(new Date(occurrence), recurringSchedule.timezone) ===
          formatBusinessDate(new Date(), recurringSchedule.timezone)
      })
    : executions
  const completedExecution = currentExecutions.find((ex) => ex.status === 'COMPLETED') ?? null
  const inProgressExecution = currentExecutions.find((ex) => ex.status === 'IN_PROGRESS') ?? null
  const plannedExecution = currentExecutions.find((ex) => ex.status === 'PLANNED') ?? null
  const executionIdForPhoto = inProgressExecution?.id ?? completedExecution?.id
  const photoOwnerId = useAuthStore((state) => state.user?.id)
  const photosQuery = useQuery({
    queryKey: ['execution-photos', photoOwnerId, executionIdForPhoto],
    queryFn: () => mediaApi.proofs(executionIdForPhoto!),
    enabled: Boolean(isLiveTask && photoOwnerId && executionIdForPhoto),
  })
  const storedPhotoRecord = photosQuery.data?.find((photo) => photo.url) ?? null
  const storedPhoto = storedPhotoRecord?.url ?? null
  const [uploadedIntegrity, setUploadedIntegrity] = useState<ProofIntegrityOutcome | null>(null)
  const [similarAcknowledged, setSimilarAcknowledged] = useState(false)
  const [replacingProof, setReplacingProof] = useState(false)
  const activeProofIntegrity = uploadedIntegrity ?? storedPhotoRecord?.integrity ?? null
  const needsSimilarAck = Boolean(
    isLiveTask &&
    inProgressExecution &&
    storedPhoto &&
    activeProofIntegrity?.status === 'SIMILAR_PROOF' &&
    !similarAcknowledged
  )
  const execBusy =
    execMut.createExecution.isPending ||
    execMut.startExecution.isPending ||
    execMut.updateProgress.isPending ||
    execMut.completeExecution.isPending ||
    execMut.skipExecution.isPending ||
    execMut.abandonExecution.isPending

  const [schedType, setSchedType] = useState<'ONE_TIME' | 'RECURRING'>('ONE_TIME')
  const [schedStartLocal, setSchedStartLocal] = useState('')
  const [schedFreq, setSchedFreq] = useState<'DAILY' | 'WEEKLY'>('DAILY')
  const [progressInput, setProgressInput] = useState('')
  const [rewardFeedback, setRewardFeedback] = useState<{ xp: number; coin: number } | null>(null)
  const [completedEvidencePreview, setCompletedEvidencePreview] = useState<{ src: string; alt: string } | null>(null)
  const [shareProofOpen, setShareProofOpen] = useState(false)
  const [sharePromptDismissed, setSharePromptDismissed] = useState(false)
  const [justCompletedProof, setJustCompletedProof] = useState<{ executionId: string; proofUrl: string | null } | null>(null)

  useEffect(() => {
    setRewardFeedback(null)
    setCompletedEvidencePreview(null)
    setUploadedIntegrity(null)
    setSimilarAcknowledged(false)
    setReplacingProof(false)
    setShareProofOpen(false)
    setSharePromptDismissed(false)
    setJustCompletedProof(null)
  }, [quest?.id, executionIdForPhoto])

  const handleStartExecution = async () => {
    if (!quest || execBusy) return
    setRewardFeedback(null)
    await runLiveAction(async () => {
      const target =
        plannedExecution ??
        (await execMut.createExecution.mutateAsync({ questId: quest.id, scheduleId: recurringSchedule?.id }))
      await execMut.startExecution.mutateAsync(target.id)
    })
  }

  const handleCompleteExecution = async () => {
    if (!quest || !inProgressExecution || execBusy) return
    setRewardFeedback(null)
    await runLiveAction(async () => {
      const res = await execMut.completeExecution.mutateAsync({
        executionId: inProgressExecution.id,
        acknowledgeSimilarProof: similarAcknowledged
      })
      const xp = typeof res?.rewardsEarned?.xp === 'number' ? res.rewardsEarned.xp : 0
      const coin = typeof res?.rewardsEarned?.coin === 'number' ? res.rewardsEarned.coin : 0
      setRewardFeedback({ xp, coin })
      setJustCompletedProof({ executionId: inProgressExecution.id, proofUrl: storedPhoto })
      setSharePromptDismissed(false)
      setUploadedIntegrity(null)
      setSimilarAcknowledged(false)
      setReplacingProof(false)
    })
  }

  const handleSkipExecution = async () => {
    if (!plannedExecution || execBusy) return
    await runLiveAction(async () => {
      await execMut.skipExecution.mutateAsync(plannedExecution.id)
    })
  }

  const handleAbandonExecution = async () => {
    if (!inProgressExecution || execBusy) return
    await runLiveAction(async () => {
      await execMut.abandonExecution.mutateAsync(inProgressExecution.id)
    })
  }

  const handleSaveProgress = async (e: FormEvent) => {
    e.preventDefault()
    if (!inProgressExecution || execBusy) return
    const val = Number(progressInput)
    if (!Number.isFinite(val) || val < 0) {
      setActionError('Giá trị tiến độ không hợp lệ.')
      return
    }
    await runLiveAction(async () => {
      await execMut.updateProgress.mutateAsync({
        executionId: inProgressExecution.id,
        input: { progressValue: val }
      })
      setProgressInput('')
    })
  }

  const handleCreateSchedule = async (e: FormEvent) => {
    e.preventDefault()
    if (!quest || scheduleMut.createSchedule.isPending) return
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh'
    const startDate = schedStartLocal ? new Date(schedStartLocal) : new Date()
    if (Number.isNaN(startDate.getTime())) {
      setActionError('Thời gian lên lịch không hợp lệ.')
      return
    }
    const hh = String(startDate.getHours()).padStart(2, '0')
    const mm = String(startDate.getMinutes()).padStart(2, '0')
    await runLiveAction(async () => {
      await scheduleMut.createSchedule.mutateAsync({
        scheduleType: schedType,
        timezone: tz,
        startAt: startDate.toISOString(),
        ...(schedType === 'RECURRING'
          ? {
              recurrenceRule: {
                frequency: schedFreq,
                interval: 1,
                ...(schedFreq === 'WEEKLY' ? { daysOfWeek: [startDate.getDay()] } : {}),
                timeOfDay: `${hh}:${mm}`
              }
            }
          : {})
      })
      setSchedStartLocal('')
    })
  }

  const [actionError, setActionError] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [socialSheetOpen, setSocialSheetOpen] = useState(false)
  const [socialSheetTab, setSocialSheetTab] = useState<TaskSocialActionTab>('share')
  const [evidenceCompletedAt, setEvidenceCompletedAt] = useState<string | null>(null)
  const taskCollaborations = useSocialCollaborationStore((s) => s.taskCollaborations)
  const menuWrapRef = useRef<HTMLDivElement>(null)
  const evidenceCardRef = useRef<HTMLDivElement>(null)

  // Full Edit Sheet state
  const [editOpen, setEditOpen] = useState(false)
  const [qTitle, setQTitle] = useState('')
  const [qDesc, setQDesc] = useState('')
  const [qType, setQType] = useState<QuestType>('SIMPLE')
  const [qPriority, setQPriority] = useState<number>(2)
  const [qStartLocal, setQStartLocal] = useState('')
  const [qDueLocal, setQDueLocal] = useState('')
  const [qGoalId, setQGoalId] = useState('')
  const [qMilestoneId, setQMilestoneId] = useState('')
  const [qProof, setQProof] = useState<ProofRequirement>('NONE')

  const formMilestonesQuery = useGoalMilestonesQuery(qGoalId || null)

  // Live compact Focus button state synced with shared Focus store
  const focusTaskId = useFocusSessionStore((s) => s.taskId)
  const focusStatus = useFocusSessionStore((s) => s.status)
  const focusPresetMinutes = useFocusSessionStore((s) => s.presetMinutes)
  const focusRemainingAtAnchorMs = useFocusSessionStore((s) => s.remainingAtAnchorMs)
  const focusStartedAtMs = useFocusSessionStore((s) => s.startedAtMs)
  const focusSyncTick = useFocusSessionStore((s) => s.syncTick)
  const [focusNowMs, setFocusNowMs] = useState(() => Date.now())

  const isFocusForThisTask = Boolean(quest?.id && focusTaskId === quest.id)
  const isFocusRunningHere = isFocusForThisTask && focusStatus === 'running'

  useEffect(() => {
    if (!isFocusRunningHere) return
    const sync = () => {
      const now = Date.now()
      setFocusNowMs(now)
      focusSyncTick(now)
    }
    sync()
    const id = window.setInterval(sync, 1000)
    return () => window.clearInterval(id)
  }, [focusSyncTick, isFocusRunningHere])

  const focusClockLabel = isFocusForThisTask
    ? formatTimerMMSS(
        computeRemainingMs(
          {
            status: focusStatus,
            remainingAtAnchorMs: focusRemainingAtAnchorMs,
            startedAtMs: focusStartedAtMs
          },
          isFocusRunningHere ? focusNowMs : Date.now()
        )
      )
    : formatTimerMMSS(focusPresetMinutes * 60 * 1000)

  // Contextual Fox reaction when opening a valid Task Detail page (never interrupts urgent deadlines)
  useEffect(() => {
    setEvidenceCompletedAt(null)
    if (!quest?.id) return
    foxDialogueBus.emit({ event: 'TASK_DETAIL_OPENED' })
  }, [quest?.id])

  // Close overflow menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const runLiveAction = async (fn: () => Promise<unknown>) => {
    setActionError(null)
    if (!isAuthenticated) {
      setActionError('Đang ở chế độ xem trước — đăng nhập tài khoản để lưu thay đổi lên máy chủ.')
      return
    }
    try {
      await fn()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Thao tác thất bại.')
    }
  }

  const handleTogglePin = async () => {
    if (!quest) return
    setActionError(null)
    try {
      if (quest.isPinned) {
        await questMut.unpinQuest.mutateAsync(quest.id)
      } else {
        await questMut.pinQuest.mutateAsync(quest.id)
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể cập nhật ghim.')
    }
  }

  const startInlineTitleEdit = () => {
    if (!quest) return
    setDraftTitle(quest.title)
    setEditingTitle(true)
    setActionError(null)
  }

  const saveInlineTitle = async (e: FormEvent) => {
    e.preventDefault()
    if (!quest) return
    const err = validateCreationTitle(draftTitle)
    if (err) {
      setActionError(err)
      return
    }
    await runLiveAction(async () => {
      await questMut.updateQuest.mutateAsync({
        questId: quest.id,
        input: { title: draftTitle.trim() }
      })
      setEditingTitle(false)
    })
  }

  const openEditSheet = () => {
    if (!quest) return
    setMenuOpen(false)
    setQTitle(quest.title)
    setQDesc(quest.description ?? '')
    setQType(quest.type)
    setQPriority(quest.priority >= 1 && quest.priority <= 3 ? quest.priority : 2)
    setQStartLocal(toDatetimeLocalValue(quest.startAt))
    setQDueLocal(toDatetimeLocalValue(quest.dueAt))
    setQGoalId(quest.goalId ?? '')
    setQMilestoneId(quest.milestoneId ?? '')
    setQProof(quest.proofRequirement)
    setActionError(null)
    setEditOpen(true)
  }

  const submitEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!quest) return
    const err = validateCreationTitle(qTitle)
    if (err) {
      setActionError(err)
      return
    }
    await runLiveAction(async () => {
      await questMut.updateQuest.mutateAsync({
        questId: quest.id,
        input: {
          title: qTitle.trim(),
          description: qDesc.trim(),
          type: qType,
          priority: qPriority,
          startAt: qStartLocal ? new Date(qStartLocal).toISOString() : null,
          dueAt: qDueLocal ? new Date(qDueLocal).toISOString() : null,
          goalId: qGoalId || null,
          milestoneId: qGoalId && qMilestoneId ? qMilestoneId : null,
          proofRequirement: isLiveTask ? 'REQUIRED' : qProof
        }
      })
      setEditOpen(false)
    })
  }

  const handleConfirmDelete = () => {
    if (!quest) return
    void runLiveAction(async () => {
      await questMut.deleteQuest.mutateAsync(quest.id)
      setConfirmDelete(false)
      navigate('/work/tasks')
    })
  }

  if (questQuery.isLoading) {
    return (
      <div className={styles.stack} data-testid="task-detail-page">
        <LoadingSkeleton height={40} />
        <LoadingSkeleton height={210} />
        <LoadingSkeleton height={140} />
      </div>
    )
  }

  if (questQuery.error) {
    return (
      <div className={styles.stack} data-testid="task-detail-page">
        <div className={styles.breadcrumbBar}>
          <Link to="/work/tasks" className={styles.backLink}>
            <ArrowLeft size={14} aria-hidden="true" /> Quay lại Nhiệm vụ
          </Link>
        </div>
        <ErrorBanner error={questQuery.error} onRetry={() => questQuery.refetch()} />
      </div>
    )
  }

  if (!quest) {
    return (
      <div className={styles.stack} data-testid="task-detail-page">
        <div className={styles.breadcrumbBar}>
          <Link to="/work/tasks" className={styles.backLink}>
            <ArrowLeft size={14} aria-hidden="true" /> Quay lại Nhiệm vụ
          </Link>
        </div>
        <Card>
          <EmptyState
            title="Không tìm thấy nhiệm vụ"
            description="Nhiệm vụ này có thể đã bị xóa hoặc đường dẫn không tồn tại trong tài khoản của bạn."
          />
        </Card>
      </div>
    )
  }

  const typeMeta = QUEST_TYPE_META[quest.type]
  const priorityMeta = getPriorityMeta(quest.priority)
  const effectiveCompletedAt = isLiveTask
    ? completedExecution?.completedAt ?? (hasRecurringSchedule ? null : quest.completedAt)
    : quest.completedAt ?? evidenceCompletedAt
  const isTaskCompleted = Boolean(effectiveCompletedAt) || (!hasRecurringSchedule && quest.status === 'COMPLETED')
  const timingState = classifyDetailTimingState({
    ...quest,
    completedAt: effectiveCompletedAt
  })
  const remainingLabel = isTaskCompleted ? null : formatRemainingDuration(quest.dueAt)
  const linkedGoal = goals.find((g) => g.id === quest.goalId) ?? null
  const linkedMilestone =
    (milestonesQuery.data ?? []).find((m) => m.id === quest.milestoneId) ?? null
  const estMinutes = quest.estimatedDurationSeconds
    ? Math.max(1, Math.round(quest.estimatedDurationSeconds / 60))
    : null

  const isUrgentTone = timingState === 'overdue'
  const isSoonTone = timingState === 'due_soon' || timingState === 'starting_soon'

  const linkedCollab = taskCollaborations.find(
    (c) => c.sourceTaskId === quest.id || c.title === quest.title
  )

  return (
    <div className={styles.stack} data-testid="task-detail-page" data-quest-id={quest.id}>
      {/* Breadcrumb & Back Navigation */}
      <nav className={styles.breadcrumbBar} aria-label="Điều hướng chi tiết nhiệm vụ">
        <Link to="/work/tasks" className={styles.backLink} data-testid="task-detail-back">
          <ArrowLeft size={14} aria-hidden="true" /> Nhiệm vụ
        </Link>
        <span className={styles.breadcrumbSep} aria-hidden="true">
          /
        </span>
        <span className={styles.breadcrumbCurrent}>Chi tiết</span>
        <button
          type="button"
          className={styles.backLink}
          style={{ marginLeft: 'auto', border: '1px solid #dfd7c7', padding: '5px 11px', borderRadius: 10, background: '#fff' }}
          onClick={() => {
            setSocialSheetTab(completedExecution ? 'completed' : 'share')
            setSocialSheetOpen(true)
          }}
          data-testid="task-detail-social-btn"
        >
          <Share2 size={13} aria-hidden="true" /> {isLiveTask ? 'Chia sẻ vào Messenger' : 'Chia sẻ / Đồng hành'}
        </button>
      </nav>
      {isLiveTask && (
        <ShareProofToSocialModal
          open={shareProofOpen}
          executionId={completedExecution?.id ?? justCompletedProof?.executionId ?? null}
          title={quest.title}
          proofUrl={storedPhoto ?? justCompletedProof?.proofUrl ?? null}
          subtitle="Minh chứng nhiệm vụ đã hoàn thành"
          onClose={() => setShareProofOpen(false)}
        />
      )}

      {isLiveTask ? (
        <LiveTaskShareModal
          open={socialSheetOpen}
          taskId={quest.id}
          taskTitle={quest.title}
          isHabit={hasRecurringSchedule}
          completedExecutionId={completedExecution?.id ?? null}
          hasProof={Boolean(storedPhoto)}
          onClose={() => setSocialSheetOpen(false)}
        />
      ) : (
        <TaskShareCollabSheet
          open={socialSheetOpen}
          taskId={quest.id}
          taskTitle={quest.title}
          isTaskCompleted={isTaskCompleted}
          initialTab={socialSheetTab}
          onClose={() => setSocialSheetOpen(false)}
        />
      )}

      {actionError && (
        <div className={styles.errorBox} role="alert">
          {actionError}
        </div>
      )}

      {rewardFeedback && !actionError && (
        <div
          className={styles.completionBoundary}
          role="status"
          data-testid="detail-reward-feedback"
        >
          <Sparkles size={14} aria-hidden="true" />
          <span>
            {rewardFeedback.xp > 0 || rewardFeedback.coin > 0
              ? `Hoàn thành nhiệm vụ! Nhận +${rewardFeedback.xp} XP và +${rewardFeedback.coin} Xu thưởng.`
              : 'Đã hoàn thành nhiệm vụ. (Nhiệm vụ này hiện chưa được cấu hình mức thưởng XP/Xu trên máy chủ.)'}
          </span>
          {isLiveTask && !sharePromptDismissed && (completedExecution?.id || justCompletedProof?.executionId) && (storedPhoto || justCompletedProof?.proofUrl) && (
            <div className={styles.btnGroup} style={{ marginLeft: 'auto' }} data-testid="detail-share-proof-prompt">
              <Button
                variant="accent"
                size="sm"
                onClick={() => setShareProofOpen(true)}
                data-testid="detail-share-proof-prompt-btn"
              >
                <Share2 size={13} aria-hidden="true" /> Chia sẻ thành quả
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSharePromptDismissed(true)}
                data-testid="detail-share-proof-dismiss-btn"
              >
                Để sau
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 1. Primary Task Overview & 2. Description (Above-the-Fold Priority) */}
      <Card>
        <div className={styles.detailTopControls}>
          {/* Single restrained status indicator — strong color ONLY for urgency/overdue */}
          <span
            className={`${styles.detailStatusIndicator} ${
              isUrgentTone
                ? styles.statusDanger
                : isSoonTone
                  ? styles.statusWarning
                  : styles.statusNeutral
            }`}
            data-testid="detail-timing-status"
            data-timing={timingState}
          >
            <span className={styles.summaryDot} aria-hidden="true" />
            {quest.status === 'ARCHIVED'
              ? getQuestStatusLabel(quest.status, quest.completedAt)
              : getDetailTimingLabel(timingState)}
          </span>

          <div className={styles.detailTopActions}>
            <FoxPawPinButton
              pinned={quest.isPinned}
              taskTitle={quest.title}
              disabled={questMut.pinQuest.isPending || questMut.unpinQuest.isPending}
              onToggle={() => void handleTogglePin()}
            />

            {isAuthenticated && quest.status === 'ACTIVE' && (
              completedExecution ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled
                  data-testid="detail-execution-completed"
                >
                  <CheckCircle2 size={13} aria-hidden="true" /> Đã hoàn thành
                </Button>
              ) : inProgressExecution ? (
                <Button
                  variant="accent"
                  size="sm"
                  disabled={execBusy || (isLiveTask && (!storedPhoto || needsSimilarAck))}
                  onClick={() => void handleCompleteExecution()}
                  data-testid="detail-complete-execution-btn"
                >
                  <Check size={13} aria-hidden="true" /> Hoàn thành
                </Button>
              ) : (
                <Button
                  variant="accent"
                  size="sm"
                  disabled={execBusy}
                  onClick={() => void handleStartExecution()}
                  data-testid="detail-start-execution-btn"
                >
                  <PlayCircle size={13} aria-hidden="true" /> Bắt đầu
                </Button>
              )
            )}

            {quest.status === 'ACTIVE' && (
              <Button variant="ghost" size="sm" onClick={openEditSheet} data-testid="detail-edit-btn">
                <Edit3 size={13} aria-hidden="true" /> Sửa
              </Button>
            )}

            {/* Compact Overflow Menu for secondary management (Archive / Restore / Delete) */}
            <div className={styles.overflowWrap} ref={menuWrapRef}>
              <button
                type="button"
                className={styles.iconActionBtn}
                aria-label="Tùy chọn khác"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                data-testid="detail-overflow-btn"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <MoreHorizontal size={16} aria-hidden="true" />
              </button>

              {menuOpen && (
                <div className={styles.overflowMenu} role="menu" data-testid="detail-overflow-menu">
                  {quest.status === 'ACTIVE' ? (
                    <button
                      type="button"
                      role="menuitem"
                      className={styles.overflowItem}
                      onClick={() => {
                        setMenuOpen(false)
                        void runLiveAction(() => questMut.archiveQuest.mutateAsync(quest.id))
                      }}
                    >
                      <Archive size={14} aria-hidden="true" /> Lưu trữ nhiệm vụ
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      className={styles.overflowItem}
                      onClick={() => {
                        setMenuOpen(false)
                        void runLiveAction(() => questMut.restoreQuest.mutateAsync(quest.id))
                      }}
                    >
                      <RotateCcw size={14} aria-hidden="true" /> Khôi phục nhiệm vụ
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className={`${styles.overflowItem} ${styles.overflowItemDanger}`}
                    onClick={() => {
                      setMenuOpen(false)
                      setConfirmDelete(true)
                    }}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Xóa nhiệm vụ
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dominant Task Title (Inline Editable) */}
        {editingTitle ? (
          <form className={styles.inlineTitleForm} onSubmit={saveInlineTitle}>
            <input
              aria-label="Chỉnh sửa tên nhiệm vụ"
              className={styles.input}
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              maxLength={100}
              autoFocus
            />
            <Button type="submit" variant="primary" size="sm">
              <Check size={14} /> Lưu
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditingTitle(false)}>
              <X size={14} />
            </Button>
          </form>
        ) : (
          <div className={styles.detailTitleRow}>
            <h1 className={styles.detailPageTitle}>{quest.title}</h1>
            {linkedCollab && (
              <span
                className={styles.quietBadge}
                style={{ background: '#e8f7f4', color: '#0f6d5d', fontWeight: 700 }}
                data-testid="task-collab-pending-pill"
              >
                {linkedCollab.mode === 'GROUP' ? 'Đồng hành Nhóm' : 'Đồng hành Duo'} ·{' '}
                {linkedCollab.status === 'PENDING' ? 'Chờ chấp nhận' : 'Đang hoạt động'}
              </span>
            )}
            {quest.status === 'ACTIVE' && (
              <button
                type="button"
                className={styles.inlineEditBtn}
                onClick={startInlineTitleEdit}
                aria-label="Sửa nhanh tiêu đề"
                title="Sửa nhanh tiêu đề"
              >
                <Edit3 size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Prominent Timing Strip (Start & Deadline immediately visible above the fold) */}
        <div className={styles.timingHeroStrip} data-testid="detail-timing-strip">
          <div className={styles.timingCell}>
            <span className={styles.timingLabel}>
              <PlayCircle size={13} aria-hidden="true" /> Bắt đầu
            </span>
            <span className={styles.timingValue}>{formatFullDateTime(quest.startAt)}</span>
          </div>

          <div className={styles.timingDivider} aria-hidden="true" />

          <div className={styles.timingCell}>
            <span className={styles.timingLabel}>
              <CalendarClock size={13} aria-hidden="true" /> Hạn hoàn thành
            </span>
            <span
              className={`${styles.timingValue} ${
                isUrgentTone ? styles.textDanger : isSoonTone ? styles.textAccent : ''
              }`}
            >
              {formatFullDateTime(quest.dueAt)}
              {remainingLabel && (
                <span className={styles.remainingTag}> ({remainingLabel})</span>
              )}
            </span>
          </div>

          <div className={styles.timingDivider} aria-hidden="true" />

          <div className={styles.timingActionCell}>
            <button
              type="button"
              className={`${styles.focusGridBtn} ${
                isFocusRunningHere ? styles.focusGridBtnRunning : ''
              }`}
              onClick={() => navigate(`/work/tasks/${quest.id}/focus`)}
              data-testid="detail-focus-launch-btn"
              aria-label={`Mở trang tập trung cho ${quest.title} (${focusClockLabel})`}
            >
              <Timer size={15} aria-hidden="true" />
              <span className={styles.focusGridBtnText}>
                {isFocusRunningHere
                  ? 'Đang tập trung'
                  : isFocusForThisTask && focusStatus === 'paused'
                    ? 'Tiếp tục'
                    : 'Tập trung'}
              </span>
              <span className={styles.focusGridClock} data-testid="detail-focus-clock">
                {focusClockLabel}
              </span>
            </button>
          </div>
        </div>

        {/* Destructive Delete Confirmation (Inline, safe) */}
        {confirmDelete && (
          <div className={styles.focusConfirmBar} role="alertdialog" aria-label="Xác nhận xóa nhiệm vụ">
            <span>Xóa vĩnh viễn nhiệm vụ &ldquo;{quest.title}&rdquo;?</span>
            <div className={styles.btnGroup}>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                Hủy
              </Button>
              <Button variant="primary" size="sm" onClick={handleConfirmDelete}>
                Xác nhận xóa
              </Button>
            </div>
          </div>
        )}

        {/* 2. Description */}
        <div className={styles.detailDescriptionBlock}>
          <p className={styles.detailDescription}>
            {quest.description?.trim() || 'Chưa có mô tả chi tiết cho nhiệm vụ này.'}
          </p>
        </div>

        {/* Auto-DONE Completion Boundary driven by Evidence Photo Submission */}
        <div className={styles.completionBoundary} data-testid="task-completion-boundary">
          {isTaskCompleted ? (
            <>
              <span
                className={styles.quietBadge}
                style={{ background: '#e8f7f4', color: '#0f6d5d', fontWeight: 700 }}
                data-testid="task-done-badge"
              >
                <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} aria-hidden="true" />
                Đã hoàn thành (đã nộp ảnh minh chứng)
              </span>
              {!isLiveTask && (
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => {
                    setSocialSheetTab('completed')
                    setSocialSheetOpen(true)
                  }}
                  data-testid="task-done-share-streak-btn"
                >
                  <Share2 size={14} aria-hidden="true" /> Chia sẻ vào nhóm (Giữ Chuỗi)
                </Button>
              )}
            </>
          ) : (
            <>
              <Button
                variant="accent"
                size="sm"
                onClick={() =>
                  evidenceCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }
                data-testid="task-go-evidence-btn"
              >
                <CheckCircle2 size={14} aria-hidden="true" /> Nộp ảnh minh chứng để hoàn thành
              </Button>
              <span className={styles.completionHint}>
                {isLiveTask ? 'Lưu ảnh minh chứng bên dưới, sau đó chọn Hoàn thành.' : 'Nộp ảnh minh chứng bên dưới để hoàn thành bản xem trước.'}
              </span>
            </>
          )}
        </div>
        {isTaskCompleted && (storedPhoto || completedEvidencePreview || photosQuery.isLoading || isLiveTask) && (
          <section className={styles.completedProof} aria-label="Ảnh minh chứng đã nộp" data-testid="completed-proof-card">
            <div className={styles.completedProofHead}>
              <Camera size={16} aria-hidden="true" />
              <div>
                <strong>Ảnh minh chứng đã nộp</strong>
                <span>{isLiveTask ? 'Được lưu riêng tư cùng lần thực hiện.' : 'Bản xem trước cục bộ của nhiệm vụ đã hoàn thành.'}</span>
              </div>
            </div>
            {storedPhoto ? (
              <>
                <SavedProofPhoto pointer={storedPhoto} alt="Ảnh minh chứng của nhiệm vụ đã hoàn thành" className={styles.completedProofImage} />
                {isLiveTask && (completedExecution?.id || justCompletedProof?.executionId) && (
                  <div className={styles.btnGroup} style={{ marginTop: 10 }}>
                    <Button
                      variant="accent"
                      size="sm"
                      onClick={() => setShareProofOpen(true)}
                      data-testid="completed-proof-share-social-btn"
                    >
                      <Share2 size={14} aria-hidden="true" /> Chia sẻ thành quả
                    </Button>
                  </div>
                )}
              </>
            ) : completedEvidencePreview ? (
              <img src={completedEvidencePreview.src} alt={completedEvidencePreview.alt} className={styles.completedProofImage} />
            ) : photosQuery.isLoading ? (
              <p className={styles.completionHint}>Đang tải ảnh minh chứng đã lưu…</p>
            ) : (
              <p className={styles.completionHint}>Chưa có ảnh minh chứng lưu trữ cho lần thực hiện này.</p>
            )}
          </section>
        )}

        {/* Real Execution Lifecycle Status & Secondary Actions */}
        {isAuthenticated && quest.status === 'ACTIVE' && (
          <div className={styles.completionBoundary} data-testid="detail-execution-bar">
            {completedExecution ? (
              <span className={styles.completionHint}>
                Đã hoàn thành lúc {formatFullDateTime(completedExecution.completedAt)}.
              </span>
            ) : inProgressExecution ? (
              <>
                <span className={styles.completionHint}>
                  Đang thực hiện (bắt đầu {formatFullDateTime(inProgressExecution.startedAt)})
                  {quest.targetValue
                    ? ` · Tiến độ: ${inProgressExecution.progressValue}/${quest.targetValue} ${quest.targetUnit ?? ''}`
                    : ''}
                  {isLiveTask || quest.proofRequirement === 'REQUIRED'
                    ? ' · Yêu cầu minh chứng trước khi hoàn thành'
                    : ''}
                </span>
                {quest.targetValue && (
                  <form
                    onSubmit={handleSaveProgress}
                    style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}
                  >
                    <input
                      type="number"
                      min={0}
                      step="any"
                      className={styles.input}
                      style={{ width: 92, padding: '4px 8px' }}
                      placeholder={String(quest.targetValue)}
                      value={progressInput}
                      onChange={(e) => setProgressInput(e.target.value)}
                      aria-label="Cập nhật tiến độ"
                      data-testid="detail-progress-input"
                    />
                    <Button type="submit" variant="ghost" size="sm" disabled={execBusy}>
                      Cập nhật
                    </Button>
                  </form>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={execBusy}
                  onClick={() => void handleAbandonExecution()}
                  data-testid="detail-abandon-execution-btn"
                >
                  <XCircle size={13} aria-hidden="true" /> Từ bỏ
                </Button>
              </>
            ) : plannedExecution ? (
              <>
                <span className={styles.completionHint}>
                  Đã lên kế hoạch thực hiện — nhấn &ldquo;Bắt đầu&rdquo; ở trên hoặc bỏ qua.
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={execBusy}
                  onClick={() => void handleSkipExecution()}
                  data-testid="detail-skip-execution-btn"
                >
                  <SkipForward size={13} aria-hidden="true" /> Bỏ qua
                </Button>
              </>
            ) : (
              <span className={styles.completionHint}>
                Nhấn &ldquo;Bắt đầu&rdquo; để khởi tạo phiên thực hiện thật trên máy chủ.
                {isLiveTask || quest.proofRequirement === 'REQUIRED'
                  ? ' (Nhiệm vụ này yêu cầu minh chứng khi hoàn thành.)'
                  : ''}
              </span>
            )}
          </div>
        )}
      </Card>

      {/* 3. Evidence Upload Section (hidden once live Task is completed so completed-proof-card is the single proof display) */}
      {!(isLiveTask && isTaskCompleted) && (
        <div ref={evidenceCardRef}>
          <Card>
            {isLiveTask ? (
              <div data-testid="task-evidence-boundary">
                <h2 className={styles.sectionHeading}>Ảnh minh chứng bắt buộc</h2>
                {storedPhoto && !replacingProof && (
                  <div className={styles.completedProof}>
                    <div className={styles.completedProofHead}>
                      <Camera size={16} aria-hidden="true" />
                      <div>
                        <strong role="status">Đã lưu ảnh minh chứng.</strong>
                        <span>
                          {needsSimilarAck
                            ? 'Vui lòng xác nhận cảnh báo bên dưới hoặc chọn ảnh mới trước khi Hoàn thành.'
                            : 'Nhấn "Hoàn thành" ở trên để hoàn tất nhiệm vụ.'}
                        </span>
                      </div>
                    </div>
                    <SavedProofPhoto pointer={storedPhoto} className={styles.completedProofImage} />
                    {needsSimilarAck && activeProofIntegrity && (
                      <div role="status" className={styles.proofIntegrityWarnCard} data-testid="proof-similar-warning">
                        <div className={styles.proofIntegrityHead}>
                          <AlertTriangle size={16} aria-hidden="true" />
                          <div>
                            <strong className={styles.proofIntegrityTitle}>Ảnh minh chứng có vẻ tương đồng</strong>
                            <p className={styles.proofIntegrityDesc}>
                              Ảnh này khá giống một ảnh bạn đã nộp trước đó. Hãy kiểm tra lại hoặc chọn ảnh mới.
                            </p>
                            {formatMatchedReferenceText(activeProofIntegrity.matchedReference) && (
                              <p className={styles.proofIntegrityMeta}>
                                {formatMatchedReferenceText(activeProofIntegrity.matchedReference)}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className={styles.proofIntegrityActions}>
                          <button
                            type="button"
                            className={styles.proofPhotoAction}
                            data-testid="proof-similar-choose-other-btn"
                            onClick={() => {
                              setReplacingProof(true)
                              setSimilarAcknowledged(false)
                            }}
                          >
                            Chọn ảnh khác
                          </button>
                          <button
                            type="button"
                            className={styles.proofPhotoAction}
                            data-testid="proof-similar-continue-btn"
                            onClick={() => setSimilarAcknowledged(true)}
                          >
                            Tiếp tục nếu đây là ảnh mới
                          </button>
                        </div>
                      </div>
                    )}
                    {!needsSimilarAck && inProgressExecution && (
                      <div className={styles.proofIntegrityActions}>
                        <button
                          type="button"
                          className={styles.proofPhotoAction}
                          data-testid="proof-replace-saved-btn"
                          onClick={() => {
                            setReplacingProof(true)
                            setSimilarAcknowledged(false)
                          }}
                        >
                          Chọn ảnh khác
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {inProgressExecution && (!storedPhoto || replacingProof) ? (
                  <ProofPhotoForm key={`${inProgressExecution.id}-${replacingProof ? 'replace' : 'new'}`} label="Lưu ảnh minh chứng" onSubmitPhoto={async (file) => {
                    const uploaded = await mediaApi.uploadProof(inProgressExecution.id, file)
                    setUploadedIntegrity(uploaded.integrity ?? null)
                    setSimilarAcknowledged(false)
                    setReplacingProof(false)
                    const confirmed = await photosQuery.refetch()
                    if (!confirmed.data?.some((photo) => photo.url)) throw new Error('Proof confirmation failed')
                  }} />
                ) : !executionIdForPhoto ? (
                  <p className={styles.completionHint}>Nhấn &ldquo;Bắt đầu&rdquo; ở trên để chọn và lưu ảnh minh chứng.</p>
                ) : null}
              </div>
            ) : <TaskEvidenceSection
              proofRequirement={quest.proofRequirement}
              isCompleted={isTaskCompleted}
              previewOnly={isLiveTask}
              onEvidenceSubmitted={isLiveTask ? undefined : ({ submittedAtIso, preview }) => {
                setEvidenceCompletedAt(submittedAtIso)
                setCompletedEvidencePreview(preview)
              }}
              onOpenShareCompleted={() => {
                setSocialSheetTab('completed')
                setSocialSheetOpen(true)
              }}
            />}
          </Card>
        </div>
      )}

      {/* 4. Task Scheduling (Live QuestSchedule API — separate from dueAt deadline) */}
      {isAuthenticated && quest.status === 'ACTIVE' && (
        <Card>
          <h2 className={styles.sectionHeading} style={{ marginBottom: 8 }}>
            Lịch thực hiện (Schedule)
          </h2>
          <p className={styles.itemMeta} style={{ marginBottom: 10 }}>
            Lịch thực hiện tách biệt với hạn chót (deadline) và sẽ hiển thị trong mục Hôm nay.
          </p>

          {schedules.length > 0 && (
            <div style={{ display: 'grid', gap: 8, marginBottom: 12 }} data-testid="task-schedule-list">
              {schedules.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'rgba(242, 107, 58, 0.06)'
                  }}
                >
                  <span style={{ fontSize: 13 }}>
                    <strong>{s.scheduleType === 'RECURRING' ? 'Lặp lại' : 'Một lần'}</strong> ·{' '}
                    {formatFullDateTime(s.startAt)} ({s.timezone})
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={scheduleMut.deactivateSchedule.isPending}
                    onClick={() =>
                      void runLiveAction(() => scheduleMut.deactivateSchedule.mutateAsync(s.id))
                    }
                    data-testid={`schedule-deactivate-${s.id}`}
                  >
                    Tắt lịch
                  </Button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleCreateSchedule}
            style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}
            data-testid="task-schedule-form"
          >
            <select
              className={styles.select}
              style={{ width: 'auto', minWidth: 120 }}
              value={schedType}
              onChange={(e) => setSchedType(e.target.value as 'ONE_TIME' | 'RECURRING')}
              aria-label="Loại lịch thực hiện"
              data-testid="schedule-type-select"
            >
              <option value="ONE_TIME">Một lần</option>
              <option value="RECURRING">Lặp lại</option>
            </select>
            {schedType === 'RECURRING' && (
              <select
                className={styles.select}
                style={{ width: 'auto', minWidth: 110 }}
                value={schedFreq}
                onChange={(e) => setSchedFreq(e.target.value as 'DAILY' | 'WEEKLY')}
                aria-label="Tần suất lặp"
              >
                <option value="DAILY">Hàng ngày</option>
                <option value="WEEKLY">Hàng tuần</option>
              </select>
            )}
            <input
              type="datetime-local"
              className={styles.input}
              style={{ width: 'auto' }}
              value={schedStartLocal}
              onChange={(e) => setSchedStartLocal(e.target.value)}
              aria-label="Thời điểm bắt đầu lịch"
              data-testid="schedule-start-input"
            />
            <Button
              type="submit"
              variant="subtle"
              size="sm"
              disabled={scheduleMut.createSchedule.isPending}
              data-testid="schedule-add-btn"
            >
              <Plus size={13} aria-hidden="true" /> Đặt lịch
            </Button>
          </form>
        </Card>
      )}

      {/* 5. Relationships & Metadata (Neutral, restrained text/icons — no rainbow pills) */}
      <Card>
        <h2 className={styles.sectionHeading} style={{ marginBottom: 10 }}>
          Liên kết &amp; Thông tin
        </h2>
        <dl className={styles.metaDefinitionList} data-testid="detail-metadata-section">
          <div className={styles.metaRow}>
            <dt className={styles.metaTerm}>
              <FolderKanban size={13} aria-hidden="true" /> Hành trình (Quest / Goal)
            </dt>
            <dd className={styles.metaVal}>
              {linkedGoal ? (
                <Link
                  to={`/work/quests/${linkedGoal.id}`}
                  className={styles.inlineLink}
                  data-testid="task-parent-quest-link"
                >
                  {linkedGoal.title}
                </Link>
              ) : (
                'Không gắn hành trình'
              )}
            </dd>
          </div>

          <div className={styles.metaRow}>
            <dt className={styles.metaTerm}>
              <MilestoneIcon size={13} aria-hidden="true" /> Cột mốc
            </dt>
            <dd className={styles.metaVal}>
              {linkedMilestone
                ? `#${linkedMilestone.position} ${linkedMilestone.title}`
                : quest.milestoneId
                  ? 'Đang tải cột mốc...'
                  : 'Không gắn cột mốc'}
            </dd>
          </div>

          <div className={styles.metaRow}>
            <dt className={styles.metaTerm}>
              <Tag size={13} aria-hidden="true" /> Phân loại
            </dt>
            <dd className={styles.metaVal}>{typeMeta.label}</dd>
          </div>

          <div className={styles.metaRow}>
            <dt className={styles.metaTerm}>
              <Flag size={13} aria-hidden="true" /> Mức ưu tiên
            </dt>
            <dd className={styles.metaVal}>{priorityMeta.label}</dd>
          </div>

          <div className={styles.metaRow}>
            <dt className={styles.metaTerm}>
              <Timer size={13} aria-hidden="true" /> Thời lượng ước tính
            </dt>
            <dd className={styles.metaVal}>
              {estMinutes ? `${estMinutes} phút` : 'Chưa đặt thời lượng'}
            </dd>
          </div>

          <div className={styles.metaRow}>
            <dt className={styles.metaTerm}>
              <Sparkles size={13} aria-hidden="true" /> Phần thưởng dự kiến
            </dt>
            <dd className={styles.metaVal}>
              +{quest.xpReward} XP · +{quest.coinReward}{' '}
              <Coins size={12} style={{ display: 'inline', verticalAlign: '-1px' }} aria-hidden="true" />{' '}
              <span className={styles.quietInlineNote}>(chỉ đọc)</span>
            </dd>
          </div>
        </dl>

        {/* 6. Activity Information (Verified timestamps only — no fabricated timeline) */}
        <div className={styles.activityFooter} style={{ marginTop: 12 }}>
          <span>
            <Clock size={12} style={{ display: 'inline', verticalAlign: '-2px' }} /> Tạo lúc:{' '}
            {formatFullDateTime(quest.createdAt)}
          </span>
          <span>Cập nhật: {formatFullDateTime(quest.updatedAt)}</span>
        </div>
      </Card>

      {/* Full Edit Sheet */}
      <Sheet open={editOpen} title="Chỉnh sửa nhiệm vụ" onClose={() => setEditOpen(false)}>
        <form className={styles.form} onSubmit={submitEdit}>
          <div className={styles.field}>
            <label htmlFor="detail-q-title" className={styles.label}>
              Tên nhiệm vụ (3–100 ký tự)
            </label>
            <input
              id="detail-q-title"
              className={styles.input}
              value={qTitle}
              onChange={(e) => setQTitle(e.target.value)}
              maxLength={100}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="detail-q-desc" className={styles.label}>
              Mô tả chi tiết
            </label>
            <textarea
              id="detail-q-desc"
              className={styles.textarea}
              value={qDesc}
              onChange={(e) => setQDesc(e.target.value)}
              maxLength={500}
            />
          </div>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label htmlFor="detail-q-start" className={styles.label}>
                Thời gian bắt đầu
              </label>
              <input
                id="detail-q-start"
                type="datetime-local"
                className={styles.input}
                value={qStartLocal}
                onChange={(e) => setQStartLocal(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="detail-q-due" className={styles.label}>
                Hạn hoàn thành
              </label>
              <input
                id="detail-q-due"
                type="datetime-local"
                className={styles.input}
                value={qDueLocal}
                onChange={(e) => setQDueLocal(e.target.value)}
              />
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label htmlFor="detail-q-type" className={styles.label}>
                Phân loại (Category)
              </label>
              <select
                id="detail-q-type"
                className={styles.select}
                value={qType}
                onChange={(e) => setQType(e.target.value as QuestType)}
              >
                {TASK_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="detail-q-priority" className={styles.label}>
                Mức ưu tiên
              </label>
              <select
                id="detail-q-priority"
                className={styles.select}
                value={qPriority}
                onChange={(e) => setQPriority(Number(e.target.value))}
              >
                <option value={1}>Ưu tiên cao</option>
                <option value={2}>Trung bình</option>
                <option value={3}>Nhẹ nhàng</option>
              </select>
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label htmlFor="detail-q-goal" className={styles.label}>
                Gắn hành trình (Quest)
              </label>
              <select
                id="detail-q-goal"
                className={styles.select}
                value={qGoalId}
                onChange={(e) => {
                  setQGoalId(e.target.value)
                  setQMilestoneId('')
                }}
              >
                <option value="">Không gắn hành trình</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="detail-q-milestone" className={styles.label}>
                Gắn cột mốc
              </label>
              <select
                id="detail-q-milestone"
                className={styles.select}
                value={qMilestoneId}
                onChange={(e) => setQMilestoneId(e.target.value)}
                disabled={!qGoalId}
              >
                <option value="">Không gắn cột mốc</option>
                {(formMilestonesQuery.data ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    #{m.position} {m.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {isLiveTask ? <p>Ảnh minh chứng bắt buộc khi hoàn thành.</p> : <div className={styles.field}>
            <label htmlFor="detail-q-proof" className={styles.label}>
              Yêu cầu minh chứng
            </label>
            <select
              id="detail-q-proof"
              className={styles.select}
              value={qProof}
              onChange={(e) => setQProof(e.target.value as ProofRequirement)}
            >
              <option value="NONE">Không cần minh chứng</option>
              <option value="OPTIONAL">Tùy chọn</option>
              <option value="REQUIRED">Bắt buộc</option>
            </select>
          </div>}
          <div className={styles.btnGroup} style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="accent" disabled={questMut.updateQuest.isPending}>
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Sheet>
    </div>
  )
}
