import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Info,
  Swords,
  Trophy,
  Users,
  X
} from 'lucide-react'
import { collaborationApi, type WorkHubCollaborationDto } from '@/services/api/collaborationApi'

export type HabitDomainFilter = 'all' | 'personal' | 'collab' | 'challenges'

type HubChallenge = WorkHubCollaborationDto['challenges'][number]
type HubCollab = WorkHubCollaborationDto['collaborations'][number]

function formatDateVi(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function formatRemaining(ms: number) {
  if (ms <= 0) return 'Đã đến hạn tổng kết'
  const hours = Math.floor(ms / (1000 * 60 * 60))
  const days = Math.floor(hours / 24)
  const remHours = hours % 24
  if (days > 0) return `Còn ${days} ngày ${remHours} giờ`
  if (hours > 0) return `Còn ${hours} giờ`
  return 'Sắp kết thúc'
}

const CHALLENGE_STATUS_VI: Record<string, string> = {
  UPCOMING: 'Chờ chấp nhận',
  ACTIVE: 'Đang diễn ra',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy'
}

const OUTCOME_VI: Record<string, string> = {
  WIN: 'Có người chiến thắng',
  TIE: 'Hòa điểm',
  INCOMPLETE: 'Chưa đạt mục tiêu',
  CANCELED: 'Đã hủy'
}

export interface HabitCollaborationAndChallengesSectionProps {
  filter: HabitDomainFilter
  habitCollaborations: HubCollab[]
  challenges: HubChallenge[]
  initialChallengeId?: string | null
  onMutated: () => Promise<void> | void
}

export function HabitCollaborationAndChallengesSection({
  filter,
  habitCollaborations,
  challenges,
  initialChallengeId = null,
  onMutated
}: HabitCollaborationAndChallengesSectionProps) {
  const navigate = useNavigate()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [detailChallengeId, setDetailChallengeId] = useState<string | null>(initialChallengeId)

  const showCollabs = filter === 'all' || filter === 'collab'
  const showChallenges = filter === 'all' || filter === 'challenges'

  const activeDetailChallenge = detailChallengeId
    ? challenges.find((c) => c.id === detailChallengeId) ?? null
    : null

  const runAction = async (id: string, fn: () => Promise<unknown>) => {
    setBusyId(id)
    setError(null)
    try {
      await fn()
      await onMutated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại.')
    } finally {
      setBusyId(null)
    }
  }

  const hasVisibleCollabs = showCollabs && habitCollaborations.length > 0
  const hasVisibleChallenges = showChallenges && challenges.length > 0

  if (!hasVisibleCollabs && !hasVisibleChallenges) {
    if (filter === 'collab') {
      return (
        <div
          data-testid="habit-collab-empty"
          style={{
            padding: '20px 18px',
            borderRadius: 16,
            border: '1px dashed #d8cebe',
            background: '#fffdf9',
            textAlign: 'center',
            color: '#64748b',
            fontSize: 13
          }}
        >
          Chưa có thói quen đồng hành nào. Hãy chia sẻ hoặc mời bạn đồng hành từ chi tiết Habit hoặc trong Messenger.
        </div>
      )
    }
    if (filter === 'challenges') {
      return (
        <div
          data-testid="habit-challenges-empty"
          style={{
            padding: '20px 18px',
            borderRadius: 16,
            border: '1px dashed #d8cebe',
            background: '#fffdf9',
            textAlign: 'center',
            color: '#64748b',
            fontSize: 13
          }}
        >
          Chưa có Thách đấu Duo hay Thách đấu Nhóm nào. Tạo thách đấu (0 Xu) từ nút Hoạt động trong Messenger.
        </div>
      )
    }
    return null
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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

      {/* 1. Native Duo & Group Challenges (0 Xu) */}
      {hasVisibleChallenges && (
        <section
          data-testid="habit-challenges-section"
          aria-label="Thách đấu Duo & Nhóm"
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14, fontWeight: 800, color: '#16324a' }}>
              <Swords size={16} color="#f26b3a" aria-hidden="true" />
              <span>Thách đấu Duo &amp; Nhóm ({challenges.length})</span>
            </div>
            <span style={{ fontSize: 11.5, color: '#64748b' }}>
              Không đặt cược Xu · Tiến độ cập nhật tự động khi bạn hoàn thành
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {challenges.map((ch) => {
              const isGroup = ch.mode === 'GROUP'
              const pct = ch.targetCount > 0 ? Math.min(100, Math.round((ch.myProgress / ch.targetCount) * 100)) : 0
              const canExecute = Boolean(ch.myParticipantQuestId && ch.status === 'ACTIVE' && ch.myStatus === 'ACCEPTED')
              return (
                <article
                  key={ch.id}
                  data-testid="habit-challenge-card"
                  data-challenge-mode={ch.mode}
                  data-challenge-id={ch.id}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '14px 18px',
                    borderRadius: 18,
                    border: '1px solid #e7dcc9',
                    background: '#fffdf9',
                    boxShadow: '0 4px 14px rgba(22, 50, 74, 0.04)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 14
                  }}
                >
                  {/* Left: Mode, Title, Dates & Progress */}
                  <div style={{ flex: '1 1 260px', minWidth: 220, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '2px 9px',
                          borderRadius: 999,
                          background: isGroup ? '#eef4fa' : '#fff3eb',
                          color: isGroup ? '#16324a' : '#c2410c',
                          fontSize: 11.5,
                          fontWeight: 800
                        }}
                      >
                        <Swords size={12} aria-hidden="true" />
                        {isGroup ? 'Thách đấu Nhóm · 0 Xu' : 'Thách đấu Duo · 0 Xu'}
                      </span>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: ch.status === 'ACTIVE' ? '#ecfdf5' : '#f3f0e9',
                          color: ch.status === 'ACTIVE' ? '#0f766e' : '#475467',
                          fontSize: 11,
                          fontWeight: 700
                        }}
                      >
                        {CHALLENGE_STATUS_VI[ch.status] || ch.status}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: '#64748b' }}>
                        <Calendar size={12} aria-hidden="true" />
                        {formatDateVi(ch.startAt)} → {formatDateVi(ch.endAt)}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: '#9a4d12', fontWeight: 600 }}>
                        <Clock size={12} aria-hidden="true" />
                        {formatRemaining(ch.remainingMs)}
                      </span>
                    </div>

                    <div style={{ fontSize: 15.5, fontWeight: 800, color: '#16324a', lineHeight: 1.3 }}>
                      {ch.title}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#16324a', whiteSpace: 'nowrap' }}>
                        Tiến độ của bạn: {ch.myProgress}/{ch.targetCount} lượt
                      </span>
                      <div style={{ flex: 1, maxWidth: 180, height: 6, borderRadius: 999, background: '#f0e7d8', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: '#f26b3a', borderRadius: 999 }} />
                      </div>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: '#64748b' }}>{pct}%</span>
                    </div>
                  </div>

                  {/* Middle: Compact Horizontal Member Scoreboard */}
                  <div
                    style={{
                      flex: '0 1 230px',
                      minWidth: 180,
                      padding: '8px 12px',
                      borderRadius: 12,
                      background: '#faf6ef',
                      border: '1px solid #efe6d7',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3
                    }}
                  >
                    {ch.members.map((m, idx) => (
                      <div
                        key={m.userId}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12, color: '#16324a' }}
                      >
                        <span style={{ fontWeight: idx === 0 && m.progress > 0 ? 800 : 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          #{idx + 1} {m.displayName}
                        </span>
                        <span style={{ fontWeight: 800, color: '#0f766e', flexShrink: 0 }}>
                          {m.progress}/{ch.targetCount}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Right: Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, flexShrink: 0 }}>
                    {ch.canRespond && (
                      <>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          data-testid="habit-challenge-accept"
                          onClick={() => void runAction(ch.id, () => collaborationApi.respondChallenge(ch.id, true))}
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
                          <Check size={13} aria-hidden="true" /> Chấp nhận thách đấu
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          data-testid="habit-challenge-reject"
                          onClick={() => void runAction(ch.id, () => collaborationApi.respondChallenge(ch.id, false))}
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
                      </>
                    )}

                    {canExecute && (
                      <button
                        type="button"
                        data-testid="habit-challenge-execute-btn"
                        onClick={() => navigate(`/work/tasks/${encodeURIComponent(ch.myParticipantQuestId!)}`)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '6px 13px',
                          borderRadius: 999,
                          border: 'none',
                          background: '#f26b3a',
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        Thực hiện ngay <ArrowUpRight size={13} aria-hidden="true" />
                      </button>
                    )}

                    {ch.canFinalize && (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        data-testid="habit-challenge-finalize-btn"
                        onClick={() => void runAction(ch.id, () => collaborationApi.finalizeChallenge(ch.id))}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '6px 12px',
                          borderRadius: 999,
                          border: 'none',
                          background: '#16324a',
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        <Trophy size={13} aria-hidden="true" /> Tổng kết
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="habit-challenge-detail-btn"
                      onClick={() => setDetailChallengeId(ch.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '6px 11px',
                        borderRadius: 999,
                        border: '1px solid #e0d4c0',
                        background: '#fff',
                        color: '#16324a',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <Info size={13} aria-hidden="true" /> Chi tiết
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {/* 2. Native Habit Collaborations */}
      {hasVisibleCollabs && (
        <section
          data-testid="habit-collaborations-section"
          aria-label="Thói quen đồng hành"
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14, fontWeight: 800, color: '#0f766e' }}>
            <Users size={16} aria-hidden="true" />
            <span>Thói quen đồng hành ({habitCollaborations.length})</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {habitCollaborations.map((col) => (
              <article
                key={col.id}
                data-testid="habit-collab-card"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '13px 18px',
                  borderRadius: 16,
                  border: '1px solid #d5e8e2',
                  background: '#f7fcfa',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12
                }}
              >
                <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: '#ecfdf5',
                        color: '#0f766e',
                        fontSize: 11.5,
                        fontWeight: 800
                      }}
                    >
                      <Users size={12} aria-hidden="true" /> Đồng hành · Habit
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#475467' }}>
                      {col.myStatus === 'ACCEPTED' ? 'Đã tham gia' : col.myStatus === 'PENDING' ? 'Lời mời mới' : col.myStatus}
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#0f766e' }}>
                      · Tổng hoàn thành chung: {col.totalCompletedCount} lượt
                    </span>
                  </div>

                  <div style={{ fontSize: 15, fontWeight: 800, color: '#16324a' }}>{col.title}</div>

                  <div style={{ fontSize: 12, color: '#475467' }}>
                    {col.participants.map((p) => `${p.displayName} (${p.completedCount})`).join(' · ')}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
                  {col.canRespond && (
                    <>
                      <button
                        type="button"
                        disabled={busyId !== null}
                        data-testid="habit-collab-accept"
                        onClick={() => void runAction(col.id, () => collaborationApi.respondCollaboration(col.id, true))}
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
                        disabled={busyId !== null}
                        data-testid="habit-collab-reject"
                        onClick={() => void runAction(col.id, () => collaborationApi.respondCollaboration(col.id, false))}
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
                    </>
                  )}
                  {col.myStatus === 'ACCEPTED' && col.myParticipantQuestId && (
                    <button
                      type="button"
                      data-testid="habit-collab-execute-btn"
                      onClick={() => navigate(`/work/tasks/${encodeURIComponent(col.myParticipantQuestId!)}`)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '6px 12px',
                        borderRadius: 999,
                        border: 'none',
                        background: '#f26b3a',
                        color: '#fff',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Thực hiện ngay <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 3. Challenge Detail Modal */}
      {activeDetailChallenge && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Chi tiết thách đấu ${activeDetailChallenge.title}`}
          data-testid="habit-challenge-detail-modal"
          onClick={() => setDetailChallengeId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 120,
            background: 'rgba(22, 50, 74, 0.45)',
            display: 'grid',
            placeItems: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 480,
              borderRadius: 22,
              background: '#fffdf9',
              border: '1px solid #eadfce',
              boxShadow: '0 22px 48px rgba(22, 50, 74, 0.24)',
              padding: 22,
              display: 'flex',
              flexDirection: 'column',
              gap: 14
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: activeDetailChallenge.mode === 'GROUP' ? '#eef4fa' : '#fff3eb',
                    color: activeDetailChallenge.mode === 'GROUP' ? '#16324a' : '#c2410c',
                    fontSize: 11.5,
                    fontWeight: 800
                  }}
                >
                  <Swords size={12} aria-hidden="true" />
                  {activeDetailChallenge.mode === 'GROUP' ? 'Thách đấu Nhóm · 0 Xu' : 'Thách đấu Duo · 0 Xu'}
                </span>
                <h3 style={{ margin: '8px 0 2px', fontSize: 18, fontWeight: 800, color: '#16324a' }}>
                  {activeDetailChallenge.title}
                </h3>
                {activeDetailChallenge.description && (
                  <p style={{ margin: 0, fontSize: 13, color: '#475467' }}>{activeDetailChallenge.description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Đóng chi tiết thách đấu"
                onClick={() => setDetailChallengeId(null)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 999,
                  border: '1px solid #eadfce',
                  background: '#fff',
                  color: '#16324a',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div style={{ padding: '10px 12px', borderRadius: 12, background: '#faf6ef', border: '1px solid #efe6d7' }}>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>Thời gian</div>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: '#16324a', marginTop: 2 }}>
                  {formatDateVi(activeDetailChallenge.startAt)} → {formatDateVi(activeDetailChallenge.endAt)}
                </div>
                <div style={{ fontSize: 11.5, color: '#9a4d12', marginTop: 2 }}>
                  {formatRemaining(activeDetailChallenge.remainingMs)}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: 12, background: '#faf6ef', border: '1px solid #efe6d7' }}>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>Trạng thái &amp; Mục tiêu</div>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: '#16324a', marginTop: 2 }}>
                  {CHALLENGE_STATUS_VI[activeDetailChallenge.status] || activeDetailChallenge.status} · Mục tiêu {activeDetailChallenge.targetCount} lượt
                </div>
                <div style={{ fontSize: 11.5, color: '#0f766e', marginTop: 2 }}>
                  {activeDetailChallenge.outcome ? OUTCOME_VI[activeDetailChallenge.outcome] || activeDetailChallenge.outcome : 'Không đặt cược Xu (0 Xu)'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#16324a' }}>Bảng xếp hạng thành viên</div>
              {activeDetailChallenge.members.map((m, idx) => {
                const mpct =
                  activeDetailChallenge.targetCount > 0
                    ? Math.min(100, Math.round((m.progress / activeDetailChallenge.targetCount) * 100))
                    : 0
                return (
                  <div
                    key={m.userId}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 12,
                      background: '#fff',
                      border: '1px solid #efe6d7',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong style={{ color: '#16324a' }}>
                        #{idx + 1} {m.displayName} (@{m.username})
                      </strong>
                      <span style={{ fontWeight: 800, color: '#0f766e' }}>
                        {m.progress}/{activeDetailChallenge.targetCount} lượt ({mpct}%)
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: '#f0e7d8', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${mpct}%`, background: '#168c78', borderRadius: 999 }} />
                    </div>
                  </div>
                )
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              {activeDetailChallenge.myParticipantQuestId &&
                activeDetailChallenge.status === 'ACTIVE' &&
                activeDetailChallenge.myStatus === 'ACCEPTED' && (
                  <button
                    type="button"
                    data-testid="habit-challenge-modal-execute"
                    onClick={() => {
                      const qid = activeDetailChallenge.myParticipantQuestId!
                      setDetailChallengeId(null)
                      navigate(`/work/tasks/${encodeURIComponent(qid)}`)
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '8px 16px',
                      borderRadius: 999,
                      border: 'none',
                      background: '#f26b3a',
                      color: '#fff',
                      fontSize: 13,
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    Thực hiện hoạt động <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                )}
              <button
                type="button"
                onClick={() => setDetailChallengeId(null)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  border: '1px solid #e0d4c0',
                  background: '#fff',
                  color: '#16324a',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
