import { useState } from 'react'
import { CheckCircle2, FolderKanban, Lock, Plus, ShieldAlert, Users } from 'lucide-react'
import { useSocialCollaborationStore } from '@/stores/socialCollaborationStore'
import type { QuestProjectRole, QuestProjectTaskStatus } from './collaborationTypes'
import styles from './Collaboration.module.css'

const ROLE_LABELS: Record<QuestProjectRole, string> = {
  OWNER: 'Chủ dự án (OWNER)',
  MAINTAINER: 'Điều phối (MAINTAINER)',
  MEMBER: 'Thành viên (MEMBER)',
  VIEWER: 'Chỉ xem (VIEWER)',
}

const STATUS_LABELS: Record<QuestProjectTaskStatus, string> = {
  TODO: 'Cần làm',
  IN_PROGRESS: 'Đang làm',
  REVIEW: 'Chờ duyệt',
  DONE: 'Hoàn thành',
}

export interface SharedQuestProjectPanelProps {
  projectId?: string
  /** F-04: Resolve project strictly from current questId (never fall back to an unrelated project) */
  questId?: string
  viewerUserId?: string
}

export function SharedQuestProjectPanel({
  projectId,
  questId,
  viewerUserId = 'user-self',
}: SharedQuestProjectPanelProps) {
  const project = useSocialCollaborationStore((s) => {
    if (questId) {
      return s.questProjects.find((p) => p.linkedGoalId === questId || p.id === questId) ?? null
    }
    const targetId = projectId ?? 'qproj-ielts-sprint'
    return s.questProjects.find((p) => p.id === targetId) ?? null
  })
  const assignTask = useSocialCollaborationStore((s) => s.assignQuestProjectTask)
  const updateTaskStatus = useSocialCollaborationStore((s) => s.updateQuestProjectTaskStatus)
  const createTask = useSocialCollaborationStore((s) => s.createQuestProjectTask)

  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [selectedMilestoneId, setSelectedMilestoneId] = useState(
    project?.milestones[0]?.id ?? 'ms-1'
  )
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  if (!project) {
    return (
      <section className={styles.projectCard} data-testid="quest-project-empty">
        <div className={styles.infoBox}>
          Hành trình này hiện chưa có Dự án cộng tác dùng chung (chế độ cá nhân · Xem trước).
        </div>
      </section>
    )
  }

  const viewerMember = project.members.find((m) => m.userId === viewerUserId)
  if (!viewerMember || viewerMember.membershipStatus === 'REVOKED') {
    return (
      <section className={styles.projectCard} data-testid="quest-project-revoked">
        <div className={styles.errorBox}>
          <ShieldAlert size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          Quyền truy cập Quest Project này đã bị thu hồi hoặc bạn không phải thành viên.
        </div>
      </section>
    )
  }

  const canApproveOrAssign = viewerMember.role === 'OWNER' || viewerMember.role === 'MAINTAINER'
  const canWork = viewerMember.role !== 'VIEWER'

  const doneCount = project.tasks.filter((t) => t.status === 'DONE').length
  const totalCount = project.tasks.length
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0
  const assignableMembers = project.members.filter(
    (m) => m.membershipStatus === 'ACCEPTED' && m.role !== 'VIEWER'
  )

  const handleStatusChange = (taskId: string, nextStatus: QuestProjectTaskStatus) => {
    const res = updateTaskStatus(project.id, taskId, nextStatus, viewerUserId)
    setFeedback(
      res.ok
        ? { kind: 'success', text: `Đã cập nhật trạng thái sang ${STATUS_LABELS[nextStatus]}.` }
        : { kind: 'error', text: res.message }
    )
  }

  const handleAssignChange = (taskId: string, assigneeId: string) => {
    const res = assignTask(project.id, taskId, assigneeId || null, viewerUserId)
    setFeedback(
      res.ok
        ? { kind: 'success', text: 'Đã cập nhật người phụ trách nhiệm vụ.' }
        : { kind: 'error', text: res.message }
    )
  }

  const handleAddTask = () => {
    const res = createTask(
      project.id,
      { milestoneId: selectedMilestoneId, title: newTaskTitle },
      viewerUserId
    )
    if (res.ok) {
      setNewTaskTitle('')
      setFeedback({ kind: 'success', text: 'Đã thêm nhiệm vụ mới vào dự án chung.' })
    } else {
      setFeedback({ kind: 'error', text: res.message })
    }
  }

  return (
    <section
      className={styles.projectCard}
      aria-label="Dự án Quest chung"
      data-testid="shared-quest-project-panel"
    >
      <div className={styles.projectHead}>
        <div>
          <div className={styles.pillRow} style={{ marginBottom: 4 }}>
            <span className={styles.rolePill}>
              <FolderKanban size={12} aria-hidden="true" />
              <span>SHARED_PROJECT · DEMO</span>
            </span>
            <span className={styles.rolePill}>{ROLE_LABELS[viewerMember.role]}</span>
          </div>
          <h2 className={styles.projectTitle}>{project.title}</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#5b6d82' }}>
            {project.description}
          </p>
        </div>

        <div style={{ textAlign: 'right' }}>
          <strong style={{ fontSize: 14 }} data-testid="quest-project-progress-text">
            {doneCount}/{totalCount} đã duyệt DONE ({progressPct}%)
          </strong>
          <div style={{ fontSize: 11.5, color: '#64748b' }}>
            Tiến độ tính từ Task đã được duyệt hoàn thành
          </div>
        </div>
      </div>

      <div className={styles.progressTrack}>
        <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
      </div>

      {/* Members & Roles Strip */}
      <div className={styles.pillRow} aria-label="Thành viên dự án">
        <Users size={14} color="#168c78" aria-hidden="true" />
        {project.members
          .filter((m) => m.membershipStatus === 'ACCEPTED')
          .map((m) => (
            <span key={m.userId} className={styles.rolePill} data-testid={`project-member-${m.slug}`}>
              {m.displayName} · {m.role}
            </span>
          ))}
      </div>

      {feedback && (
        <div
          className={feedback.kind === 'success' ? styles.successBox : styles.errorBox}
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          data-testid="quest-project-feedback"
        >
          {feedback.text}
        </div>
      )}

      {/* Milestones & Assignable Tasks */}
      {project.milestones.map((ms) => {
        const msTasks = project.tasks.filter((t) => t.milestoneId === ms.id)
        return (
          <div key={ms.id} className={styles.milestoneBlock} data-testid={`project-milestone-${ms.id}`}>
            <div className={styles.projectHead}>
              <strong style={{ fontSize: 13.5 }}>{ms.title}</strong>
              {ms.dueDate && (
                <span style={{ fontSize: 11.5, color: '#64748b' }}>Hạn: {ms.dueDate}</span>
              )}
            </div>

            {msTasks.map((task) => (
              <div key={task.id} className={styles.taskRow} data-testid={`project-task-${task.id}`}>
                <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{task.title}</div>
                  <div className={styles.pillRow} style={{ marginTop: 4 }}>
                    <span className={`${styles.statusPill} ${styles[`status_${task.status}`]}`}>
                      {STATUS_LABELS[task.status]}
                    </span>
                    {task.dueDate && (
                      <span style={{ fontSize: 11.5, color: '#64748b' }}>Hạn {task.dueDate}</span>
                    )}
                  </div>
                </div>

                <div className={styles.pillRow}>
                  <select
                    aria-label={`Phân công ${task.title}`}
                    className={styles.selectInput}
                    value={task.assigneeId ?? ''}
                    disabled={!canApproveOrAssign}
                    onChange={(e) => handleAssignChange(task.id, e.target.value)}
                    data-testid={`project-task-assign-${task.id}`}
                  >
                    <option value="">Chưa giao</option>
                    {assignableMembers.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>

                  {canWork && task.status === 'TODO' && (
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() => handleStatusChange(task.id, 'IN_PROGRESS')}
                    >
                      Bắt đầu
                    </button>
                  )}

                  {canWork && task.status === 'IN_PROGRESS' && (
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() => handleStatusChange(task.id, 'REVIEW')}
                      data-testid={`project-task-review-${task.id}`}
                    >
                      Gửi duyệt
                    </button>
                  )}

                  {task.status === 'REVIEW' && (
                    <button
                      type="button"
                      className={styles.btnTeal}
                      onClick={() => handleStatusChange(task.id, 'DONE')}
                      data-testid={`project-task-approve-${task.id}`}
                    >
                      <CheckCircle2 size={13} aria-hidden="true" />
                      <span>Duyệt DONE</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      })}

      {/* Quick Add Task for OWNER/MAINTAINER */}
      {canApproveOrAssign && (
        <div className={styles.pillRow}>
          <select
            aria-label="Chọn chặng cho nhiệm vụ mới"
            className={styles.selectInput}
            value={selectedMilestoneId}
            onChange={(e) => setSelectedMilestoneId(e.target.value)}
          >
            {project.milestones.map((ms) => (
              <option key={ms.id} value={ms.id}>
                {ms.title}
              </option>
            ))}
          </select>
          <input
            type="text"
            className={styles.selectInput}
            style={{ flex: '1 1 200px' }}
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="Thêm nhiệm vụ mới vào dự án chung..."
            data-testid="project-new-task-input"
          />
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={handleAddTask}
            data-testid="project-add-task-btn"
          >
            <Plus size={14} aria-hidden="true" />
            <span>Thêm Task</span>
          </button>
        </div>
      )}

      {/* Honest Demo & Server Authz Note */}
      <div className={styles.infoBox}>
        <Lock size={12} style={{ verticalAlign: '-1px', marginRight: 5 }} />
        <strong>BACKEND PENDING:</strong> Vai trò và luồng duyệt REVIEW → DONE đang chạy mô phỏng cục
        bộ; phân quyền thật sẽ do Backend <code>QuestProject</code> API xác thực.
      </div>
    </section>
  )
}
