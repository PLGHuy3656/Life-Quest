import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Milestone as MilestoneIcon,
  Shield,
  User,
  Users
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import {
  collaborationApi,
  type AuthorizedSharedGoalDto
} from '@/services/api/collaborationApi'
import { GroupQuestTeamPanel } from './GroupQuestTeamPanel'
import { classifyQuestTimingState, formatQuestRemaining, formatShortDateVi, getQuestTimingLabel } from './questUtils'
import journeyStyles from './QuestJourney.module.css'
import styles from './WorkPage.module.css'

export interface SharedQuestParticipantDetailViewProps {
  data: AuthorizedSharedGoalDto
  onMutated?: () => Promise<void> | void
}

export function SharedQuestParticipantDetailView({ data, onMutated }: SharedQuestParticipantDetailViewProps) {
  const navigate = useNavigate()
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null)
  const [assignError, setAssignError] = useState<string | null>(null)

  const { goal, milestones, groupQuests } = data
  const primaryGroupQuest = groupQuests[0] ?? null
  const sharedTasks = data.sharedTasks ?? data.myTasks ?? []
  const permissions = data.permissions ?? {
    role: 'MEMBER' as const,
    canRead: true,
    canManageStructure: false,
    canAssignTasks: false,
    canManageRoles: false,
    canTransferOwnership: false,
    canInvite: false,
    canArchiveGoal: false
  }
  const acceptedMembers = (primaryGroupQuest?.participants ?? []).filter((p) => p.status === 'ACCEPTED')
  const isGroup = primaryGroupQuest?.conversationType === 'GROUP'
  const timingState = classifyQuestTimingState(goal)
  const remainingLabel =
    goal.status === 'COMPLETED' || goal.status === 'ARCHIVED'
      ? null
      : formatQuestRemaining(goal.dueDate)
  const milestoneTitleMap = new Map(milestones.map((m) => [m.id, `Chặng ${m.position}: ${m.title}`]))

  const handleAssign = async (taskId: string, assigneeUserId: string | null) => {
    if (!primaryGroupQuest) return
    setBusyTaskId(taskId)
    setAssignError(null)
    try {
      await collaborationApi.assignGroupQuestTask(primaryGroupQuest.id, taskId, assigneeUserId)
      await onMutated?.()
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Không thể phân công nhiệm vụ.')
    } finally {
      setBusyTaskId(null)
    }
  }

  return (
    <div
      className={journeyStyles.journeyWorkspace}
      data-testid="quest-detail-page"
      data-quest-id={goal.id}
      data-quest-mode={isGroup ? 'live-group-quest-participant' : 'live-quest-collab-participant'}
      data-quest-role={permissions.role}
    >
      {/* Breadcrumb */}
      <nav className={styles.breadcrumbBar} aria-label="Điều hướng chi tiết hành trình">
        <Link to="/work/quests" className={styles.backLink} data-testid="quest-detail-back">
          <ArrowLeft size={14} aria-hidden="true" /> Hành trình
        </Link>
        <span className={styles.breadcrumbSep} aria-hidden="true">
          /
        </span>
        <span className={styles.breadcrumbCurrent}>
          {isGroup ? 'Quest nhóm hợp tác' : 'Đồng hành Quest'}
        </span>
      </nav>

      {/* 1. Native Quest Overview Card */}
      <Card>
        <div className={styles.detailTopControls}>
          <div className={styles.btnGroup}>
            <span className={`${styles.detailStatusIndicator} ${styles.statusNeutral}`} data-testid="quest-timing-status">
              <span className={styles.summaryDot} aria-hidden="true" />
              {getQuestTimingLabel(timingState)}
            </span>
            <span className={styles.questModeTag} data-testid="quest-mode-badge">
              <Users size={12} aria-hidden="true" />
              {isGroup ? 'Quest nhóm hợp tác' : 'Đồng hành Quest'}
            </span>
            <span
              data-testid="quest-participant-readonly-badge"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 9px',
                borderRadius: 999,
                background: permissions.role === 'MANAGER' ? '#eff6ff' : '#eef4fa',
                color: permissions.role === 'MANAGER' ? '#1d4ed8' : '#16324a',
                fontSize: 11.5,
                fontWeight: 700
              }}
            >
              <Shield size={11} aria-hidden="true" />
              {permissions.role === 'MANAGER'
                ? 'Quyền Quản lý (MANAGER — có thể phân công)'
                : 'Quyền Thành viên (MEMBER — chỉ thực thi việc được giao)'}
            </span>
          </div>
        </div>

        <h1 className={styles.detailPageTitle} style={{ marginTop: 12 }}>
          {goal.title}
        </h1>
        {goal.description && <p className={styles.detailDescription}>{goal.description}</p>}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 10,
            marginTop: 14,
            padding: '12px 14px',
            borderRadius: 14,
            background: '#faf6ef',
            border: '1px solid #efe6d7'
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>Bắt đầu hành trình</div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a', marginTop: 2 }}>
              {formatShortDateVi(goal.startDate)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>Hạn hành trình</div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a', marginTop: 2 }}>
              <CalendarClock size={12} style={{ display: 'inline', marginRight: 4, verticalAlign: '-1px' }} />
              {formatShortDateVi(goal.dueDate)}
              {remainingLabel ? ` (${remainingLabel})` : ''}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>Chủ hành trình</div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a', marginTop: 2 }}>
              {goal.ownerDisplayName} (@{goal.ownerUsername})
            </div>
          </div>
        </div>
      </Card>

      {/* 2. Members, Roles & Shared Progress */}
      <GroupQuestTeamPanel sharedGoal={data} onMutated={onMutated ?? (() => {})} />

      {/* 3. All Authorized Shared Milestones with Progress */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h2 className={styles.sectionTitle} style={{ margin: 0 }}>
            <MilestoneIcon size={15} aria-hidden="true" />
            Các chặng của hành trình ({milestones.length})
          </h2>
        </div>

        {milestones.length === 0 ? (
          <p style={{ margin: '10px 0 0', fontSize: 13, color: '#64748b' }}>
            Hành trình này hiện chưa có chặng (Milestone) nào.
          </p>
        ) : (
          <div data-testid="shared-quest-milestones" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            {milestones.map((m, idx) => (
              <div
                key={m.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid #efe6d7',
                  background: '#faf6ef',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a' }}>
                    Chặng {idx + 1}: {m.title}
                  </div>
                  {m.description && (
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{m.description}</div>
                  )}
                </div>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 12,
                    fontWeight: 800,
                    color: (m.percentage ?? 0) === 100 && (m.totalTasks ?? 0) > 0 ? '#0f766e' : '#16324a'
                  }}
                >
                  {(m.percentage ?? 0) === 100 && (m.totalTasks ?? 0) > 0 && <CheckCircle2 size={13} aria-hidden="true" />}
                  {m.completedTasks ?? 0}/{m.totalTasks ?? 0} ({m.percentage ?? 0}%)
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 4. Complete Shared Task List (All authorized Tasks visible; execution ONLY on personally assigned Tasks) */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 className={styles.sectionTitle} style={{ margin: 0 }}>
            Toàn bộ nhiệm vụ của Quest nhóm ({sharedTasks.length})
          </h2>
          <span style={{ fontSize: 12, color: '#64748b' }}>
            Bạn thấy toàn bộ việc chung · Chỉ thực hiện nhiệm vụ được giao cho mình
          </span>
        </div>

        {assignError && (
          <div
            role="alert"
            style={{
              marginTop: 10,
              padding: '8px 12px',
              borderRadius: 12,
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b42318',
              fontSize: 12.5
            }}
          >
            {assignError}
          </div>
        )}

        {sharedTasks.length > 0 ? (
          <div data-testid="shared-quest-all-tasks" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            {sharedTasks.map((t) => (
              <div
                key={t.id}
                data-testid={`shared-quest-task-row-${t.id}`}
                style={{
                  padding: '12px 14px',
                  borderRadius: 14,
                  border: t.canExecute ? '1px solid #fdba74' : '1px solid #e7dcc9',
                  background: t.isCompleted ? '#f0fdf4' : (t.canExecute ? '#fffaf5' : '#fffdf9'),
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 240px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 800,
                        color: '#16324a',
                        textDecoration: t.isCompleted ? 'line-through' : 'none'
                      }}
                    >
                      {t.title}
                    </span>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 700,
                        background: t.isCompleted ? '#ecfdf5' : '#f3f0e9',
                        color: t.isCompleted ? '#0f766e' : '#475467'
                      }}
                    >
                      {t.isCompleted ? 'Đã hoàn thành' : 'Đang thực hiện'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: 12, color: '#64748b' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: '#16324a' }}>
                      <User size={12} aria-hidden="true" />
                      {t.assignee ? `Giao cho: ${t.assignee.displayName}` : 'Chưa phân công'}
                    </span>
                    {t.milestoneId && milestoneTitleMap.has(t.milestoneId) && (
                      <span>· {milestoneTitleMap.get(t.milestoneId)}</span>
                    )}
                    {t.dueAt && <span>· Hạn: {formatShortDateVi(t.dueAt)}</span>}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {permissions.canAssignTasks && !t.isCompleted && (
                    <select
                      aria-label={`Phân công ${t.title}`}
                      data-testid={`manager-assign-select-${t.id}`}
                      disabled={busyTaskId === t.id}
                      value={t.assigneeUserId ?? ''}
                      onChange={(e) => void handleAssign(t.id, e.target.value || null)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 999,
                        border: '1px solid #d5cab8',
                        background: '#fff',
                        color: '#16324a',
                        fontSize: 12,
                        fontWeight: 700
                      }}
                    >
                      <option value="">Chưa phân công</option>
                      {acceptedMembers.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.displayName}
                        </option>
                      ))}
                    </select>
                  )}

                  {t.canExecute && (
                    <button
                      type="button"
                      data-testid={`shared-quest-execute-btn-${t.id}`}
                      onClick={() => navigate(`/work/tasks/${encodeURIComponent(t.id)}`)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '7px 14px',
                        borderRadius: 999,
                        border: 'none',
                        background: '#f26b3a',
                        color: '#fff',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      Thực hiện ngay <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ margin: '10px 0 0', fontSize: 13, color: '#64748b' }}>
            Quest nhóm hiện chưa có nhiệm vụ nào.
          </p>
        )}
      </Card>
    </div>
  )
}
