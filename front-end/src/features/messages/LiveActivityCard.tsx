import { useState } from 'react'
import { ArrowUpRight, Award, Check, Flame, Share2, Swords, Target, Users, X } from 'lucide-react'
import { collaborationApi, type ActivityCardDto } from '@/services/api/collaborationApi'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { SharedActivityDetailModal } from './SharedActivityDetailModal'

function SharedProofImage({ url }: { url: string }) {
  const src = usePrivatePhoto(url)
  if (!src) return null
  return (
    <img
      src={src}
      alt="Ảnh minh chứng hoàn thành"
      data-testid="messenger-activity-proof-image"
      style={{
        width: '100%',
        maxHeight: 170,
        objectFit: 'cover',
        borderRadius: 10,
        display: 'block',
        marginTop: 4,
        border: '1px solid #eadfce',
      }}
    />
  )
}

export interface LiveActivityCardProps {
  card: ActivityCardDto
  onMutated?: () => Promise<void> | void
}

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Đang mở',
  ACCEPTED: 'Đã chấp nhận',
  REJECTED: 'Đã từ chối',
  CANCELED: 'Đã hủy',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn',
  UPCOMING: 'Chờ chấp nhận',
  ACTIVE: 'Đang diễn ra',
  COMPLETED: 'Hoàn tất',
  PENDING: 'Đang chờ',
  INVITED: 'Được mời',
  JOINED: 'Đã tham gia',
  DECLINED: 'Từ chối',
}

