import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  Check,
  RotateCcw,
  Search,
  SlidersHorizontal,
  User,
  Users,
  X
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import {
  useTaskExecutionsQuery,
  useWorkGoalsQuery,
  useWorkQuestsQuery
} from '@/hooks/useWorkData'
import { collaborationApi, type WorkHubCollaborationDto } from '@/services/api/collaborationApi'
import { useAuthStore } from '@/stores/authStore'
import type { Goal, Quest } from '@/types/domain'
import { mergeCompletedFromExecutions } from './taskUtils'
import { pickQuestArtTheme, QuestCoverArt } from './QuestCoverArt'
import {
  classifyQuestTimingState,
  COLLAB_PREVIEW_QUESTS,
  computeQuestProgress,
  formatQuestRemaining,
  formatShortDateVi,
  getQuestTimingLabel,
  type CollaborativeQuestPreview
} from './questUtils'
import { WorkHubSwitcher } from './WorkHubSwitcher'
import styles from './WorkPage.module.css'

type QuestListFilter =
  | 'all'
  | 'mine'
  | 'shared'
  | 'invitations'
  | 'active'
  | 'completed'
  | 'archived'

const QUEST_FILTERS: { key: QuestListFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'mine', label: 'Của tôi' },
  { key: 'shared', label: 'Cộng tác' },
  { key: 'invitations', label: 'Lời mời' },
  { key: 'active', label: 'Đang thực hiện' },
  { key: 'completed', label: 'Hoàn thành' },
  { key: 'archived', label: 'Lưu trữ' }
]

type LiveSharedQuest = WorkHubCollaborationDto['groupQuests'][number]

interface QuestListItem {
  goal: Goal
  tasks: Quest[]
  collab: CollaborativeQuestPreview | null
  liveShared?: LiveSharedQuest | null
}

const AVATAR_TONES = ['#168c78', '#f26b3a', '#16324a', '#9a4d12', '#0f766e']
function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'LQ'
}

