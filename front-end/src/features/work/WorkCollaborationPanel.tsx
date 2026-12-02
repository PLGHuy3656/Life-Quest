import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, Check, Clock, Swords, Target, Users, X } from 'lucide-react'
import { collaborationApi, type WorkHubCollaborationDto } from '@/services/api/collaborationApi'
import { useAuthStore } from '@/stores/authStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'

function formatRemaining(ms: number): string {
  if (ms <= 0) return 'Đã hết hạn'
  const hours = Math.floor(ms / (1000 * 60 * 60))
  const days = Math.floor(hours / 24)
  if (days > 0) return `Còn ${days} ngày ${hours % 24} giờ`
  return `Còn ${Math.max(1, hours)} giờ`
}

export function WorkCollaborationPanel({ onMutated }: { onMutated?: () => void }) {
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const isMockSession = useMockProfileStore((s) => s.isMockSession)
  const [hub, setHub] = useState<WorkHubCollaborationDto | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadHub = useCallback(async () => {
    if (!isAuthenticated || isMockSession) return
    try {
      const data = await collaborationApi.getHub()
      if (data && Array.isArray(data.collaborations) && Array.isArray(data.challenges) && Array.isArray(data.groupQuests)) {
        setHub(data)
      }
    } catch {
      // Silently preserve empty state when endpoint is unavailable
    }
  }, [isAuthenticated, isMockSession])

  useEffect(() => {
    void loadHub()
  }, [loadHub])

  if (!isAuthenticated || isMockSession || !hub) return null
  const collaborations = Array.isArray(hub.collaborations) ? hub.collaborations : []
  const challenges = Array.isArray(hub.challenges) ? hub.challenges : []
  const groupQuests = Array.isArray(hub.groupQuests) ? hub.groupQuests : []
  const totalItems = collaborations.length + challenges.length + groupQuests.length
  if (totalItems === 0) return null

  const runAction = async (id: string, fn: () => Promise<unknown>) => {
    setBusyId(id)
    setError(null)
    try {
      await fn()
      await loadHub()
      onMutated?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section
      data-testid="work-collaboration-panel"
      aria-label="Đồng hành & Thách đấu"
      style={{
        marginBottom: 18,
        padding: 16,
        borderRadius: 18,
        border: '1px solid #eadfce',
        background: '#fffdf9',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Users size={16} color="#168c78" />
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#16324a' }}>
            Đồng hành & Thách đấu ({totalItems})
          </h2>
        </div>
        <span style={{ fontSize: 12, color: '#667085' }}>
          Hoàn thành nhiệm vụ của bạn để tự động cập nhật tiến độ chung
        </span>
      </div>

      {error && (
        <div role="alert" style={{ fontSize: 12.5, color: '#b42318', fontWeight: 600 }}>
          {error}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 10 }}>
        {/* Collaborations */}
        {hub.collaborations.map((c) => (
          <article
            key={c.id}
            data-testid="work-collab-card"
            data-collab-id={c.id}
            style={{
              padding: 13,
              borderRadius: 14,
              border: '1px solid #e5dac7',
              background: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              gap: 7,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: '#ecfdf5',
                  color: '#0f766e',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                <Users size={11} /> Đồng hành · {c.activityKind === 'HABIT' ? 'Habit' : 'Task'}
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#475467' }}>{c.myStatus}</span>
            </div>

            <div style={{ fontSize: 14, fontWeight: 800, color: '#16324a' }}>{c.title}</div>
            <div style={{ fontSize: 12, color: '#475467' }}>
              {c.participants.map((p) => `${p.displayName} (${p.completedCount})`).join(' · ')}
            </div>
            <div style={{ fontSize: 12, color: '#16324a' }}>
              Tổng hoàn thành chung: <strong>{c.totalCompletedCount}</strong> lượt
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
              {c.canRespond && (
                <>
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    data-testid="work-collab-accept"
                    onClick={() => runAction(c.id, () => collaborationApi.respondCollaboration(c.id, true))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#168c78',
                      color: '#ffffff',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Check size={12} /> Chấp nhận
                  </button>
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => runAction(c.id, () => collaborationApi.respondCollaboration(c.id, false))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: '1px solid #dfd3c0',
                      background: '#ffffff',
                      color: '#475467',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <X size={12} /> Từ chối
                  </button>
                </>
              )}
              {c.myStatus === 'ACCEPTED' && c.myParticipantQuestId && (
                <button
                  type="button"
                  data-testid="work-collab-execute-btn"
                  onClick={() => navigate(`/work/tasks/${c.myParticipantQuestId}`)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 10px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#f26b3a',
                    color: '#ffffff',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span>Thực hiện ngay</span>
                  <ArrowUpRight size={12} />
                </button>
              )}
            </div>
          </article>
        ))}

        {/* Challenges (Duo & Group — 0 Coin wagering) */}
        {hub.challenges.map((ch) => (
          <article
            key={ch.id}
            data-testid="work-challenge-card"
            data-challenge-id={ch.id}
            style={{
              padding: 13,
              borderRadius: 14,
              border: '1px solid #e5dac7',
              background: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              gap: 7,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: '#eef4fa',
                  color: '#16324a',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                <Swords size={11} /> {ch.mode === 'GROUP' ? 'Thách đấu nhóm' : 'Thách đấu Duo'} · 0 Xu
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#475467' }}>{ch.status}</span>
            </div>

            <div style={{ fontSize: 14, fontWeight: 800, color: '#16324a' }}>{ch.title}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475467' }}>
              <Clock size={12} />
              <span>{formatRemaining(ch.remainingMs)}</span>
              <span>• Mục tiêu: <strong>{ch.targetCount}</strong> lượt</span>
            </div>
            <div style={{ fontSize: 12, color: '#16324a' }}>
              {ch.members.map((m) => `${m.displayName}: ${m.progress}đ`).join(' · ')}
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
              {ch.canRespond && (
                <>
                  <button
                    type="button"
                    disabled={busyId === ch.id}
                    data-testid="work-challenge-accept"
                    onClick={() => runAction(ch.id, () => collaborationApi.respondChallenge(ch.id, true))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#f26b3a',
                      color: '#ffffff',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Check size={12} /> Chấp nhận
                  </button>
                  <button
                    type="button"
                    disabled={busyId === ch.id}
                    onClick={() => runAction(ch.id, () => collaborationApi.respondChallenge(ch.id, false))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: '1px solid #dfd3c0',
                      background: '#ffffff',
                      color: '#475467',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <X size={12} /> Từ chối
                  </button>
                </>
              )}
              {ch.myStatus === 'ACCEPTED' && ch.myParticipantQuestId && ch.status === 'ACTIVE' && (
                <button
                  type="button"
                  data-testid="work-challenge-execute-btn"
                  onClick={() => navigate(`/work/tasks/${ch.myParticipantQuestId}`)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 10px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#16324a',
                    color: '#ffffff',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span>Thực hiện ngay</span>
                  <ArrowUpRight size={12} />
                </button>
              )}
              {ch.canFinalize && (
                <button
                  type="button"
                  disabled={busyId === ch.id}
                  onClick={() => runAction(ch.id, () => collaborationApi.finalizeChallenge(ch.id))}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 8,
                    border: '1px solid #168c78',
                    background: '#ecfdf5',
                    color: '#0f766e',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Chốt kết quả
                </button>
              )}
            </div>
          </article>
        ))}

        {/* Cooperative Group Quests */}
        {hub.groupQuests.map((gq) => (
          <article
            key={gq.id}
            data-testid="work-group-quest-card"
            data-group-quest-id={gq.id}
            style={{
              padding: 13,
              borderRadius: 14,
              border: '1px solid #e5dac7',
              background: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              gap: 7,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: '#fff8ec',
                  color: '#9a4d12',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                <Target size={11} /> Quest nhóm · {gq.conversationName}
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#475467' }}>{gq.myStatus}</span>
            </div>

            <div style={{ fontSize: 14, fontWeight: 800, color: '#16324a' }}>{gq.title}</div>
            <div style={{ fontSize: 12, color: '#475467' }}>
              Đóng góp chung: <strong>{gq.totalCompletedCount}</strong> lượt · {gq.participants.filter((p) => p.status === 'ACCEPTED').length}/{gq.participants.length} thành viên
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
              {gq.canRespond && (
                <>
                  <button
                    type="button"
                    disabled={busyId === gq.id}
                    data-testid="work-gq-accept"
                    onClick={() => runAction(gq.id, () => collaborationApi.respondGroupQuest(gq.id, true))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#168c78',
                      color: '#ffffff',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Check size={12} /> Tham gia Quest
                  </button>
                  <button
                    type="button"
                    disabled={busyId === gq.id}
                    onClick={() => runAction(gq.id, () => collaborationApi.respondGroupQuest(gq.id, false))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: '1px solid #dfd3c0',
                      background: '#ffffff',
                      color: '#475467',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <X size={12} /> Từ chối
                  </button>
                </>
              )}
              {gq.myStatus === 'ACCEPTED' && gq.myParticipantQuestId && (
                <button
                  type="button"
                  data-testid="work-gq-execute-btn"
                  onClick={() => navigate(`/work/tasks/${gq.myParticipantQuestId}`)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 10px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#168c78',
                    color: '#ffffff',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span>Đóng góp ngay</span>
                  <ArrowUpRight size={12} />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