export function LiveActivityCard({ card, onMutated }: LiveActivityCardProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  if (card.unavailable) {
    return (
      <div
        data-testid="messenger-activity-card-unavailable"
        style={{
          width: '100%',
          maxWidth: 280,
          padding: '10px 12px',
          borderRadius: 12,
          border: '1px dashed #d5cab8',
          background: '#faf6ef',
          color: '#667085',
          fontSize: 12.5,
        }}
      >
        Hoạt động không còn khả dụng hoặc bạn không có quyền xem.
      </div>
    )
  }

  const runAction = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      await onMutated?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại.')
    } finally {
      setBusy(false)
    }
  }

  const headerInfo = (() => {
    switch (card.refType) {
      case 'COMPLETED_EXECUTION':
        return { icon: Flame, label: 'Hoạt động đã hoàn thành', color: '#c2410c', bg: '#fff4eb' }
      case 'COLLABORATION':
        return { icon: Users, label: card.activityKind === 'HABIT' ? 'Lời mời đồng hành Habit' : 'Lời mời đồng hành Task', color: '#0f766e', bg: '#ecfdf5' }
      case 'CHALLENGE':
        return { icon: Swords, label: card.mode === 'GROUP' ? 'Thách đấu nhóm (0 Xu)' : 'Thách đấu Duo (0 Xu)', color: '#16324a', bg: '#eef4fa' }
      case 'GROUP_QUEST':
        return { icon: Target, label: 'Quest nhóm hợp tác', color: '#168c78', bg: '#ecfdf5' }
      case 'QUEST':
        return { icon: Award, label: 'Chia sẻ Quest', color: '#9a4d12', bg: '#fff8ec' }
      case 'HABIT':
        return { icon: Share2, label: 'Chia sẻ Habit', color: '#0f766e', bg: '#ecfdf5' }
      default:
        return { icon: Share2, label: 'Chia sẻ Task', color: '#16324a', bg: '#f8f5ef' }
    }
  })()

  const Icon = headerInfo.icon

  return (
    <div
      data-testid="messenger-activity-card"
      data-ref-type={card.refType}
      data-ref-id={card.refId}
      style={{
        width: '100%',
        maxWidth: 288,
        boxSizing: 'border-box',
        padding: '11px 13px',
        borderRadius: 14,
        border: '1px solid #eadfce',
        background: '#fffdf9',
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        boxShadow: '0 4px 12px rgba(22, 50, 74, 0.06)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '2px 8px',
            borderRadius: 999,
            background: headerInfo.bg,
            color: headerInfo.color,
            fontSize: 11,
            fontWeight: 700,
          }}
        >
          <Icon size={12} aria-hidden="true" />
          <span>{headerInfo.label}</span>
        </span>
        {card.status && (
          <span
            data-testid="activity-card-status"
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: '#475467',
            }}
          >
            {STATUS_LABELS[card.status] ?? card.status}
          </span>
        )}
      </div>

      {card.title && (
        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a', lineHeight: 1.35 }}>
          {card.title}
        </div>
      )}

      {card.refType === 'QUEST' && typeof card.progress === 'number' && (
        <div style={{ fontSize: 12, color: '#475467' }}>
          Tiến độ hiện tại: <strong style={{ color: '#16324a' }}>{Math.round(card.progress)}%</strong>
        </div>
      )}

      {card.refType === 'COMPLETED_EXECUTION' && card.proofUrl && (
        <SharedProofImage url={card.proofUrl} />
      )}

      {card.refType === 'COLLABORATION' && card.participants && (
        <div style={{ fontSize: 12, color: '#475467' }}>
          Tham gia: <strong>{card.participants.filter((p) => p.status === 'ACCEPTED').length}/{card.participants.length}</strong>
          {' • '}
          Hoàn thành: <strong>{card.participants.reduce((a, p) => a + p.completedCount, 0)}</strong>
        </div>
      )}

      {card.refType === 'CHALLENGE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, color: '#475467' }}>
          <div>
            Mục tiêu: <strong style={{ color: '#16324a' }}>{card.targetCount ?? 1} lượt</strong> • Không cược Xu
          </div>
          {card.members && (
            <div>
              Tham gia: <strong>{card.members.filter((m) => m.status === 'ACCEPTED' || m.status === 'JOINED').length}/{card.members.length}</strong>
              {' • '}
              Điểm cao nhất: <strong>{Math.max(0, ...card.members.map((m) => m.progress))}</strong>
            </div>
          )}
          {card.outcome && (
            <div style={{ fontWeight: 700, color: '#0f766e' }}>
              Kết quả: {card.outcome === 'WIN' ? 'Có người chiến thắng' : card.outcome === 'TIE' ? 'Hòa' : card.outcome === 'INCOMPLETE' ? 'Chưa đạt mục tiêu' : card.outcome}
            </div>
          )}
        </div>
      )}

      {card.refType === 'GROUP_QUEST' && card.participants && (
        <div style={{ fontSize: 12, color: '#475467' }}>
          Thành viên hợp tác: <strong>{card.participants.filter((p) => p.status === 'ACCEPTED').length}/{card.participants.length}</strong>
          {' • '}
          Đóng góp: <strong>{card.totalCompletedCount ?? 0} lượt</strong>
        </div>
      )}

      {error && (
        <div style={{ fontSize: 11.5, color: '#b42318', fontWeight: 600 }}>{error}</div>
      )}

      {/* Interactive Actions */}
      {card.refType === 'COLLABORATION' && (card.canRespond || card.canCancel) && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
          {card.canRespond && (
            <>
              <button
                type="button"
                disabled={busy}
                data-testid="activity-collab-accept"
                onClick={() => runAction(() => collaborationApi.respondCollaboration(card.refId, true))}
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
                disabled={busy}
                data-testid="activity-collab-reject"
                onClick={() => runAction(() => collaborationApi.respondCollaboration(card.refId, false))}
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
          {card.canCancel && (
            <button
              type="button"
              disabled={busy}
              data-testid="activity-collab-cancel"
              onClick={() => runAction(() => collaborationApi.cancelCollaboration(card.refId))}
              style={{
                padding: '5px 10px',
                borderRadius: 8,
                border: '1px solid #fecdca',
                background: '#fef3f2',
                color: '#b42318',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Hủy lời mời
            </button>
          )}
        </div>
      )}

      {card.refType === 'CHALLENGE' && (card.canRespond || card.canCancel) && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
          {card.canRespond && (
            <>
              <button
                type="button"
                disabled={busy}
                data-testid="activity-challenge-accept"
                onClick={() => runAction(() => collaborationApi.respondChallenge(card.refId, true))}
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
                disabled={busy}
                data-testid="activity-challenge-reject"
                onClick={() => runAction(() => collaborationApi.respondChallenge(card.refId, false))}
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
          {card.canCancel && (
            <button
              type="button"
              disabled={busy}
              data-testid="activity-challenge-cancel"
              onClick={() => runAction(() => collaborationApi.cancelChallenge(card.refId))}
              style={{
                padding: '5px 10px',
                borderRadius: 8,
                border: '1px solid #fecdca',
                background: '#fef3f2',
                color: '#b42318',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Hủy thách đấu
            </button>
          )}
        </div>
      )}

      {card.refType === 'GROUP_QUEST' && card.canRespond && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
          <button
            type="button"
            disabled={busy}
            data-testid="activity-gq-accept"
            onClick={() => runAction(() => collaborationApi.respondGroupQuest(card.refId, true))}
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
            disabled={busy}
            data-testid="activity-gq-reject"
            onClick={() => runAction(() => collaborationApi.respondGroupQuest(card.refId, false))}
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
        </div>
      )}
      {card.messageId && (
        <button
          type="button"
          data-testid="activity-card-open-detail"
          onClick={() => setDetailOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            alignSelf: 'flex-start',
            padding: '4px 0',
            border: 'none',
            background: 'transparent',
            color: '#f26b3a',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <span>Xem chi tiết</span>
          <ArrowUpRight size={13} aria-hidden="true" />
        </button>
      )}
      {detailOpen && card.messageId && (
        <SharedActivityDetailModal
          messageId={card.messageId}
          onClose={() => setDetailOpen(false)}
        />
      )}
    </div>
  )
}
