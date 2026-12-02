import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Info,
  Milestone as MilestoneIcon,
  Shield,
  Users
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import type { AuthorizedSharedGoalDto } from '@/services/api/collaborationApi'
import { classifyQuestTimingState, formatQuestRemaining, formatShortDateVi, getQuestTimingLabel } from './questUtils'
import journeyStyles from './QuestJourney.module.css'
import styles from './WorkPage.module.css'

export interface SharedQuestParticipantDetailViewProps {
  data: AuthorizedSharedGoalDto
}

export function SharedQuestParticipantDetailView({ data }: SharedQuestParticipantDetailViewProps) {
  const navigate = useNavigate()
  const { goal, milestones, groupQuests, myTasks } = data
  const primaryGroupQuest = groupQuests[0] ?? null
  const isGroup = primaryGroupQuest?.conversationType === 'GROUP'
  const timingState = classifyQuestTimingState(goal)
  const remainingLabel =
    goal.status === 'COMPLETED' || goal.status === 'ARCHIVED'
      ? null
      : formatQuestRemaining(goal.dueDate)

  return (
    <div
      className={journeyStyles.journeyWorkspace}
      data-testid="quest-detail-page"
      data-quest-id={goal.id}
      data-quest-mode={isGroup ? 'live-group-quest-participant' : 'live-quest-collab-participant'}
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

      {/* 1. Native Quest Overview Card (Read-only for participant — NO owner edit/delete rights) */}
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
                background: '#eef4fa',
                color: '#16324a',
                fontSize: 11.5,
                fontWeight: 700
              }}
            >
              <Shield size={11} aria-hidden="true" /> Quyền thành viên (chỉ thực thi phần của bạn)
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

      {/* 2. Participants & Shared Progress */}
      {primaryGroupQuest && (
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h2 className={styles.sectionTitle} style={{ margin: 0 }}>
              <Users size={15} aria-hidden="true" />
              Thành viên &amp; Tiến độ chung ({primaryGroupQuest.participants.length})
            </h2>
            <span
              data-testid="shared-quest-total-progress"
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                background: '#ecfdf5',
                color: '#0f766e',
                fontSize: 12,
                fontWeight: 800
              }}
            >
              Tổng hoàn thành chung: {primaryGroupQuest.totalCompletedCount} lượt · Của bạn: {primaryGroupQuest.myCompletedCount} lượt
            </span>
          </div>

          <div
            data-testid="shared-quest-participants-list"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, marginTop: 12 }}
          >
            {primaryGroupQuest.participants.map((p) => (
              <div
                key={p.userId}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid #efe6d7',
                  background: '#fffdf9',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#16324a' }}>{p.displayName}</div>
                  <div style={{ fontSize: 11.5, color: '#64748b' }}>
                    {p.role === 'OWNER' ? 'Chủ hành trình' : 'Thành viên'} · {p.status === 'ACCEPTED' ? 'Đã tham gia' : p.status}
                  </div>
                </div>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: '#0f766e' }}>
                  {p.completedCount} lượt
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 3. Milestones (Read-only authorized view) */}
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
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: m.status === 'COMPLETED' ? '#0f766e' : '#64748b'
                  }}
                >
                  {m.status === 'COMPLETED' && <CheckCircle2 size={13} aria-hidden="true" />}
                  {m.status === 'COMPLETED' ? 'Hoàn thành' : 'Đang thực hiện'}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 4. Authorized Participant Execution Action */}
      <Card>
        <h2 className={styles.sectionTitle} style={{ margin: 0 }}>
          Phần việc được cấp phép của bạn
        </h2>

        {myTasks.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            {myTasks.map((t) => (
              <div
                key={t.id}
                data-testid="shared-quest-my-task-row"
                style={{
                  padding: '12px 14px',
                  borderRadius: 14,
                  border: '1px solid #e7dcc9',
                  background: '#fffdf9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#16324a' }}>{t.title}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    +{t.xpReward} XP · +{t.coinReward} Xu · Hoàn thành để tự động cập nhật tiến độ chung
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="shared-quest-execute-btn"
                  onClick={() => navigate(`/work/tasks/${encodeURIComponent(t.id)}`)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '8px 15px',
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
              </div>
            ))}
          </div>
        ) : (
          <p style={{ margin: '10px 0 0', fontSize: 13, color: '#64748b' }}>
            Chưa có bản ghi thực thi cá nhân nào được cấp phát cho hành trình này.
          </p>
        )}

        <div
          style={{
            marginTop: 12,
            padding: '10px 12px',
            borderRadius: 12,
            background: '#f8f5ef',
            border: '1px dashed #d8cebe',
            fontSize: 12,
            color: '#475467',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8
          }}
        >
          <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>
            Bạn chỉ có thể thực thi và hoàn thành phần việc của chính mình. Chức năng phân công Task chéo giữa các thành viên trong từng Chặng chưa thuộc phạm vi phiên bản hiện tại.
          </span>
        </div>
      </Card>
    </div>
  )
}