function QuestJourneyCard({
  item,
  onOpen,
  onRespondLiveInvite,
  busyId
}: {
  item: QuestListItem
  onOpen: (questId: string) => void
  onRespondLiveInvite?: (groupQuestId: string, accept: boolean) => void
  busyId?: string | null
}) {
  const { goal, tasks, collab, liveShared = null } = item
  const isShared = Boolean(collab || liveShared)
  const isPendingLiveInvite = Boolean(liveShared?.canRespond)
  const progress = computeQuestProgress(tasks)
  const timingState = classifyQuestTimingState(goal)
  const remaining =
    goal.status === 'COMPLETED' || goal.status === 'ARCHIVED'
      ? null
      : formatQuestRemaining(goal.dueDate)
  const isUrgent = timingState === 'overdue'
  const isSoon = timingState === 'due_soon'
  const artTheme = pickQuestArtTheme(goal.id, goal.title, isShared)

  const handleCardOpen = () => {
    if (isPendingLiveInvite) return
    onOpen(goal.id)
  }

  return (
    <article
      className={styles.questHeroCard}
      data-testid="quest-journey-card"
      data-quest-mode={
        liveShared
          ? liveShared.conversationType === 'GROUP'
            ? 'live-group-quest'
            : 'live-quest-collab'
          : collab
            ? 'collaborative'
            : 'personal'
      }
      data-goal-id={goal.id}
      onClick={handleCardOpen}
    >
      {/* Large Scenic Visual Banner */}
      <div className={styles.questHeroBanner}>
        <QuestCoverArt theme={artTheme} />
        <div className={styles.questHeroScrim} aria-hidden="true" />

        <div className={styles.questHeroOverlayTop}>
          <span className={styles.questHeroModePill}>
            {liveShared ? (
              <>
                <Users size={12} aria-hidden="true" />
                {liveShared.canRespond
                  ? liveShared.conversationType === 'GROUP'
                    ? 'Lời mời Quest nhóm'
                    : 'Lời mời Đồng hành Quest'
                  : liveShared.conversationType === 'GROUP'
                    ? 'Quest nhóm hợp tác'
                    : 'Đồng hành Quest'}
              </>
            ) : collab ? (
              <>
                <Users size={12} aria-hidden="true" />
                {collab.isInvitationToMe ? 'Lời mời (Xem trước)' : 'Cộng tác (Xem trước)'}
              </>
            ) : (
              <>
                <User size={12} aria-hidden="true" /> Cá nhân
              </>
            )}
          </span>

          {liveShared ? (
            <div className={styles.avatarStack} aria-label={`${liveShared.participants.length} thành viên`}>
              {liveShared.participants.slice(0, 3).map((m, idx) => (
                <span
                  key={m.userId}
                  className={styles.avatarStackItem}
                  style={{ background: AVATAR_TONES[idx % AVATAR_TONES.length] }}
                  title={`${m.displayName} (${m.status})`}
                >
                  {initialsOf(m.displayName)}
                </span>
              ))}
              {liveShared.participants.length > 3 && (
                <span className={styles.avatarStackMore}>+{liveShared.participants.length - 3}</span>
              )}
            </div>
          ) : collab ? (
            <div className={styles.avatarStack} aria-label={`${collab.members.length} thành viên`}>
              {collab.members.slice(0, 3).map((m) => (
                <span
                  key={m.id}
                  className={styles.avatarStackItem}
                  style={{ background: m.accentColor }}
                  title={`${m.displayName} (${m.status})`}
                >
                  {m.initials}
                </span>
              ))}
              {collab.members.length > 3 && (
                <span className={styles.avatarStackMore}>+{collab.members.length - 3}</span>
              )}
            </div>
          ) : null}
        </div>

        <div className={styles.questHeroOverlayBottom}>
          <span className={styles.questHeroStatusPill}>{getQuestTimingLabel(timingState)}</span>
        </div>
      </div>

      {/* Spacious Card Body */}
      <div className={styles.questHeroBody}>
        <div className={styles.questHeroTitleRow}>
          <button
            type="button"
            className={styles.questHeroTitleBtn}
            onClick={(e) => {
              e.stopPropagation()
              handleCardOpen()
            }}
            data-testid={`quest-open-${goal.id}`}
          >
            {goal.title}
          </button>

          {!isPendingLiveInvite && (
            <span className={styles.questHeroOpenPill} aria-hidden="true">
              Mở hành trình <ArrowRight size={13} />
            </span>
          )}
        </div>

        {goal.description && <p className={styles.questHeroDesc}>{goal.description}</p>}

        <div className={styles.questQuietMetaRow}>
          <span>
            Chủ hành trình:{' '}
            {liveShared
              ? liveShared.myRole === 'OWNER'
                ? 'Bạn'
                : liveShared.ownerDisplayName || 'Thành viên'
              : collab
                ? collab.ownerName
                : 'Bạn'}
          </span>
          {liveShared && (
            <>
              <span aria-hidden="true">·</span>
              <span>{liveShared.milestoneCount ?? 0} chặng</span>
              <span aria-hidden="true">·</span>
              <span>
                {liveShared.participants.map((p) => p.displayName).join(', ')}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className={isUrgent ? styles.textDanger : isSoon ? styles.textAccent : ''}>
            <CalendarClock
              size={12}
              style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }}
              aria-hidden="true"
            />
            Hạn {formatShortDateVi(goal.dueDate)}
            {remaining ? ` (${remaining})` : ''}
          </span>
        </div>

        {isPendingLiveInvite && liveShared && onRespondLiveInvite && (
          <div
            style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={busyId !== null}
              data-testid="quest-invite-accept"
              onClick={() => onRespondLiveInvite(liveShared.id, true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '7px 14px',
                borderRadius: 999,
                border: 'none',
                background: '#168c78',
                color: '#fff',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Check size={14} aria-hidden="true" /> Chấp nhận tham gia
            </button>
            <button
              type="button"
              disabled={busyId !== null}
              data-testid="quest-invite-reject"
              onClick={() => onRespondLiveInvite(liveShared.id, false)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '7px 12px',
                borderRadius: 999,
                border: '1px solid #d5cab8',
                background: '#fff',
                color: '#667085',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <X size={14} aria-hidden="true" /> Từ chối
            </button>
          </div>
        )}

        {/* Authoritative Progress Bar */}
        <div className={styles.progressBlock} style={{ marginTop: 6 }}>
          <div className={styles.progressLabelRow}>
            <span className={styles.progressLabel}>
              {liveShared
                ? `Tổng hoàn thành chung: ${liveShared.totalCompletedCount} lượt · Của bạn: ${liveShared.myCompletedCount} lượt`
                : progress.totalCount > 0
                  ? `${progress.completedCount}/${progress.totalCount} nhiệm vụ hoàn thành`
                  : 'Chưa có nhiệm vụ liên kết'}
            </span>
            {!liveShared && (
              <span className={styles.progressPct} style={{ fontSize: 13.5 }}>
                {progress.percent}%
              </span>
            )}
          </div>
          {!liveShared && (
            <div
              className={styles.progressTrack}
              style={{ height: 8 }}
              role="progressbar"
              aria-valuenow={progress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Tiến độ ${goal.title}`}
            >
              <div className={styles.progressFill} style={{ width: `${progress.percent}%` }} />
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

export function QuestsPage() {
  const navigate = useNavigate()
  const isLive = useAuthStore((s) => Boolean(s.accessToken.trim()) && s.accessToken !== 'mock-local-session-token')
  const [filter, setFilter] = useState<QuestListFilter>('all')
  const [search, setSearch] = useState('')
  const [isScrolled, setIsScrolled] = useState(false)
  const [liveGroupQuests, setLiveGroupQuests] = useState<LiveSharedQuest[]>([])
  const [inviteBusyId, setInviteBusyId] = useState<string | null>(null)
  const [inviteError, setInviteError] = useState<string | null>(null)

  const loadLiveSharedQuests = useCallback(async () => {
    if (!isLive) {
      setLiveGroupQuests([])
      return
    }
    try {
      const data = await collaborationApi.getHub()
      if (data && Array.isArray(data.groupQuests)) {
        setLiveGroupQuests(data.groupQuests)
      }
    } catch {
      // Ignore if endpoint is unavailable
    }
  }, [isLive])

  useEffect(() => {
    void loadLiveSharedQuests()
  }, [loadLiveSharedQuests])

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const goalsQuery = useWorkGoalsQuery()
  const goals = useMemo(() => goalsQuery.data ?? [], [goalsQuery.data])
  const tasksQuery = useWorkQuestsQuery({})
  const executionsQuery = useTaskExecutionsQuery()
  const allTasks = useMemo(
    () =>
      mergeCompletedFromExecutions(
        tasksQuery.data ?? [],
        Array.isArray(executionsQuery.data) ? executionsQuery.data : []
      ),
    [executionsQuery.data, tasksQuery.data]
  )

  const allItems = useMemo<QuestListItem[]>(() => {
    const ownedGoalIds = new Set(goals.map((g) => g.id))
    const sharedByGoalId = new Map<string, LiveSharedQuest>()
    for (const gq of liveGroupQuests) {
      if (!sharedByGoalId.has(gq.goalId)) sharedByGoalId.set(gq.goalId, gq)
    }

    const personalItems: QuestListItem[] = goals.map((goal) => ({
      goal,
      tasks: allTasks.filter((t) => t.goalId === goal.id),
      collab: null,
      liveShared: sharedByGoalId.get(goal.id) ?? null
    }))

    if (!isLive) {
      const collabItems: QuestListItem[] = COLLAB_PREVIEW_QUESTS.map((collab) => ({
        goal: collab.goal,
        tasks: collab.previewTasks,
        collab,
        liveShared: null
      }))
      return [...personalItems, ...collabItems]
    }

    // Live mode: render accepted shared Quests, Group Quests, and pending Quest invitations natively!
    const participantSharedItems: QuestListItem[] = liveGroupQuests
      .filter((gq) => !ownedGoalIds.has(gq.goalId) && gq.myStatus !== 'REJECTED')
      .map((gq) => ({
        goal: {
          id: gq.goalId,
          userId: gq.ownerId,
          title: gq.title,
          description: gq.description ?? null,
          status: (gq.goalStatus as Goal['status']) || 'ACTIVE',
          startDate: gq.startDate || gq.updatedAt,
          dueDate: gq.dueDate || gq.updatedAt,
          createdAt: gq.startDate || gq.updatedAt,
          updatedAt: gq.updatedAt
        },
        tasks: gq.myParticipantQuestId
          ? allTasks.filter((t) => t.id === gq.myParticipantQuestId || t.goalId === gq.goalId)
          : [],
        collab: null,
        liveShared: gq
      }))

    return [...personalItems, ...participantSharedItems]
  }, [allTasks, goals, isLive, liveGroupQuests])

  const counts = useMemo(() => {
    const res: Record<QuestListFilter, number> = {
      all: allItems.length,
      mine: 0,
      shared: 0,
      invitations: 0,
      active: 0,
      completed: 0,
      archived: 0
    }
    for (const item of allItems) {
      if (item.liveShared) {
        if (item.liveShared.canRespond) res.invitations += 1
        else res.shared += 1
        if (item.liveShared.myRole === 'OWNER') res.mine += 1
      } else if (!item.collab) {
        res.mine += 1
      } else if (item.collab.isInvitationToMe) {
        res.invitations += 1
      } else {
        res.shared += 1
      }

      if (item.goal.status === 'COMPLETED') res.completed += 1
      else if (item.goal.status === 'ARCHIVED') res.archived += 1
      else res.active += 1
    }
    return res
  }, [allItems])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allItems.filter((item) => {
      if (q) {
        const matchTitle = item.goal.title.toLowerCase().includes(q)
        const matchDesc = (item.goal.description ?? '').toLowerCase().includes(q)
        if (!matchTitle && !matchDesc) return false
      }
      switch (filter) {
        case 'mine':
          return item.liveShared ? item.liveShared.myRole === 'OWNER' : !item.collab
        case 'shared':
          return Boolean(
            (item.liveShared && !item.liveShared.canRespond) ||
              (item.collab && !item.collab.isInvitationToMe)
          )
        case 'invitations':
          return Boolean(item.liveShared?.canRespond || item.collab?.isInvitationToMe)
        case 'active':
          return item.goal.status !== 'COMPLETED' && item.goal.status !== 'ARCHIVED'
        case 'completed':
          return item.goal.status === 'COMPLETED'
        case 'archived':
          return item.goal.status === 'ARCHIVED'
        default:
          return true
      }
    })
  }, [allItems, filter, search])

  const handleRespondLiveInvite = async (groupQuestId: string, accept: boolean) => {
    setInviteBusyId(groupQuestId)
    setInviteError(null)
    try {
      await collaborationApi.respondGroupQuest(groupQuestId, accept)
      await Promise.all([loadLiveSharedQuests(), goalsQuery.refetch(), tasksQuery.refetch()])
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Không thể phản hồi lời mời hành trình.')
    } finally {
      setInviteBusyId(null)
    }
  }

  const hasActiveFilter = filter !== 'all' || search.trim().length > 0

  const personalActive = filteredItems.filter(
    (i) =>
      !i.collab &&
      (!i.liveShared || i.liveShared.myRole === 'OWNER') &&
      i.goal.status !== 'COMPLETED' &&
      i.goal.status !== 'ARCHIVED'
  )
  const sharedOrInvited = filteredItems.filter(
    (i) => Boolean(i.collab) || Boolean(i.liveShared && i.liveShared.myRole !== 'OWNER')
  )
  const completedOrArchived = filteredItems.filter(
    (i) =>
      !i.collab &&
      (!i.liveShared || i.liveShared.myRole === 'OWNER') &&
      (i.goal.status === 'COMPLETED' || i.goal.status === 'ARCHIVED')
  )

  return (
    <div className={styles.stack} data-testid="work-quests-page">
      <WorkHubSwitcher />

      {inviteError && (
        <div className={styles.errorBox} role="alert">
          {inviteError}
        </div>
      )}

      {hasActiveFilter && (
        <div className={styles.sectionHeaderRow}>
          <h2 className={styles.sectionTitle}>
            <SlidersHorizontal size={14} aria-hidden="true" />
            Kết quả lọc ({filteredItems.length})
          </h2>
          <button
            type="button"
            className={styles.resetFilterBtn}
            onClick={() => {
              setFilter('all')
              setSearch('')
            }}
            aria-label="Xóa bộ lọc hành trình"
          >
            <RotateCcw size={12} aria-hidden="true" /> Đặt lại
          </button>
        </div>
      )}

      {goalsQuery.isLoading ? (
        <div className={styles.taskList}>
          <LoadingSkeleton height={116} />
          <LoadingSkeleton height={116} />
        </div>
      ) : goalsQuery.error ? (
        <ErrorBanner error={goalsQuery.error} onRetry={() => goalsQuery.refetch()} />
      ) : filteredItems.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có hành trình phù hợp"
            description="Chọn Quest ở khung Fox đồng hành bên phải để tạo hành trình mới hoặc đặt lại bộ lọc bên dưới."
          />
        </Card>
      ) : hasActiveFilter ? (
        <div className={styles.taskList} data-testid="quest-journey-list">
          {filteredItems.map((item) => (
            <QuestJourneyCard
              key={item.goal.id}
              item={item}
              onOpen={(id) => navigate(`/work/quests/${id}`)}
              onRespondLiveInvite={(gqId, accept) => void handleRespondLiveInvite(gqId, accept)}
              busyId={inviteBusyId}
            />
          ))}
        </div>
      ) : (
        <div className={styles.stack} data-testid="quest-journey-list">
          {/* Active Personal Quests */}
          {personalActive.length > 0 && (
            <section className={styles.taskSection} aria-label="Hành trình đang thực hiện">
              <div className={styles.sectionHeaderRow}>
                <h2 className={styles.sectionTitle}>Hành trình đang thực hiện</h2>
                <span className={styles.quietCountText}>{personalActive.length}</span>
              </div>
              <div className={styles.taskList}>
                {personalActive.map((item) => (
                  <QuestJourneyCard
                    key={item.goal.id}
                    item={item}
                    onOpen={(id) => navigate(`/work/quests/${id}`)}
                    onRespondLiveInvite={(gqId, accept) => void handleRespondLiveInvite(gqId, accept)}
                    busyId={inviteBusyId}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Collaborative & Invited Quests (Live PostgreSQL in live mode; Preview in unauthenticated mode) */}
          {sharedOrInvited.length > 0 && (
            <section
              className={styles.taskSection}
              aria-label="Hành trình cộng tác và lời mời"
              data-testid="quest-shared-section"
            >
              <div className={styles.sectionHeaderRow}>
                <h2 className={styles.sectionTitle}>
                  <Users size={14} aria-hidden="true" />
                  {isLive ? 'Đồng hành & Quest nhóm' : 'Cộng tác & Lời mời'}
                </h2>
                {isLive ? (
                  <span className={styles.quietCountText}>{sharedOrInvited.length}</span>
                ) : (
                  <span className={styles.pendingPill}>COLLAB PREVIEW • PENDING API</span>
                )}
              </div>
              <div className={styles.taskList}>
                {sharedOrInvited.map((item) => (
                  <QuestJourneyCard
                    key={item.goal.id}
                    item={item}
                    onOpen={(id) => navigate(`/work/quests/${id}`)}
                    onRespondLiveInvite={(gqId, accept) => void handleRespondLiveInvite(gqId, accept)}
                    busyId={inviteBusyId}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Completed / Archived Quests */}
          {completedOrArchived.length > 0 && (
            <section className={styles.taskSection} aria-label="Hoàn thành và lưu trữ">
              <div className={styles.sectionHeaderRow}>
                <h2 className={styles.sectionTitle}>Hoàn thành &amp; Lưu trữ</h2>
                <span className={styles.quietCountText}>{completedOrArchived.length}</span>
              </div>
              <div className={styles.taskList}>
                {completedOrArchived.map((item) => (
                  <QuestJourneyCard
                    key={item.goal.id}
                    item={item}
                    onOpen={(id) => navigate(`/work/quests/${id}`)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Sticky Glass Search & Filter Dock */}
      <section
        className={`${styles.toolbarCard} ${styles.stickyGlassToolbar} ${
          isScrolled ? styles.stickyGlassScrolled : ''
        }`.trim()}
        aria-label="Tìm kiếm và lọc hành trình"
        data-testid="quest-filter-dock"
      >
        <div className={styles.sectionHeaderRow}>
          <h2 className={styles.sectionTitle}>
            <SlidersHorizontal size={14} aria-hidden="true" />
            Tìm kiếm &amp; Lọc hành trình
          </h2>
          <span className={styles.quietCountText}>
            {counts.mine} cá nhân · {counts.shared} cộng tác · {counts.invitations} lời mời
          </span>
        </div>

        <div className={styles.filterPills} role="group" aria-label="Lọc hành trình">
          {QUEST_FILTERS.map((opt) => {
            const active = filter === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                className={`${styles.filterPill} ${active ? styles.filterPillActive : ''}`}
                onClick={() => setFilter(opt.key)}
              >
                <span>{opt.label}</span>
                <span className={styles.filterCount}>{counts[opt.key]}</span>
              </button>
            )
          })}
        </div>

        <div className={styles.searchWrap}>
          <Search size={14} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Tìm theo tên hoặc mô tả hành trình..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Tìm kiếm hành trình"
          />
        </div>
      </section>
    </div>
  )
}
