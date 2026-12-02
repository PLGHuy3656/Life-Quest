import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, Award, Flame, Swords, Users, X } from 'lucide-react'
import { collaborationApi, type AuthorizedSharedDetailDto } from '@/services/api/collaborationApi'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'

function DetailProofPhoto({ url }: { url: string }) {
  const src = usePrivatePhoto(url)
  if (!src) return null
  return (
    <img
      src={src}
      alt="Ảnh minh chứng chia sẻ"
      data-testid="shared-detail-proof-img"
      style={{
        width: '100%',
        maxHeight: 240,
        objectFit: 'cover',
        borderRadius: 12,
        border: '1px solid #eadfce',
      }}
    />
  )
}

export interface SharedActivityDetailModalProps {
  messageId: string | null
  onClose: () => void
}

export function SharedActivityDetailModal({ messageId, onClose }: SharedActivityDetailModalProps) {
  const navigate = useNavigate()
  const [detail, setDetail] = useState<AuthorizedSharedDetailDto | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!messageId) return
    let active = true
    setLoading(true)
    setError(null)
    setDetail(null)
    collaborationApi
      .getSharedDetail(messageId)
      .then((res) => {
        if (active) setDetail(res)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Không thể tải chi tiết hoạt động chia sẻ.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [messageId])

  if (!messageId) return null

  const openRoute = (route: string) => {
    onClose()
    navigate(route)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết hoạt động được chia sẻ"
      data-testid="shared-activity-detail-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        background: 'rgba(22, 50, 74, 0.45)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          maxHeight: '85vh',
          overflowY: 'auto',
          borderRadius: 18,
          background: '#fffdf9',
          border: '1px solid #eadfce',
          boxShadow: '0 24px 56px rgba(22, 50, 74, 0.24)',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            {detail?.refType === 'CHALLENGE' ? (
              <Swords size={16} color="#16324a" />
            ) : detail?.refType === 'COMPLETED_EXECUTION' ? (
              <Flame size={16} color="#f26b3a" />
            ) : detail?.refType === 'QUEST' ? (
              <Award size={16} color="#9a4d12" />
            ) : (
              <Users size={16} color="#0f766e" />
            )}
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#16324a' }}>
              Chi tiết hoạt động chia sẻ
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            style={{
              width: 30,
              height: 30,
              borderRadius: '50%',
              border: '1px solid #eadfce',
              background: '#ffffff',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>

        {loading && <div style={{ fontSize: 13, color: '#667085', padding: 12 }}>Đang tải chi tiết được cấp quyền…</div>}

        {error && (
          <div
            role="alert"
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              background: '#fef3f2',
              border: '1px solid #fecdca',
              color: '#b42318',
              fontSize: 12.5,
            }}
          >
            {error}
          </div>
        )}

        {detail && (
          <>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#16324a' }}>{detail.title}</div>
            <div style={{ fontSize: 12.5, color: '#475467' }}>
              Chia sẻ bởi <strong style={{ color: '#16324a' }}>{detail.sender.displayName}</strong> (@{detail.sender.username})
              {detail.status ? ` • Trạng thái: ${detail.status}` : ''}
            </div>

            {detail.description && (
              <p style={{ margin: 0, fontSize: 13, color: '#344054', lineHeight: 1.5 }}>{detail.description}</p>
            )}

            {detail.proofUrl && <DetailProofPhoto url={detail.proofUrl} />}

            {detail.milestones && detail.milestones.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#16324a' }}>Các chặng của Quest:</div>
                {detail.milestones.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 10,
                      background: '#f8f5ef',
                      fontSize: 12.5,
                      color: '#16324a',
                    }}
                  >
                    #{m.position} {m.title} ({m.status})
                  </div>
                ))}
              </div>
            )}

            {detail.participants && detail.participants.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#16324a' }}>Thành viên đồng hành:</div>
                {detail.participants.map((p) => (
                  <div
                    key={p.userId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      borderRadius: 10,
                      background: '#f8f5ef',
                      fontSize: 12.5,
                    }}
                  >
                    <span>{p.displayName} ({p.status})</span>
                    <strong>{p.completedCount} lượt</strong>
                  </div>
                ))}
              </div>
            )}

            {detail.members && detail.members.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#16324a' }}>
                  Bảng tiến độ (Mục tiêu: {detail.targetCount ?? 1} lượt • Không cược Xu):
                </div>
                {detail.members.map((m) => (
                  <div
                    key={m.userId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      borderRadius: 10,
                      background: '#f8f5ef',
                      fontSize: 12.5,
                    }}
                  >
                    <span>{m.displayName} ({m.status})</span>
                    <strong>{m.progress} điểm</strong>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              {detail.ownerRoute && (
                <button
                  type="button"
                  data-testid="shared-detail-open-owner-btn"
                  onClick={() => openRoute(detail.ownerRoute!)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '8px 13px',
                    borderRadius: 10,
                    border: 'none',
                    background: '#f26b3a',
                    color: '#ffffff',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span>Mở hoạt động của tôi</span>
                  <ArrowUpRight size={14} />
                </button>
              )}
              {detail.myParticipantQuestId && (
                <button
                  type="button"
                  data-testid="shared-detail-open-participant-btn"
                  onClick={() => openRoute(`/work/tasks/${detail.myParticipantQuestId}`)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '8px 13px',
                    borderRadius: 10,
                    border: 'none',
                    background: '#168c78',
                    color: '#ffffff',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span>Thực hiện ngay trong Công việc</span>
                  <ArrowUpRight size={14} />
                </button>
              )}
              {['COLLABORATION', 'CHALLENGE', 'GROUP_QUEST'].includes(detail.refType) && (
                <button
                  type="button"
                  onClick={() => openRoute('/work?tab=collab')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '8px 13px',
                    borderRadius: 10,
                    border: '1px solid #dfd3c0',
                    background: '#ffffff',
                    color: '#16324a',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span>Mở Đồng hành & Thách đấu</span>
                  <ArrowUpRight size={14} />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
