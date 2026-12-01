import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  Flame,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  User,
  Users
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import {
  useTaskExecutionsQuery,
  useWorkGoalsQuery,
  useWorkQuestsQuery
} from '@/hooks/useWorkData'
import { mediaApi } from '@/services/api/mediaApi'
import { messagesApi } from '@/services/api/messagesApi'
import { socialApi, type ActivityProofDayDto } from '@/services/api/socialApi'
import { socketClient } from '@/services/socketClient'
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
import { CreateJourneyQuestModal } from './CreateJourneyQuestModal'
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

interface QuestListItem {
  goal: Goal
  tasks: Quest[]
  collab: CollaborativeQuestPreview | null
}

function QuestJourneyCard({
  item,
  onOpen
}: {
  item: QuestListItem
  onOpen: (questId: string) => void
}) {
  const { goal, tasks, collab } = item
  const progress = computeQuestProgress(tasks)
  const timingState = classifyQuestTimingState(goal)
  const remaining =
    goal.status === 'COMPLETED' || goal.status === 'ARCHIVED'
      ? null
      : formatQuestRemaining(goal.dueDate)
  const isUrgent = timingState === 'overdue'
  const isSoon = timingState === 'due_soon'
  const artTheme = pickQuestArtTheme(goal.id, goal.title, Boolean(collab))

  return (
    <article
      className={styles.questHeroCard}
      data-testid="quest-journey-card"
      data-quest-mode={collab ? 'collaborative' : 'personal'}
      onClick={() => onOpen(goal.id)}
    >
      {/* Large Scenic Visual Banner */}
      <div className={styles.questHeroBanner}>
        <QuestCoverArt theme={artTheme} />
        <div className={styles.questHeroScrim} aria-hidden="true" />

        <div className={styles.questHeroOverlayTop}>
          <span className={styles.questHeroModePill}>
            {collab ? (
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

          {collab && (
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
          )}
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
              onOpen(goal.id)
            }}
            data-testid={`quest-open-${goal.id}`}
          >
            {goal.title}
          </button>

          <span className={styles.questHeroOpenPill} aria-hidden="true">
            Mở hành trình <ArrowRight size={13} />
          </span>
        </div>

        {goal.description && <p className={styles.questHeroDesc}>{goal.description}</p>}

        <div className={styles.questQuietMetaRow}>
          <span>Chủ hành trình: {collab ? collab.ownerName : 'Bạn'}</span>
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

        {/* Authoritative Task-Derived Progress Bar */}
        <div className={styles.progressBlock} style={{ marginTop: 6 }}>
          <div className={styles.progressLabelRow}>
            <span className={styles.progressLabel}>
              {progress.totalCount > 0
                ? `${progress.completedCount}/${progress.totalCount} nhiệm vụ hoàn thành`
                : 'Chưa có nhiệm vụ liên kết'}
            </span>
            <span className={styles.progressPct} style={{ fontSize: 13.5 }}>
              {progress.percent}%
            </span>
          </div>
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
        </div>
      </div>
    </article>
  )
}

