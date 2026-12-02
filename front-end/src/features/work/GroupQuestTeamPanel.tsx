import { useState } from 'react'
import { Crown, LogOut, Shield, ShieldCheck, UserMinus, Users } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { collaborationApi, type AuthorizedSharedGoalDto } from '@/services/api/collaborationApi'
import { useAuthStore } from '@/stores/authStore'
import styles from './WorkPage.module.css'

const ROLE_META: Record<string, { label: string; bg: string; color: string }> = {
  OWNER: { label: 'Chủ Quest (OWNER)', bg: '#fff3eb', color: '#c2410c' },
  MANAGER: { label: 'Quản lý (MANAGER)', bg: '#eef4fa', color: '#1d4ed8' },
  MEMBER: { label: 'Thành viên (MEMBER)', bg: '#f3f0e9', color: '#475467' }
}

export interface GroupQuestTeamPanelProps {
  sharedGoal: AuthorizedSharedGoalDto
  onMutated: () => Promise<void> | void
}

export function GroupQuestTeamPanel({ sharedGoal, onMutated }: GroupQuestTeamPanelProps) {
  const currentUserId = useAuthStore((s) => s.user?.id)
  const primaryGq = sharedGoal.groupQuests[0] ?? null
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'remove' | 'transfer' | 'leave'
    userId?: string
    label: string
  } | null>(null)

  if (!primaryGq) return null

  const canManageRoles = Boolean(sharedGoal.permissions?.canManageRoles)
  const canTransfer = Boolean(sharedGoal.permissions?.canTransferOwnership)
  const myRole = sharedGoal.permissions?.role ?? (sharedGoal.isOwner ? 'OWNER' : 'MEMBER')
  const progress = sharedGoal.questProgress ?? {
    completedTasks: primaryGq.totalCompletedCount,
    totalTasks: primaryGq.totalTaskCount ?? 0,
    percentage: 0
  }

  const runMutation = async (key: string, fn: () => Promise<unknown>) => {
    setBusyKey(key)
    setError(null)
    try {
      await fn()
      setConfirmAction(null)
      await onMutated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác quản lý thành viên thất bại.')
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <Card>
      <div data-testid="group-quest-team-panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 className={styles.sectionTitle} style={{ margin: 0 }}>
              <Users size={15} aria-hidden="true" />
              Thành viên &amp; Vai trò Quest nhóm ({primaryGq.participants.length})
            </h2>
            <span
              data-testid="group-quest-my-role-badge"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 10px',
                borderRadius: 999,
                background: (ROLE_META[myRole] || ROLE_META.MEMBER).bg,
                color: (ROLE_META[myRole] || ROLE_META.MEMBER).color,
                fontSize: 11.5,
                fontWeight: 800
              }}
            >
              <Shield size={11} aria-hidden="true" />
              Vai trò của bạn: {(ROLE_META[myRole] || ROLE_META.MEMBER).label}
            </span>
          </div>

          <span
            data-testid="group-quest-shared-progress-badge"
            style={{
              padding: '4px 10px',
              borderRadius: 999,
              background: '#ecfdf5',
              color: '#0f766e',
              fontSize: 12,
              fontWeight: 800
            }}
          >
            Tiến độ chung: {progress.completedTasks}/{progress.totalTasks} nhiệm vụ ({progress.percentage}%)
          </span>
        </div>

        {/* Shared progress bar */}
        <div style={{ height: 7, borderRadius: 999, background: '#f0e7d8', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${progress.percentage}%`, background: '#168c78', borderRadius: 999 }} />
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: '8px 12px',
              borderRadius: 12,
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b42318',
              fontSize: 12.5
            }}
          >
            {error}
          </div>
        )}

        {/* Confirmation banner */}
        {confirmAction && (
          <div
            data-testid="group-quest-confirm-bar"
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              background: '#fffbeb',
              border: '1px solid #fcd34d',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              fontSize: 12.5,
              color: '#92400e'
            }}
          >
            <span>{confirmAction.label}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                data-testid="group-quest-confirm-yes"
                disabled={busyKey !== null}
                onClick={() => {
                  if (confirmAction.kind === 'remove' && confirmAction.userId) {
                    void runMutation(`remove:${confirmAction.userId}`, () =>
                      collaborationApi.removeGroupQuestMember(primaryGq.id, confirmAction.userId!)
                    )
                  } else if (confirmAction.kind === 'transfer' && confirmAction.userId) {
                    void runMutation(`transfer:${confirmAction.userId}`, () =>
                      collaborationApi.transferGroupQuestOwnership(primaryGq.id, confirmAction.userId!)
                    )
                  } else if (confirmAction.kind === 'leave') {
                    void runMutation('leave', () => collaborationApi.leaveGroupQuest(primaryGq.id))
                  }
                }}
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  border: 'none',
                  background: '#b42318',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Xác nhận
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  border: '1px solid #d5cab8',
                  background: '#fff',
                  color: '#475467',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {/* Member cards */}
        <div
          data-testid="group-quest-members-grid"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}
        >
          {primaryGq.participants.map((p) => {
            const roleMeta = ROLE_META[p.role] || ROLE_META.MEMBER
            const assignedCount = p.assignedCount ?? 0
            const completedAssigned = p.completedAssignedCount ?? p.completedCount ?? 0
            const pct = p.percentage ?? (assignedCount > 0 ? Math.round((completedAssigned / assignedCount) * 100) : 0)
            const isSelf = p.userId === currentUserId
            const isAccepted = p.status === 'ACCEPTED'

            return (
              <div
                key={p.userId}
                data-testid={`group-quest-member-card-${p.username}`}
                style={{
                  padding: '10px 12px',
                  borderRadius: 14,
                  border: '1px solid #efe6d7',
                  background: '#fffdf9',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.displayName} {isSelf ? '(Bạn)' : ''}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      @{p.username} · {isAccepted ? 'Đã tham gia' : 'Đang chờ'}
                    </div>
                  </div>
                  <span
                    data-testid={`group-quest-member-role-${p.username}`}
                    style={{
                      flexShrink: 0,
                      whiteSpace: 'nowrap',
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: roleMeta.bg,
                      color: roleMeta.color,
                      fontSize: 11,
                      fontWeight: 800
                    }}
                  >
                    {roleMeta.label}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#475467' }}>
                  <span>Được giao: <strong>{assignedCount}</strong></span>
                  <span style={{ color: '#0f766e', fontWeight: 800 }}>
                    Hoàn thành: {completedAssigned}/{assignedCount} ({pct}%)
                  </span>
                </div>

                {/* Owner role management controls */}
                {canManageRoles && !isSelf && isAccepted && p.role !== 'OWNER' && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 4, borderTop: '1px solid #f3ede2' }}>
                    {p.role === 'MEMBER' ? (
                      <button
                        type="button"
                        data-testid={`promote-manager-${p.username}`}
                        disabled={busyKey !== null}
                        onClick={() =>
                          void runMutation(`role:${p.userId}`, () =>
                            collaborationApi.updateGroupQuestMemberRole(primaryGq.id, p.userId, 'MANAGER')
                          )
                        }
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '4px 9px',
                          borderRadius: 999,
                          border: '1px solid #bfdbfe',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        <ShieldCheck size={12} aria-hidden="true" /> Cấp Quản lý
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid={`revoke-manager-${p.username}`}
                        disabled={busyKey !== null}
                        onClick={() =>
                          void runMutation(`role:${p.userId}`, () =>
                            collaborationApi.updateGroupQuestMemberRole(primaryGq.id, p.userId, 'MEMBER')
                          )
                        }
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '4px 9px',
                          borderRadius: 999,
                          border: '1px solid #e2e8f0',
                          background: '#f8fafc',
                          color: '#475467',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        Thu hồi Quản lý
                      </button>
                    )}

                    {canTransfer && (
                      <button
                        type="button"
                        data-testid={`transfer-owner-${p.username}`}
                        disabled={busyKey !== null}
                        onClick={() =>
                          setConfirmAction({
                            kind: 'transfer',
                            userId: p.userId,
                            label: `Chuyển quyền Chủ Quest cho ${p.displayName}? Bạn sẽ trở thành Thành viên.`
                          })
                        }
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '4px 9px',
                          borderRadius: 999,
                          border: '1px solid #fed7aa',
                          background: '#fff7ed',
                          color: '#c2410c',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        <Crown size={12} aria-hidden="true" /> Chuyển chủ
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid={`remove-member-${p.username}`}
                      disabled={busyKey !== null}
                      onClick={() =>
                        setConfirmAction({
                          kind: 'remove',
                          userId: p.userId,
                          label: `Xóa ${p.displayName} khỏi Quest nhóm? Nhiệm vụ chưa xong của họ sẽ về trạng thái chưa phân công.`
                        })
                      }
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '4px 9px',
                        borderRadius: 999,
                        border: '1px solid #fecaca',
                        background: '#fef2f2',
                        color: '#b42318',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <UserMinus size={12} aria-hidden="true" /> Xóa
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Voluntary leave for non-owner */}
        {myRole !== 'OWNER' && (
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              data-testid="group-quest-leave-btn"
              disabled={busyKey !== null}
              onClick={() =>
                setConfirmAction({
                  kind: 'leave',
                  label: 'Rời khỏi Quest nhóm này? Các nhiệm vụ chưa hoàn thành của bạn sẽ trở về chưa phân công.'
                })
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 12px',
                borderRadius: 999,
                border: '1px solid #fecaca',
                background: '#fff',
                color: '#b42318',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <LogOut size={13} aria-hidden="true" /> Rời Quest nhóm
            </button>
          </div>
        )}
      </div>
    </Card>
  )
}
