import { useEffect, useState, type FormEvent } from 'react'
import { Flame, Share2, X } from 'lucide-react'
import { messagesApi, type ConversationDto } from '@/services/api/messagesApi'
import { collaborationApi } from '@/services/api/collaborationApi'
import { useAuthStore } from '@/stores/authStore'

export interface LiveTaskShareModalProps {
  open: boolean
  taskId: string
  taskTitle: string
  isHabit: boolean
  completedExecutionId?: string | null
  hasProof?: boolean
  onClose: () => void
}

export function LiveTaskShareModal({
  open,
  taskId,
  taskTitle,
  isHabit,
  completedExecutionId = null,
  hasProof = false,
  onClose,
}: LiveTaskShareModalProps) {
  const userId = useAuthStore((s) => s.user?.id)
  const [conversations, setConversations] = useState<ConversationDto[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedConvId, setSelectedConvId] = useState('')
  const [mode, setMode] = useState<'COMPLETED' | 'ACTIVITY'>(completedExecutionId ? 'COMPLETED' : 'ACTIVITY')
  const [includeProof, setIncludeProof] = useState(true)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setMode(completedExecutionId ? 'COMPLETED' : 'ACTIVITY')
    setFeedback(null)
    setError(null)
    setLoading(true)
    messagesApi
      .getConversations()
      .then((list) => {
        const writable = list.filter((c) => c.canSend !== false)
        setConversations(writable)
        if (writable[0]) setSelectedConvId(writable[0].id)
      })
      .catch(() => setError('Không thể tải danh sách hội thoại Messenger.'))
      .finally(() => setLoading(false))
  }, [open, completedExecutionId])

  if (!open) return null

  const labelFor = (c: ConversationDto) => {
    if (c.type === 'GROUP') return c.name || 'Nhóm trò chuyện'
    const peer = c.members.find((m) => m.userId !== userId)
    return peer?.user?.profile?.displayName || peer?.user?.username || 'Bạn bè'
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedConvId) return
    setBusy(true)
    setError(null)
    setFeedback(null)
    try {
      if (mode === 'COMPLETED' && completedExecutionId) {
        const res = await collaborationApi.shareActivity({
          conversationId: selectedConvId,
          refType: 'COMPLETED_EXECUTION',
          refId: completedExecutionId,
          includeProof: Boolean(hasProof && includeProof),
          content: note.trim() || undefined,
        })
        setFeedback(
          res.socialStreak?.status === 'ACTIVE'
            ? `Đã chia sẻ hoàn thành! Chuỗi đồng hành hiện tại: ${res.socialStreak.currentStreak} ngày.`
            : res.socialStreak
              ? `Đã chia sẻ hoàn thành! Tiến độ Chuỗi đồng hành: ${res.socialStreak.formationDays}/3 ngày.`
              : 'Đã chia sẻ hoạt động hoàn thành vào Messenger.'
        )
      } else {
        await collaborationApi.shareActivity({
          conversationId: selectedConvId,
          refType: isHabit ? 'HABIT' : 'TASK',
          refId: taskId,
          content: note.trim() || undefined,
        })
        setFeedback('Đã chia sẻ vào hội thoại Messenger.')
      }
      setNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể chia sẻ vào Messenger.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chia sẻ vào Messenger"
      data-testid="live-task-share-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(22, 50, 74, 0.44)',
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
          maxWidth: 460,
          borderRadius: 18,
          background: '#fffdf9',
          border: '1px solid #eadfce',
          boxShadow: '0 22px 50px rgba(22, 50, 74, 0.22)',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 13,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#16324a' }}>
              Chia sẻ vào Messenger
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#667085' }}>{taskTitle}</p>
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
              color: '#475467',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>

        {completedExecutionId && (
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setMode('COMPLETED')}
              style={{
                flex: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                padding: '7px 10px',
                borderRadius: 10,
                border: mode === 'COMPLETED' ? '1px solid #f26b3a' : '1px solid #dfd3c0',
                background: mode === 'COMPLETED' ? '#fff3eb' : '#ffffff',
                color: mode === 'COMPLETED' ? '#c2410c' : '#475467',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Flame size={13} /> Chia sẻ hoàn thành (Chuỗi)
            </button>
            <button
              type="button"
              onClick={() => setMode('ACTIVITY')}
              style={{
                flex: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                padding: '7px 10px',
                borderRadius: 10,
                border: mode === 'ACTIVITY' ? '1px solid #168c78' : '1px solid #dfd3c0',
                background: mode === 'ACTIVITY' ? '#ecfdf5' : '#ffffff',
                color: mode === 'ACTIVITY' ? '#0f766e' : '#475467',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Share2 size={13} /> Chia sẻ {isHabit ? 'Habit' : 'Task'}
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            style={{
              padding: '8px 11px',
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

        {feedback && (
          <div
            role="status"
            data-testid="live-task-share-feedback"
            style={{
              padding: '8px 11px',
              borderRadius: 10,
              background: '#ecfdf3',
              border: '1px solid #abefc6',
              color: '#067647',
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            {feedback}
          </div>
        )}

        {loading ? (
          <div style={{ padding: 14, textAlign: 'center', color: '#667085', fontSize: 13 }}>
            Đang tải hội thoại…
          </div>
        ) : conversations.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: '#667085' }}>
            Chưa có hội thoại Messenger nào. Hãy nhắn tin với bạn bè trước rồi quay lại chia sẻ nhé.
          </p>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: '#16324a' }}>
              Chọn hội thoại nhận
            </label>
            <select
              data-testid="live-task-share-conv-select"
              value={selectedConvId}
              onChange={(e) => setSelectedConvId(e.target.value)}
              style={{
                padding: '9px 11px',
                borderRadius: 10,
                border: '1px solid #dfd3c0',
                fontSize: 13,
              }}
            >
              {conversations.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.type === 'GROUP' ? `[Nhóm] ${labelFor(c)}` : labelFor(c)}
                </option>
              ))}
            </select>

            {mode === 'COMPLETED' && completedExecutionId && hasProof && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#16324a' }}>
                <input
                  type="checkbox"
                  checked={includeProof}
                  onChange={(e) => setIncludeProof(e.target.checked)}
                />
                <span>Đính kèm ảnh minh chứng (chỉ thành viên hội thoại xem được)</span>
              </label>
            )}

            <input
              type="text"
              placeholder="Lời nhắn kèm theo (tuỳ chọn)..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={240}
              style={{
                padding: '9px 11px',
                borderRadius: 10,
                border: '1px solid #dfd3c0',
                fontSize: 13,
              }}
            />

            <button
              type="submit"
              disabled={busy || !selectedConvId}
              data-testid="live-task-share-submit"
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                border: 'none',
                background: '#f26b3a',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: 13.5,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {busy ? 'Đang chia sẻ…' : 'Chia sẻ ngay'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