export function QuestsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const currentUser = useAuthStore((s) => s.user)
  const currentUserId = currentUser?.id ?? ''
  const [filter, setFilter] = useState<QuestListFilter>('all')
  const [search, setSearch] = useState('')
  const [isScrolled, setIsScrolled] = useState(false)
  const [duoProofsMap, setDuoProofsMap] = useState<Record<string, ActivityProofDayDto[]>>({})
  const [uploadingDuoId, setUploadingDuoId] = useState<string | null>(null)
  const [duoNotice, setDuoNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [createDuoOpen, setCreateDuoOpen] = useState(false)
  const [createJourneyOpen, setCreateJourneyOpen] = useState(false)
  const [newDuoTitle, setNewDuoTitle] = useState('')
  const [newDuoDuration, setNewDuoDuration] = useState<3 | 7 | 20>(7)
  const [newDuoStakeCoins, setNewDuoStakeCoins] = useState<number>(0)
  const [selectedFriendId, setSelectedFriendId] = useState('')
  const [creatingDuo, setCreatingDuo] = useState(false)

  const duosQuery = useQuery({
    queryKey: ['duos'],
    queryFn: () => socialApi.getDuos(),
    enabled: isAuthenticated
  })

  const friendsQuery = useQuery({
    queryKey: ['friends-for-duo'],
    queryFn: () => socialApi.getFriends(),
    enabled: isAuthenticated && createDuoOpen
  })

  useEffect(() => {
    if (!isAuthenticated) return
    const unsubDuo = socketClient.on('duo:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['duos'] })
    })
    const unsubNotif = socketClient.subscribeNotifications(() => {
      void queryClient.invalidateQueries({ queryKey: ['duos'] })
    })
    return () => {
      unsubDuo()
      unsubNotif()
    }
  }, [isAuthenticated, queryClient])

  const activeOrPendingDuos = useMemo(
    () => (duosQuery.data ?? []).filter((d) => d.status === 'PENDING' || d.status === 'ACTIVE'),
    [duosQuery.data]
  )
  const invitedDuos = useMemo(
    () =>
      activeOrPendingDuos.filter(
        (d) =>
          d.status === 'PENDING' &&
          d.createdBy !== currentUserId &&
          d.members?.some((m) => m.userId === currentUserId && m.status === 'INVITED')
      ),
    [activeOrPendingDuos, currentUserId]
  )
  const collabDuos = useMemo(
    () =>
      activeOrPendingDuos.filter(
        (d) => d.status === 'ACTIVE' || (d.status === 'PENDING' && d.createdBy === currentUserId)
      ),
    [activeOrPendingDuos, currentUserId]
  )
  const activeDuos = useMemo(
    () => activeOrPendingDuos.filter((d) => d.status === 'ACTIVE'),
    [activeOrPendingDuos]
  )
  const displayedDuos = useMemo(() => {
    if (!isAuthenticated) return []
    let base: typeof activeOrPendingDuos = []
    if (filter === 'invitations') base = invitedDuos
    else if (filter === 'shared') base = collabDuos
    else if (filter === 'active') base = activeDuos
    else if (filter === 'all') base = activeOrPendingDuos
    const q = search.trim().toLowerCase()
    if (!q) return base
    return base.filter((duo) => {
      const partner = duo.members?.find((m) => m.userId !== currentUserId)
      const haystack = [
        duo.title ?? '',
        partner?.user?.username ?? '',
        partner?.user?.profile?.displayName ?? ''
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [isAuthenticated, filter, search, invitedDuos, collabDuos, activeDuos, activeOrPendingDuos, currentUserId])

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
    const personalItems: QuestListItem[] = goals.map((goal) => ({
      goal,
      tasks: allTasks.filter((t) => t.goalId === goal.id),
      collab: null
    }))
    const collabItems: QuestListItem[] = isAuthenticated
      ? []
      : COLLAB_PREVIEW_QUESTS.map((collab) => ({
          goal: collab.goal,
          tasks: collab.previewTasks,
          collab
        }))
    return [...personalItems, ...collabItems]
  }, [allTasks, goals, isAuthenticated])

  const counts = useMemo(() => {
    const res: Record<QuestListFilter, number> = {
      all: allItems.length + (isAuthenticated ? activeOrPendingDuos.length : 0),
      mine: 0,
      shared: isAuthenticated ? collabDuos.length : 0,
      invitations: isAuthenticated ? invitedDuos.length : 0,
      active: isAuthenticated ? activeDuos.length : 0,
      completed: 0,
      archived: 0
    }
    for (const item of allItems) {
      if (!item.collab) res.mine += 1
      else if (item.collab.isInvitationToMe) res.invitations += 1
      else res.shared += 1

      if (item.goal.status === 'COMPLETED') res.completed += 1
      else if (item.goal.status === 'ARCHIVED') res.archived += 1
      else res.active += 1
    }
    return res
  }, [allItems, isAuthenticated, activeOrPendingDuos.length, collabDuos.length, invitedDuos.length, activeDuos.length])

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
          return !item.collab
        case 'shared':
          return Boolean(item.collab && !item.collab.isInvitationToMe)
        case 'invitations':
          return Boolean(item.collab?.isInvitationToMe)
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

  const hasActiveFilter = filter !== 'all' || search.trim().length > 0
  const totalFilteredCount = filteredItems.length + displayedDuos.length

  const personalActive = filteredItems.filter(
    (i) => !i.collab && i.goal.status !== 'COMPLETED' && i.goal.status !== 'ARCHIVED'
  )
  const sharedOrInvited = filteredItems.filter((i) => Boolean(i.collab))
  const completedOrArchived = filteredItems.filter(
    (i) => !i.collab && (i.goal.status === 'COMPLETED' || i.goal.status === 'ARCHIVED')
  )

  const duoSection =
    displayedDuos.length > 0 ? (
      <section className={styles.taskSection} aria-label="Đồng hành Duo và lời mời">
        <div className={styles.sectionHeaderRow}>
          <h2 className={styles.sectionTitle}>
            <Users size={14} aria-hidden="true" />
            {filter === 'invitations' ? 'Lời mời Duo' : 'Cộng tác Duo & Lời mời'}
          </h2>
          <span className={styles.quietCountText}>{displayedDuos.length}</span>
        </div>
        {duoNotice && (
          <div
            role="status"
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              marginBottom: 8,
              padding: '8px 12px',
              borderRadius: 10,
              background: duoNotice.kind === 'err' ? '#fef2f2' : '#ecfdf5',
              color: duoNotice.kind === 'err' ? '#b91c1c' : '#0f766e',
              border: `1px solid ${duoNotice.kind === 'err' ? '#fecaca' : '#a7f3d0'}`
            }}
          >
            {duoNotice.text}
          </div>
        )}
        <div className={styles.taskList}>
          {displayedDuos.map((duo) => {
            const myMember = duo.members?.find((m) => m.userId === currentUserId)
            const partner = duo.members?.find((m) => m.userId !== currentUserId)
            const partnerUsername = partner?.user?.username || 'partner'
            const partnerName =
              partner?.user?.profile?.displayName || partner?.user?.username || 'Đối tác'
            const isInviteePending =
              duo.status === 'PENDING' &&
              duo.createdBy !== currentUserId &&
              myMember?.status === 'INVITED'
            const duoDays = duoProofsMap[duo.id]
            const duoTitle =
              duo.title?.trim() ||
              (isInviteePending ? `Lời mời Duo từ ${partnerName}` : `Duo cùng ${partnerName}`)

            return (
              <Card key={duo.id}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 14, color: '#16324a' }}>{duoTitle}</strong>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: duo.status === 'ACTIVE' ? '#ccfbf1' : '#fef3c7',
                            color: duo.status === 'ACTIVE' ? '#0f766e' : '#92400e',
                            fontSize: 11.5,
                            fontWeight: 700
                          }}
                        >
                          {duo.status === 'ACTIVE'
                            ? `🤝 Duo với @${partnerUsername}`
                            : isInviteePending
                              ? `🤝 Lời mời từ @${partnerUsername}`
                              : `🤝 Đang mời @${partnerUsername}`}
                        </span>
                        {Boolean(duo.stakeCoins && duo.stakeCoins > 0) && (
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 999,
                              background: '#fef3c7',
                              color: '#b45309',
                              fontSize: 11.5,
                              fontWeight: 700
                            }}
                          >
                            🪙 Cược: {duo.stakeCoins} Coin (Hũ: {duo.stakeCoins! * 2})
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                        <Flame size={12} style={{ display: 'inline', verticalAlign: '-2px' }} />{' '}
                        Chuỗi {duo.currentStreak} ngày • Mục tiêu {duo.durationDays ?? 7} ngày •{' '}
                        {duo.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đang chờ phản hồi'}
                      </div>
                    </div>

                    <div className={styles.btnGroup}>
                      {isInviteePending && myMember ? (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={async () => {
                              try {
                                await socialApi.acceptDuo(duo.id, myMember.id)
                                await queryClient.invalidateQueries({ queryKey: ['duos'] })
                                setDuoNotice({ kind: 'ok', text: `Đã tham gia Duo với @${partnerUsername}!` })
                              } catch (err) {
                                setDuoNotice({
                                  kind: 'err',
                                  text: err instanceof Error ? err.message : 'Không thể tham gia Duo lúc này.'
                                })
                              }
                            }}
                          >
                            Đồng ý tham gia
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              try {
                                await socialApi.declineDuo(duo.id, myMember.id)
                                await queryClient.invalidateQueries({ queryKey: ['duos'] })
                                setDuoNotice({ kind: 'ok', text: 'Đã từ chối lời mời Duo.' })
                              } catch (err) {
                                setDuoNotice({
                                  kind: 'err',
                                  text: err instanceof Error ? err.message : 'Không thể từ chối lời mời Duo.'
                                })
                              }
                            }}
                          >
                            Từ chối
                          </Button>
                        </>
                      ) : (
                        <>
                          {duo.status === 'ACTIVE' && (
                            <label
                              style={{
                                padding: '6px 10px',
                                borderRadius: 8,
                                background: '#0f766e',
                                color: '#fff',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              {uploadingDuoId === duo.id ? 'Đang tải...' : '📷 Nộp ảnh hôm nay'}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                style={{ display: 'none' }}
                                onChange={async (e) => {
                                  const f = e.target.files?.[0]
                                  e.target.value = ''
                                  if (!f) return
                                  setUploadingDuoId(duo.id)
                                  try {
                                    const up = await mediaApi.uploadImage(f, 'duo')
                                    const res = await socialApi.submitDuoProof(duo.id, {
                                      mediaId: up.mediaId
                                    })
                                    setDuoProofsMap((prev) => ({
                                      ...prev,
                                      [duo.id]: res.proofsByDay
                                    }))
                                    setDuoNotice({ kind: 'ok', text: 'Đã nộp ảnh minh chứng Duo hôm nay!' })
                                  } finally {
                                    setUploadingDuoId(null)
                                  }
                                }}
                              />
                            </label>
                          )}
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => navigate(`/work/quests/duo/${duo.id}`)}
                          >
                            Mở thử thách Duo →
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              const res = await socialApi.getDuoProofs(duo.id)
                              setDuoProofsMap((prev) => ({
                                ...prev,
                                [duo.id]: res.proofsByDay
                              }))
                            }}
                          >
                            Đối chiếu ngày
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              await socialApi.leaveDuo(duo.id)
                              await queryClient.invalidateQueries({ queryKey: ['duos'] })
                              setDuoNotice({
                                kind: 'ok',
                                text:
                                  duo.status === 'PENDING'
                                    ? 'Đã hủy lời mời Duo.'
                                    : 'Đã rời khỏi Duo.'
                              })
                            }}
                          >
                            {duo.status === 'PENDING' ? 'Hủy lời mời' : 'Rời Duo'}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
                    {(duo.members ?? []).map((m) => (
                      <span
                        key={m.id}
                        style={{
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: m.status === 'ACCEPTED' ? '#dcfce7' : '#fef3c7',
                          color: m.status === 'ACCEPTED' ? '#166534' : '#92400e',
                          fontWeight: 600
                        }}
                      >
                        {m.user?.profile?.displayName || m.user?.username || m.userId} (
                        {m.status === 'ACCEPTED' ? 'Đã tham gia' : 'Đang mời'})
                      </span>
                    ))}
                  </div>

                  {duoDays && duoDays.length > 0 && (
                    <div
                      style={{
                        borderTop: '1px solid rgba(148,163,184,0.2)',
                        paddingTop: 8,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8
                      }}
                    >
                      {duoDays.map((day) => (
                        <div key={day.dayKey} style={{ fontSize: 12 }}>
                          <div style={{ fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                            Ngày {day.dayKey}{' '}
                            {day.allSubmitted ? '• ✅ Cả 2 đã nộp' : '• ⏳ Chờ đủ thành viên'}
                          </div>
                          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            {day.memberStatuses.map((ms) => (
                              <div
                                key={ms.userId}
                                style={{
                                  border: '1px solid rgba(148,163,184,0.25)',
                                  borderRadius: 8,
                                  padding: 6,
                                  minWidth: 130
                                }}
                              >
                                <div style={{ fontWeight: 600 }}>
                                  {ms.displayName || ms.username}: {ms.submitted ? '✅' : '—'}
                                </div>
                                {ms.proofs[0]?.media?.url && (
                                  <img
                                    src={ms.proofs[0].media.url}
                                    alt={day.dayKey}
                                    style={{
                                      width: 96,
                                      height: 64,
                                      objectFit: 'cover',
                                      borderRadius: 6,
                                      marginTop: 4
                                    }}
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      </section>
    ) : null

  return (
    <div className={styles.stack} data-testid="work-quests-page">
      <CreateJourneyQuestModal
        open={createJourneyOpen}
        onClose={() => setCreateJourneyOpen(false)}
        onCreated={(title, count) =>
          setDuoNotice({ kind: 'ok', text: `Đã tạo Quest Hành trình "${title}" với ${count} nhiệm vụ!` })
        }
      />
      <WorkHubSwitcher />

      {isAuthenticated && (
        <Card>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#16324a' }}>
                  🔥 Thử thách Duo (Keep Streak)
                </h2>
                <p style={{ margin: '4px 0 0 0', fontSize: 12.5, color: '#64748b' }}>
                  Mời 1 người bạn cùng giữ chuỗi minh chứng mỗi ngày — cả 2 cùng theo dõi và nộp ảnh tại một trang chung.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() => setCreateJourneyOpen(true)}
                >
                  <Plus size={14} /> Tạo Quest Hành trình
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setCreateDuoOpen((v) => !v)}
                >
                  <Plus size={14} /> {createDuoOpen ? 'Đóng' : 'Tạo Thử thách Duo'}
                </Button>
              </div>
            </div>

            {createDuoOpen && (
              <div
                style={{
                  borderTop: '1px solid rgba(148,163,184,0.2)',
                  paddingTop: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  <input
                    type="text"
                    value={newDuoTitle}
                    onChange={(e) => setNewDuoTitle(e.target.value)}
                    placeholder="Tên thử thách (vd: Đọc sách 20 phút mỗi tối)"
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(148,163,184,0.35)',
                      fontSize: 13
                    }}
                  />
                  <select
                    value={newDuoDuration}
                    onChange={(e) => setNewDuoDuration(Number(e.target.value) as 3 | 7 | 20)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(148,163,184,0.35)',
                      fontSize: 13
                    }}
                  >
                    <option value={3}>3 ngày</option>
                    <option value={7}>7 ngày</option>
                    <option value={20}>20 ngày</option>
                  </select>
                  <select
                    value={selectedFriendId}
                    onChange={(e) => setSelectedFriendId(e.target.value)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(148,163,184,0.35)',
                      fontSize: 13
                    }}
                  >
                    <option value="">-- Chọn bạn bè đồng hành --</option>
                    {(friendsQuery.data ?? []).map((f) => (
                      <option key={f.friendUserId} value={f.friendUserId}>
                        {f.displayName} (@{f.username})
                      </option>
                    ))}
                  </select>

                  <select
                    value={newDuoStakeCoins}
                    onChange={(e) => setNewDuoStakeCoins(Number(e.target.value))}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(148,163,184,0.35)',
                      fontSize: 13,
                      background: newDuoStakeCoins > 0 ? '#fffbeb' : '#fff'
                    }}
                    aria-label="Cược Coin cho Duo"
                  >
                    <option value={0}>🪙 Không cược Coin (0)</option>
                    <option value={20}>🪙 Cược 20 Coin (Hũ: 40)</option>
                    <option value={50}>🪙 Cược 50 Coin (Hũ: 100)</option>
                    <option value={100}>🪙 Cược 100 Coin (Hũ: 200)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!selectedFriendId || creatingDuo}
                    onClick={async () => {
                      if (!selectedFriendId) return
                      setCreatingDuo(true)
                      try {
                        const title =
                          newDuoTitle.trim() || `Thử thách Keep Streak ${newDuoDuration} ngày`
                        const createdDuo = await socialApi.createDuo(
                          selectedFriendId,
                          title,
                          newDuoDuration,
                          newDuoStakeCoins
                        )
                        const invitedMember = createdDuo.members?.find(
                          (m) => m.userId === selectedFriendId
                        )
                        const wagerText = newDuoStakeCoins > 0 ? ` • Cược: ${newDuoStakeCoins} Coin (Hũ: ${newDuoStakeCoins * 2})` : ''
                        const directConv = await messagesApi.createDirectConversation(selectedFriendId)
                        await messagesApi.sendMessage(directConv.id, {
                          type: 'QUEST_INVITE',
                          content: `Mời bạn tham gia Thử thách Duo "${title}" (${newDuoDuration} ngày${wagerText})!`,
                          metadata: {
                            duoId: createdDuo.id,
                            memberId: invitedMember?.id ?? null,
                            inviterId: currentUserId,
                            partnerId: selectedFriendId,
                            title,
                            durationDays: newDuoDuration,
                            stakeCoins: newDuoStakeCoins,
                            potCoins: newDuoStakeCoins * 2,
                            inviterName: currentUser?.username || 'Bạn',
                            participantCount: 2,
                            deadlineLabel: `${newDuoDuration} ngày`,
                            targetRoute: `/work/quests/duo/${createdDuo.id}`
                          }
                        })
                        await queryClient.invalidateQueries({ queryKey: ['duos'] })
                        setDuoNotice({ kind: 'ok', text: `Đã tạo Thử thách Duo "${title}" và gửi lời mời qua Chat!` })
                        setNewDuoTitle('')
                        setSelectedFriendId('')
                        setCreateDuoOpen(false)
                      } catch (err) {
                        setDuoNotice({
                          kind: 'err',
                          text: err instanceof Error ? err.message : 'Không thể tạo Thử thách Duo.'
                        })
                      } finally {
                        setCreatingDuo(false)
                      }
                    }}
                  >
                    {creatingDuo ? 'Đang tạo...' : 'Gửi lời mời Thử thách Duo'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {hasActiveFilter && (
        <div className={styles.sectionHeaderRow}>
          <h2 className={styles.sectionTitle}>
            <SlidersHorizontal size={14} aria-hidden="true" />
            Kết quả lọc ({totalFilteredCount})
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
      ) : totalFilteredCount === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có hành trình phù hợp"
            description="Chọn Quest ở khung Fox đồng hành bên phải để tạo hành trình mới hoặc đặt lại bộ lọc bên dưới."
          />
        </Card>
      ) : hasActiveFilter ? (
        <div className={styles.stack} data-testid="quest-journey-list">
          {duoSection}
          {filteredItems.length > 0 && (
            <div className={styles.taskList}>
              {filteredItems.map((item) => (
                <QuestJourneyCard
                  key={item.goal.id}
                  item={item}
                  onOpen={(id) => navigate(`/work/quests/${id}`)}
                />
              ))}
            </div>
          )}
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
                  />
                ))}
              </div>
            </section>
          )}

          {/* Live Duo Invitations & Active Duos when Authenticated */}
          {duoSection}

          {/* Collaborative & Invited Quests (Preview only when unauthenticated) */}
          {sharedOrInvited.length > 0 && (
            <section className={styles.taskSection} aria-label="Hành trình cộng tác và lời mời">
              <div className={styles.sectionHeaderRow}>
                <h2 className={styles.sectionTitle}>
                  <Users size={14} aria-hidden="true" />
                  Cộng tác &amp; Lời mời
                </h2>
                <span className={styles.pendingPill}>COLLAB PREVIEW • PENDING API</span>
              </div>
              <div className={styles.taskList}>
                {sharedOrInvited.map((item) => (
                  <QuestJourneyCard
                    key={item.goal.id}
                    item={item}
                    onOpen={(id) => navigate(`/work/quests/${id}`)}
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
