import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Flame, Search, Share2, Users, X } from 'lucide-react'
import { messagesApi, type ConversationDto } from '@/services/api/messagesApi'
import { collaborationApi } from '@/services/api/collaborationApi'
import { useAuthStore } from '@/stores/authStore'

export interface LiveTaskShareModalProps {
  open: boolean
  taskId: string
  taskTitle: string
  isHabit?: boolean
  resourceKind?: 'TASK' | 'HABIT' | 'QUEST'
  completedExecutionId?: string | null
  hasProof?: boolean
  onClose: () => void
}

export function LiveTaskShareModal({
  open,
  taskId,
  taskTitle,
  isHabit = false,
  resourceKind,
  completedExecutionId = null,
  hasProof = false,
  onClose,
}: LiveTaskShareModalProps) {
  const userId = useAuthStore((s) => s.user?.id)
  const resolvedKind: 'TASK' | 'HABIT' | 'QUEST' = resourceKind ?? (isHabit ? 'HABIT' : 'TASK')
  const [conversations, setConversations] = useState<ConversationDto[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedConvId, setSelectedConvId] = useState('')
  const [mode, setMode] = useState<'COMPLETED' | 'ACTIVITY' | 'INVITE'>(
    completedExecutionId && resolvedKind !== 'QUEST' ? 'COMPLETED' : 'ACTIVITY'
  )
  const [includeProof, setIncludeProof] = useState(true)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setMode(completedExecutionId && resolvedKind !== 'QUEST' ? 'COMPLETED' : 'ACTIVITY')
    setFeedback(null)
    setError(null)
    setSearch('')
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
  }, [open, completedExecutionId, resolvedKind])

  const labelFor = (c: ConversationDto) => {
    if (c.type === 'GROUP') return c.name || 'Nhóm trò chuyện'
    const peer = c.members.find((m) => m.userId !== userId)
    return peer?.user?.profile?.displayName || peer?.user?.username || 'Bạn bè'
  }

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter((c) => labelFor(c).toLowerCase().includes(q))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, search, userId])

  if (!open) return null

  const selectedConv = conversations.find((c) => c.id === selectedConvId) ?? null
  const kindLabel = resolvedKind === 'QUEST' ? 'Quest' : resolvedKind === 'HABIT' ? 'Habit' : 'Task'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedConvId || !selectedConv) return
    setBusy(true)
    setError(null)
    setFeedback(null)
    try {
      if (mode === 'COMPLETED' && completedExecutionId && resolvedKind !== 'QUEST') {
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
      } else if (mode === 'INVITE') {
        const invitees = selectedConv.members
          .map((m) => m.userId)
          .filter((uid) => uid && uid !== userId)
        if (invitees.length === 0) {
          setError('Không tìm thấy thành viên hợp lệ trong hội thoại này.')
          return
        }
        if (resolvedKind === 'QUEST') {
          if (selectedConv.type !== 'GROUP') {
            setError('Quest nhóm hợp tác yêu cầu chọn một hội thoại nhóm.')
            return
          }
          await collaborationApi.createGroupQuest({
            conversationId: selectedConvId,
            goalId: taskId,
            inviteeIds: invitees,
          })
          setFeedback('Đã gửi lời mời Quest nhóm vào hội thoại!')
        } else {
          await collaborationApi.createCollaboration({
            conversationId: selectedConvId,
            sourceQuestId: taskId,
            inviteeIds: invitees,
          })
          setFeedback('Đã gửi lời mời đồng hành! Khi bạn bè chấp nhận, hoạt động sẽ xuất hiện trong Công việc.')
        }
      } else {
        await collaborationApi.shareActivity({
          conversationId: selectedConvId,
          refType: resolvedKind,
          refId: taskId,
          content: note.trim() || undefined,
        })
        setFeedback(`Đã chia sẻ ${kindLabel} vào hội thoại Messenger.`)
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
        zIndex: 90,
        background: 'rgba(22, 50, 74, 0.44)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 480,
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
              Chia sẻ & Đồng hành ({kindLabel})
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

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {completedExecutionId && resolvedKind !== 'QUEST' && (
            <button
              type="button"
              data-testid="live-share-mode-completed"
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
              <Flame size={13} /> Giữ Chuỗi
            </button>
          )}
          <button
            type="button"
            data-testid="live-share-mode-activity"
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
            <Share2 size={13} /> Chia sẻ {kindLabel}
          </button>
          <button
            type="button"
            data-testid="live-share-mode-invite"
            onClick={() => setMode('INVITE')}
            style={{
              flex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              padding: '7px 10px',
              borderRadius: 10,
              border: mode === 'INVITE' ? '1px solid #16324a' : '1px solid #dfd3c0',
              background: mode === 'INVITE' ? '#eef4fa' : '#ffffff',
              color: mode === 'INVITE' ? '#16324a' : '#475467',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Users size={13} /> {resolvedKind === 'QUEST' ? 'Mời Quest nhóm' : 'Mời đồng hành'}
          </button>
        </div>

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
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#98a2b3' }}
              />
              <input
                type="text"
                placeholder="Tìm bạn bè hoặc nhóm..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '8px 10px 8px 30px',
                  borderRadius: 10,
                  border: '1px solid #dfd3c0',
                  fontSize: 12.5,
                }}
              />
            </div>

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
              {filteredConversations.map((c) => (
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

            {mode !== 'INVITE' && (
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
            )}

            <button
              type="submit"
              disabled={busy || !selectedConvId}
              data-testid="live-task-share-submit"
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                border: 'none',
                background: mode === 'INVITE' ? '#16324a' : '#f26b3a',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: 13.5,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {busy
                ? 'Đang xử lý…'
                : mode === 'INVITE'
                  ? 'Gửi lời mời ngay'
                  : 'Chia sẻ ngay'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
