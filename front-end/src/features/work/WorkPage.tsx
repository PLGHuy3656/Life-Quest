import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Users,
  X
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { QUEST_TYPE_META } from '@/components/ui/questIconMeta'
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { useTodayQuery } from '@/hooks/useDashboardData'
import {
  useExecutionMutations,
  useQuestMutations,
  useTaskExecutionsQuery,
  useWorkGoalsQuery,
  useWorkQuestsQuery
} from '@/hooks/useWorkData'
import { useAuthStore } from '@/stores/authStore'
import type { Goal, Quest } from '@/types/domain'
import { collaborationApi, type WorkHubCollaborationDto } from '@/services/api/collaborationApi'
import { FoxPawPinButton } from './FoxPawPinButton'
import { WorkHubSwitcher } from './WorkHubSwitcher'
import {
  classifyTaskTimeState,
  filterQuestsByBucket,
  formatDueLabel,
  formatStartLabel,
  getPriorityMeta,
  groupTasksActionFirst,
  mergeCompletedFromExecutions,
  sortQuests,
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

interface TaskCollabBadgeMeta {
  id: string
  partnerNames: string
  totalCompletedCount: number
  myRole: string
}

interface TaskCardRowProps {
  quest: Quest
  linkedGoal: Goal | null
  collabInfo?: TaskCollabBadgeMeta | null
  nowMs: number
  onOpenDetail: (questId: string) => void
  onTogglePin: (quest: Quest) => void
  pinDisabled?: boolean
  isAuthenticated?: boolean
  onCompleteTask?: (quest: Quest) => void
  completeDisabled?: boolean
}

function TaskCardRow({
  quest,
  linkedGoal,
  collabInfo = null,
  nowMs,
  onOpenDetail,
  onTogglePin,
  pinDisabled = false,
  isAuthenticated = false,
  onCompleteTask,
  completeDisabled = false
}: TaskCardRowProps) {
  const typeMeta = QUEST_TYPE_META[quest.type]
  const TypeIcon = typeMeta.Icon
  const timeState = classifyTaskTimeState(quest, nowMs)
  const startLabel = formatStartLabel(quest.startAt, nowMs)
  const dueLabel = formatDueLabel(quest.dueAt, nowMs)
  const priorityMeta = getPriorityMeta(quest.priority)

  const isUrgent = timeState === 'overdue' || timeState === 'due_soon'
  const isStartingSoon = timeState === 'starting_soon'
  const isCompleted = Boolean(quest.completedAt)
  const canQuickComplete = Boolean(isAuthenticated && quest.status === 'ACTIVE' && !isCompleted && onCompleteTask)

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
              : canQuickComplete
                ? 'Đánh dấu hoàn thành nhiệm vụ'
                : 'Đăng nhập để ghi nhận hoàn thành nhiệm vụ'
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
          {startLabel && (
            <span className={`${styles.timeCue} ${isStartingSoon ? styles.timeCueAccent : ''}`}>
              <Clock size={11} aria-hidden="true" />
              {startLabel}
            </span>
          )}
          {startLabel && (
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
          <span>{typeMeta.label}</span>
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
          {collabInfo && (
            <>
              <span aria-hidden="true">·</span>
              <span
                data-testid="task-collab-badge"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: '#ecfdf5',
                  color: '#0f766e',
                  fontSize: 11,
                  fontWeight: 700
                }}
              >
                <Users size={11} aria-hidden="true" />
                Đồng hành · {collabInfo.partnerNames} · {collabInfo.totalCompletedCount} lượt chung
              </span>
            </>
          )}
        </div>
      </button>

      <div className={styles.taskActions}>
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
  const navigate = useNavigate()
  const [actionError, setActionError] = useState<string | null>(null)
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

  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const isLiveTask = useAuthStore((s) => Boolean(s.accessToken.trim()) && s.accessToken !== 'mock-local-session-token')
  const currentUserId = useAuthStore((s) => s.user?.id ?? null)
  const [completingQuestId, setCompletingQuestId] = useState<string | null>(null)
  const [hub, setHub] = useState<WorkHubCollaborationDto | null>(null)
  const [collabBusyId, setCollabBusyId] = useState<string | null>(null)

  const loadTaskCollabHub = useCallback(async () => {
    if (!isLiveTask) {
      setHub(null)
      return
    }
    try {
      const data = await collaborationApi.getHub()
      if (data && Array.isArray(data.collaborations)) {
        setHub(data)
      }
    } catch {
      // Ignore if endpoint is unavailable
    }
  }, [isLiveTask])

  useEffect(() => {
    void loadTaskCollabHub()
  }, [loadTaskCollabHub])

  const excludedNonTaskQuestIds = useMemo(() => {
    const set = new Set<string>(hub?.excludedFromPersonalTasksQuestIds ?? [])
    for (const c of hub?.collaborations ?? []) {
      if (c.activityKind === 'HABIT' && c.myParticipantQuestId && c.myRole !== 'OWNER') {
        set.add(c.myParticipantQuestId)
      }
    }
    return set
  }, [hub])

  const taskCollabByQuestId = useMemo(() => {
    const map = new Map<string, TaskCollabBadgeMeta>()
    for (const c of hub?.collaborations ?? []) {
      if (c.activityKind !== 'TASK') continue
      if (c.myStatus !== 'ACCEPTED' && c.myRole !== 'OWNER') continue
      const targetId = c.myParticipantQuestId || (c.ownerId === currentUserId ? c.sourceQuestId : null)
      if (!targetId) continue
      const partners = c.participants
        .filter((p) => p.userId !== currentUserId)
        .map((p) => p.displayName)
      map.set(targetId, {
        id: c.id,
        partnerNames: partners.length > 0 ? partners.join(', ') : 'Bạn bè',
        totalCompletedCount: c.totalCompletedCount,
        myRole: c.myRole
      })
    }
    return map
  }, [hub, currentUserId])

  const pendingTaskCollabs = useMemo(
    () => (hub?.collaborations ?? []).filter((c) => c.activityKind === 'TASK' && c.canRespond),
    [hub]
  )
  const executionsQuery = useTaskExecutionsQuery()
  const executions = useMemo(
    () => (Array.isArray(executionsQuery.data) ? executionsQuery.data : []),
    [executionsQuery.data]
  )
  const todayQuery = useTodayQuery()
  const recurringQuestIds = useMemo(() => {
    const schedules = todayQuery.data?.data?.schedules ?? []
    const set = new Set<string>()
    for (const s of schedules) {
      if (s.scheduleType === 'RECURRING') set.add(s.questId)
    }
    return set
  }, [todayQuery.data?.data?.schedules])

  const goalsQuery = useWorkGoalsQuery()
  const goals = useMemo(() => goalsQuery.data ?? [], [goalsQuery.data])

  // Primary action-first feed always reads ACTIVE quests (excluding Challenge / GroupQuest / Habit-only participant copies)
  const activeQuestsQuery = useWorkQuestsQuery({ status: 'ACTIVE' })
  const activeQuests = useMemo(
    () =>
      mergeCompletedFromExecutions(activeQuestsQuery.data ?? [], executions, { recurringQuestIds }).filter(
        (q) => !excludedNonTaskQuestIds.has(q.id)
      ),
    [activeQuestsQuery.data, executions, recurringQuestIds, excludedNonTaskQuestIds]
  )

  // Filtered query (switches to ARCHIVED only when requested)
  const apiStatus = bucket === 'archived' ? 'ARCHIVED' : 'ACTIVE'
  const filteredQuestsQuery = useWorkQuestsQuery({
    status: apiStatus,
    goalId: filterGoalId || undefined,
    search: questSearch.trim() || undefined
  })
  const filteredRaw = useMemo(
    () =>
      mergeCompletedFromExecutions(filteredQuestsQuery.data ?? [], executions, {
        recurringQuestIds
      }).filter((q) => !excludedNonTaskQuestIds.has(q.id)),
    [executions, filteredQuestsQuery.data, recurringQuestIds, excludedNonTaskQuestIds]
  )

  const goalMap = useMemo(() => {
    const map = new Map<string, Goal>()
    for (const g of goals) map.set(g.id, g)
    for (const q of activeQuests) {
      if (q.goalId && q.goalTitle && !map.has(q.goalId)) {
        map.set(q.goalId, {
          id: q.goalId,
          userId: q.userId,
          title: q.goalTitle,
          description: null,
          startDate: q.createdAt,
          dueDate: q.dueAt ?? q.createdAt,
          status: 'ACTIVE',
          createdAt: q.createdAt,
          updatedAt: q.updatedAt
        })
      }
    }
    return map
  }, [goals, activeQuests])

  const nowMs = Date.now()
  const actionGroups = useMemo(
    () => groupTasksActionFirst(activeQuests, nowMs),
    [activeQuests, nowMs]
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
    if (!isAuthenticated || completingQuestId) return
    if (isLiveTask || q.proofRequirement === 'REQUIRED' || q.targetValue) {
      navigate(`/work/tasks/${encodeURIComponent(q.id)}`)
      return
    }
    setActionError(null)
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
      await execMut.completeExecution.mutateAsync(target.id)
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

  const upcomingAndUnscheduled = [...actionGroups.upcoming, ...actionGroups.unscheduled]
  const activeBucketLabel = FILTER_OPTIONS.find((o) => o.key === bucket)?.label ?? 'Tất cả'

  const handleRespondTaskCollab = async (collabId: string, accept: boolean) => {
    setCollabBusyId(collabId)
    setActionError(null)
    try {
      await collaborationApi.respondCollaboration(collabId, accept)
      await Promise.all([loadTaskCollabHub(), activeQuestsQuery.refetch(), filteredQuestsQuery.refetch()])
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể phản hồi lời mời đồng hành.')
    } finally {
      setCollabBusyId(null)
    }
  }

  return (
    <div className={styles.stack} data-testid="work-task-page">
      <WorkHubSwitcher />

      {pendingTaskCollabs.length > 0 && (
        <section
          data-testid="work-task-pending-collabs"
          aria-label="Lời mời đồng hành nhiệm vụ"
          style={{
            marginBottom: 14,
            padding: '12px 14px',
            borderRadius: 16,
            border: '1px solid #d5e8e2',
            background: '#f5fbf8',
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 800, color: '#0f766e' }}>
            <Users size={15} aria-hidden="true" />
            <span>Lời mời đồng hành Task ({pendingTaskCollabs.length})</span>
          </div>
          {pendingTaskCollabs.map((col) => {
            const inviter = col.participants.find((p) => p.role === 'OWNER')?.displayName || 'Bạn bè'
            return (
              <div
                key={col.id}
                data-testid="work-task-pending-collab-card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: '#ffffff',
                  border: '1px solid #e3eee9'
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a' }}>{col.title}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {inviter} mời bạn cùng hoàn thành nhiệm vụ này
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    disabled={collabBusyId !== null}
                    data-testid="work-collab-accept"
                    onClick={() => void handleRespondTaskCollab(col.id, true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '6px 12px',
                      borderRadius: 999,
                      border: 'none',
                      background: '#168c78',
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Check size={13} aria-hidden="true" /> Chấp nhận
                  </button>
                  <button
                    type="button"
                    disabled={collabBusyId !== null}
                    data-testid="work-collab-reject"
                    onClick={() => void handleRespondTaskCollab(col.id, false)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '6px 10px',
                      borderRadius: 999,
                      border: '1px solid #d5cab8',
                      background: '#fff',
                      color: '#667085',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <X size={13} aria-hidden="true" /> Từ chối
                  </button>
                </div>
              </div>
            )
          })}
        </section>
      )}

      {actionError && (
        <div className={styles.errorBox} role="alert">
          {actionError}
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
                  collabInfo={taskCollabByQuestId.get(q.id) ?? null}
                  nowMs={nowMs}
                  onOpenDetail={handleOpenDetail}
                  onTogglePin={handleTogglePin}
                  pinDisabled={pinBusy}
                  isAuthenticated={isAuthenticated}
                  onCompleteTask={(target) => void handleCompleteTask(target)}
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
          {/* Urgent / Overdue / Due Soon / Starting Soon */}
          {actionGroups.urgent.length > 0 && (
            <section className={styles.taskSection} aria-label="Cần chú ý ngay" data-testid="section-urgent">
              <div className={styles.sectionHeaderRow}>
                <h2 className={`${styles.sectionTitle} ${styles.sectionTitleUrgent}`}>
                  <AlertCircle size={14} aria-hidden="true" />
                  Cần chú ý ngay
                </h2>
                <span className={styles.sectionCount}>{actionGroups.urgent.length}</span>
              </div>
              <div className={styles.taskList}>
                {actionGroups.urgent.map((q) => (
                  <TaskCardRow
                    key={q.id}
                    quest={q}
                    linkedGoal={q.goalId ? (goalMap.get(q.goalId) ?? null) : null}
                    collabInfo={taskCollabByQuestId.get(q.id) ?? null}
                    nowMs={nowMs}
                    onOpenDetail={handleOpenDetail}
                    onTogglePin={handleTogglePin}
                    pinDisabled={pinBusy}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Today's Tasks in Chronological Order */}
          <section className={styles.taskSection} aria-label="Hôm nay" data-testid="section-today">
            <div className={styles.sectionHeaderRow}>
              <h2 className={styles.sectionTitle}>
                <Clock size={14} aria-hidden="true" />
                Hôm nay
              </h2>
              <span className={styles.sectionCount}>{actionGroups.today.length}</span>
            </div>
            {actionGroups.today.length === 0 ? (
              <p className={styles.quietEmptyLine}>
                Không còn đầu việc nào khác trong hôm nay.
              </p>
            ) : (
              <div className={styles.taskList}>
                {actionGroups.today.map((q) => (
                  <TaskCardRow
                    key={q.id}
                    quest={q}
                    linkedGoal={q.goalId ? (goalMap.get(q.goalId) ?? null) : null}
                    collabInfo={taskCollabByQuestId.get(q.id) ?? null}
                    nowMs={nowMs}
                    onOpenDetail={handleOpenDetail}
                    onTogglePin={handleTogglePin}
                    pinDisabled={pinBusy}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Upcoming & Unscheduled Tasks */}
          {upcomingAndUnscheduled.length > 0 && (
            <section className={styles.taskSection} aria-label="Sắp tới" data-testid="section-upcoming">
              <div className={styles.sectionHeaderRow}>
                <h2 className={styles.sectionTitle}>
                  <Calendar size={14} aria-hidden="true" />
                  Sắp tới &amp; Chưa đặt lịch
                </h2>
                <span className={styles.sectionCount}>{upcomingAndUnscheduled.length}</span>
              </div>
              <div className={styles.taskList}>
                {upcomingAndUnscheduled.map((q) => (
                  <TaskCardRow
                    key={q.id}
                    quest={q}
                    linkedGoal={q.goalId ? (goalMap.get(q.goalId) ?? null) : null}
                    collabInfo={taskCollabByQuestId.get(q.id) ?? null}
                    nowMs={nowMs}
                    onOpenDetail={handleOpenDetail}
                    onTogglePin={handleTogglePin}
                    pinDisabled={pinBusy}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Sticky Glass Search & Filter Dock (Controls ONLY — results always render cleanly above) */}
      <section
        id="task-advanced-search"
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
    </div>
  )
}
