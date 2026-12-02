import { useEffect, useState, type FormEvent } from 'react'
import { Award, CheckCircle2, Flame, Share2, Swords, Target, Users, X } from 'lucide-react'
import {
  collaborationApi,
  type ShareableActivitiesDto,
} from '@/services/api/collaborationApi'
import type { Conversation } from './messengerTypes'

type ModalTab = 'COMPLETED' | 'SHARE' | 'COLLAB' | 'CHALLENGE' | 'GROUP_QUEST'

export interface MessengerActivityModalProps {
  conversation: Conversation
  currentUserId: string
  initialTab?: ModalTab
  onClose: () => void
  onCompleted: (feedback: string) => Promise<void> | void
}

export function MessengerActivityModal({
  conversation,
  currentUserId,
  initialTab = 'COMPLETED',
  onClose,
  onCompleted,
}: MessengerActivityModalProps) {
  const isGroup = conversation.type === 'GROUP'
  const peerMembers = conversation.members.filter((m) => m.id !== currentUserId)

  const [tab, setTab] = useState<ModalTab>(initialTab)
  const [data, setData] = useState<ShareableActivitiesDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Completed execution share state
  const [selectedExecId, setSelectedExecId] = useState('')
  const [includeProof, setIncludeProof] = useState(true)
  const [note, setNote] = useState('')

  // Activity share state
  const [shareKind, setShareKind] = useState<'TASK' | 'HABIT' | 'QUEST'>('TASK')
  const [selectedActivityId, setSelectedActivityId] = useState('')

  // Collaboration invite state
  const [collabKind, setCollabKind] = useState<'TASK' | 'HABIT'>('TASK')
  const [collabQuestId, setCollabQuestId] = useState('')
  const [selectedInvitees, setSelectedInvitees] = useState<string[]>(
    !isGroup && peerMembers[0] ? [peerMembers[0].id] : []
  )

  // Challenge state (non-wagering)
  const [challengeName, setChallengeName] = useState('')
  const [challengeDesc, setChallengeDesc] = useState('')
  const [challengeQuestId, setChallengeQuestId] = useState('')
  const [targetCount, setTargetCount] = useState(5)
  const [durationDays, setDurationDays] = useState(7)

  // Group Quest state
  const [groupGoalId, setGroupGoalId] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    collaborationApi
      .listShareable()
      .then((res) => {
        if (!active) return
        setData(res)
        if (res.completedActivities[0]) setSelectedExecId(res.completedActivities[0].executionId)
        if (res.tasks[0]) {
          setSelectedActivityId(res.tasks[0].id)
          setCollabQuestId(res.tasks[0].id)
        } else if (res.habits[0]) {
          setCollabKind('HABIT')
          setCollabQuestId(res.habits[0].id)
        }
        if (res.quests[0]) {
          setGroupGoalId(res.quests[0].id)
        }
      })
      .catch(() => {
        if (active) setError('Không thể tải danh sách hoạt động của bạn.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const toggleInvitee = (uid: string) => {
    setSelectedInvitees((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    )
  }

  const handleShareCompleted = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedExecId) return
    setBusy(true)
    setError(null)
    try {
      const exec = data?.completedActivities.find((item) => item.executionId === selectedExecId)
      await collaborationApi.shareActivity({
        conversationId: conversation.id,
        refType: 'COMPLETED_EXECUTION',
        refId: selectedExecId,
        includeProof: Boolean(exec?.hasProof && includeProof),
        content: note.trim() || undefined,
      })
      await onCompleted(
        exec?.streakEligible
          ? 'Đã chia sẻ hoạt động hoàn thành và ghi nhận đóng góp Chuỗi đồng hành!'
          : 'Đã chia sẻ hoạt động hoàn thành vào cuộc trò chuyện.'
      )
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể chia sẻ hoạt động.')
    } finally {
      setBusy(false)
    }
  }

  const handleShareActivity = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedActivityId) return
    setBusy(true)
    setError(null)
    try {
      await collaborationApi.shareActivity({
        conversationId: conversation.id,
        refType: shareKind,
        refId: selectedActivityId,
        content: note.trim() || undefined,
      })
      await onCompleted('Đã chia sẻ hoạt động vào cuộc trò chuyện.')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể chia sẻ hoạt động.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateCollab = async (e: FormEvent) => {
    e.preventDefault()
    const invitees = isGroup ? selectedInvitees : peerMembers.map((m) => m.id)
    if (!collabQuestId || invitees.length === 0) {
      setError('Vui lòng chọn hoạt động và ít nhất 1 người nhận lời mời.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await collaborationApi.createCollaboration({
        conversationId: conversation.id,
        sourceQuestId: collabQuestId,
        inviteeIds: invitees,
      })
      await onCompleted('Đã gửi lời mời đồng hành vào hội thoại.')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo lời mời đồng hành.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateChallenge = async (e: FormEvent) => {
    e.preventDefault()
    const invitees = isGroup ? selectedInvitees : peerMembers.map((m) => m.id)
    if (!challengeName.trim() || invitees.length === 0) {
      setError('Vui lòng nhập tên thử thách và chọn người tham gia.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const startAt = new Date()
      const endAt = new Date(startAt.getTime() + Math.max(1, durationDays) * 24 * 60 * 60 * 1000)
      await collaborationApi.createChallenge({
        conversationId: conversation.id,
        mode: isGroup ? 'GROUP' : 'DUO',
        name: challengeName.trim(),
        description: challengeDesc.trim() || undefined,
        sourceQuestId: challengeQuestId || undefined,
        targetCount,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        inviteeIds: invitees,
      })
      await onCompleted(
        isGroup ? 'Đã tạo Thách đấu nhóm (không đặt cược Xu).' : 'Đã gửi lời mời Thách đấu Duo.'
      )
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo thử thách.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateGroupQuest = async (e: FormEvent) => {
    e.preventDefault()
    if (!groupGoalId || selectedInvitees.length === 0) {
      setError('Vui lòng chọn Quest (Goal) và ít nhất 1 thành viên nhóm.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await collaborationApi.createGroupQuest({
        conversationId: conversation.id,
        goalId: groupGoalId,
        inviteeIds: selectedInvitees,
      })
      await onCompleted('Đã khởi tạo Quest nhóm hợp tác trong hội thoại.')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo Quest nhóm.')
    } finally {
      setBusy(false)
    }
  }

  const eligibleCompletions = (data?.completedActivities ?? []).filter((e) => e.streakEligible)
  const earlierCompletions = (data?.completedActivities ?? []).filter((e) => !e.streakEligible)
  const selectedExec = data?.completedActivities.find((e) => e.executionId === selectedExecId)

  const shareList =
    shareKind === 'TASK'
      ? data?.tasks ?? []
      : shareKind === 'HABIT'
        ? data?.habits ?? []
        : data?.quests ?? []

  const collabList = collabKind === 'TASK' ? data?.tasks ?? [] : data?.habits ?? []

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hoạt động trong hội thoại"
      data-testid="messenger-activity-modal"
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
          maxWidth: 540,
          maxHeight: '88vh',
          overflowY: 'auto',
          borderRadius: 20,
          background: '#fffdf9',
          border: '1px solid #eadfce',
          boxShadow: '0 24px 56px rgba(22, 50, 74, 0.24)',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#16324a' }}>
              Hoạt động & Đồng hành
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#667085' }}>
              Hội thoại với <strong style={{ color: '#16324a' }}>{conversation.title}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              border: '1px solid #eadfce',
              background: '#ffffff',
              color: '#475467',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {(
            [
              { id: 'COMPLETED', label: 'Giữ Chuỗi', icon: Flame },
              { id: 'SHARE', label: 'Chia sẻ', icon: Share2 },
              { id: 'COLLAB', label: 'Đồng hành', icon: Users },
              { id: 'CHALLENGE', label: isGroup ? 'Thách đấu nhóm' : 'Thách đấu Duo', icon: Swords },
              ...(isGroup ? [{ id: 'GROUP_QUEST', label: 'Quest nhóm', icon: Target }] : []),
            ] as const
          ).map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`activity-tab-${item.id.toLowerCase()}`}
                onClick={() => {
                  setTab(item.id as ModalTab)
                  setError(null)
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 11px',
                  borderRadius: 999,
                  border: active ? '1px solid #f26b3a' : '1px solid #e5dac7',
                  background: active ? '#fff3eb' : '#ffffff',
                  color: active ? '#c2410c' : '#475467',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Icon size={13} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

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
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#667085', fontSize: 13 }}>
            Đang tải hoạt động của bạn…
          </div>
        ) : (
          <>
            {/* TAB 1: Completed execution share (Social Streak) */}
            {tab === 'COMPLETED' && (
              <form onSubmit={handleShareCompleted} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: 12,
                    background: '#fff8ef',
                    border: '1px solid #f3d7b3',
                    fontSize: 12,
                    color: '#7c3f10',
                    lineHeight: 1.45,
                  }}
                >
                  Chỉ hoạt động <strong>hoàn thành trong hôm nay</strong> ({data?.businessDay}, giờ Việt Nam) mới được tính đóng góp vào <strong>Chuỗi đồng hành</strong>. Không cộng thêm XP/Xu khi chia sẻ.
                </div>

                {data && data.completedActivities.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: '#667085' }}>
                    Bạn chưa có hoạt động nào đã hoàn thành. Hãy hoàn thành 1 Task hoặc Habit trước rồi chia sẻ nhé!
                  </p>
                ) : (
                  <>
                    <label style={{ fontSize: 12.5, fontWeight: 700, color: '#16324a' }}>
                      Chọn hoạt động đã hoàn thành
                    </label>
                    <select
                      data-testid="activity-completed-select"
                      value={selectedExecId}
                      onChange={(e) => setSelectedExecId(e.target.value)}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 10,
                        border: '1px solid #dfd3c0',
                        background: '#ffffff',
                        fontSize: 13,
                        color: '#16324a',
                      }}
                    >
                      {eligibleCompletions.length > 0 && (
                        <optgroup label="Đủ điều kiện giữ Chuỗi hôm nay">
                          {eligibleCompletions.map((item) => (
                            <option key={item.executionId} value={item.executionId}>
                              🔥 {item.title} ({item.activityKind === 'HABIT' ? 'Habit' : 'Task'})
                              {item.hasProof ? ' • Có ảnh minh chứng' : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {earlierCompletions.length > 0 && (
                        <optgroup label="Hoàn thành ngày trước (Không tính vào Chuỗi hôm nay)">
                          {earlierCompletions.map((item) => (
                            <option key={item.executionId} value={item.executionId}>
                              {item.title} ({item.businessDay})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>

                    {selectedExec?.hasProof && (
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 12.5,
                          color: '#16324a',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={includeProof}
                          onChange={(e) => setIncludeProof(e.target.checked)}
                        />
                        <span>Đính kèm ảnh minh chứng gốc (chỉ thành viên hội thoại xem được)</span>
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
                      disabled={busy || !selectedExecId}
                      data-testid="activity-share-completed-submit"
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
                      {busy ? 'Đang chia sẻ…' : 'Chia sẻ hoạt động hoàn thành'}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* TAB 2: Share Task / Habit / Quest */}
            {tab === 'SHARE' && (
              <form onSubmit={handleShareActivity} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['TASK', 'HABIT', 'QUEST'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setShareKind(k)
                        const list = k === 'TASK' ? data?.tasks : k === 'HABIT' ? data?.habits : data?.quests
                        setSelectedActivityId(list?.[0]?.id ?? '')
                      }}
                      style={{
                        padding: '5px 10px',
                        borderRadius: 9,
                        border: shareKind === k ? '1px solid #168c78' : '1px solid #e5dac7',
                        background: shareKind === k ? '#ecfdf5' : '#ffffff',
                        color: shareKind === k ? '#0f766e' : '#475467',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {k === 'TASK' ? 'Task' : k === 'HABIT' ? 'Habit' : 'Quest'}
                    </button>
                  ))}
                </div>

                {shareList.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: '#667085' }}>
                    Bạn chưa có {shareKind === 'TASK' ? 'Task' : shareKind === 'HABIT' ? 'Habit' : 'Quest'} nào để chia sẻ.
                  </p>
                ) : (
                  <>
                    <select
                      data-testid="activity-share-select"
                      value={selectedActivityId}
                      onChange={(e) => setSelectedActivityId(e.target.value)}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 10,
                        border: '1px solid #dfd3c0',
                        fontSize: 13,
                      }}
                    >
                      {shareList.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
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
                      disabled={busy || !selectedActivityId}
                      data-testid="activity-share-submit"
                      style={{
                        padding: '10px 14px',
                        borderRadius: 12,
                        border: 'none',
                        background: '#168c78',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: 13.5,
                        cursor: busy ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {busy ? 'Đang gửi…' : 'Chia sẻ vào hội thoại'}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* TAB 3: Collaboration Invite */}
            {tab === 'COLLAB' && (
              <form onSubmit={handleCreateCollab} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['TASK', 'HABIT'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setCollabKind(k)
                        const list = k === 'TASK' ? data?.tasks : data?.habits
                        setCollabQuestId(list?.[0]?.id ?? '')
                      }}
                      style={{
                        padding: '5px 10px',
                        borderRadius: 9,
                        border: collabKind === k ? '1px solid #f26b3a' : '1px solid #e5dac7',
                        background: collabKind === k ? '#fff3eb' : '#ffffff',
                        color: collabKind === k ? '#c2410c' : '#475467',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {k === 'TASK' ? 'Cùng làm Task' : 'Cùng giữ Habit'}
                    </button>
                  ))}
                </div>

                <select
                  data-testid="collab-quest-select"
                  value={collabQuestId}
                  onChange={(e) => setCollabQuestId(e.target.value)}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 10,
                    border: '1px solid #dfd3c0',
                    fontSize: 13,
                  }}
                >
                  {collabList.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>

                {isGroup && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#16324a' }}>
                      Chọn thành viên được mời:
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {peerMembers.map((m) => {
                        const checked = selectedInvitees.includes(m.id)
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleInvitee(m.id)}
                            style={{
                              padding: '5px 10px',
                              borderRadius: 999,
                              border: checked ? '1px solid #168c78' : '1px solid #dfd3c0',
                              background: checked ? '#ecfdf5' : '#ffffff',
                              color: checked ? '#0f766e' : '#475467',
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {checked ? '✓ ' : '+ '}
                            {m.name}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || !collabQuestId}
                  data-testid="collab-create-submit"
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
                  {busy ? 'Đang gửi lời mời…' : 'Gửi lời mời đồng hành'}
                </button>
              </form>
            )}

            {/* TAB 4: Non-Wagering Duo / Group Challenge */}
            {tab === 'CHALLENGE' && (
              <form onSubmit={handleCreateChallenge} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '8px 11px',
                    borderRadius: 10,
                    background: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    color: '#065f46',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  <Award size={14} />
                  <span>Không đặt cược Xu • Thi đua lành mạnh dựa trên lượt hoàn thành thực tế.</span>
                </div>

                <input
                  type="text"
                  required
                  placeholder={isGroup ? 'Tên thách đấu nhóm...' : 'Tên thách đấu Duo (VD: 7 ngày đọc sách)...'}
                  value={challengeName}
                  onChange={(e) => setChallengeName(e.target.value)}
                  data-testid="challenge-name-input"
                  style={{
                    padding: '9px 11px',
                    borderRadius: 10,
                    border: '1px solid #dfd3c0',
                    fontSize: 13,
                  }}
                />
                <input
                  type="text"
                  placeholder="Mô tả ngắn (tuỳ chọn)..."
                  value={challengeDesc}
                  onChange={(e) => setChallengeDesc(e.target.value)}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 10,
                    border: '1px solid #dfd3c0',
                    fontSize: 13,
                  }}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#475467' }}>
                    Mục tiêu (số lần)
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={targetCount}
                      onChange={(e) => setTargetCount(Number(e.target.value) || 1)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 10,
                        border: '1px solid #dfd3c0',
                        fontSize: 13,
                      }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#475467' }}>
                    Thời lượng (ngày)
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={durationDays}
                      onChange={(e) => setDurationDays(Number(e.target.value) || 7)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 10,
                        border: '1px solid #dfd3c0',
                        fontSize: 13,
                      }}
                    />
                  </label>
                </div>

                <select
                  value={challengeQuestId}
                  onChange={(e) => setChallengeQuestId(e.target.value)}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 10,
                    border: '1px solid #dfd3c0',
                    fontSize: 13,
                  }}
                >
                  <option value="">Gắn Task/Habit tham chiếu (tuỳ chọn)</option>
                  {[...(data?.habits ?? []), ...(data?.tasks ?? [])].map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.title}
                    </option>
                  ))}
                </select>

                {isGroup && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {peerMembers.map((m) => {
                      const checked = selectedInvitees.includes(m.id)
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggleInvitee(m.id)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 999,
                            border: checked ? '1px solid #f26b3a' : '1px solid #dfd3c0',
                            background: checked ? '#fff3eb' : '#ffffff',
                            color: checked ? '#c2410c' : '#475467',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {checked ? '✓ ' : '+ '}
                          {m.name}
                        </button>
                      )
                    })}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  data-testid="challenge-create-submit"
                  style={{
                    padding: '10px 14px',
                    borderRadius: 12,
                    border: 'none',
                    background: '#16324a',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: 13.5,
                    cursor: busy ? 'not-allowed' : 'pointer',
                  }}
                >
                  {busy ? 'Đang tạo…' : isGroup ? 'Tạo Thách đấu nhóm' : 'Gửi Thách đấu Duo'}
                </button>
              </form>
            )}

            {/* TAB 5: Cooperative Group Quest (Group only) */}
            {tab === 'GROUP_QUEST' && isGroup && (
              <form onSubmit={handleCreateGroupQuest} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div style={{ fontSize: 12, color: '#475467', lineHeight: 1.45 }}>
                  Mời thành viên cùng hợp tác đóng góp cho 1 Quest (Goal). Tiến độ tổng được tính trực tiếp từ đóng góp thực tế.
                </div>
                {(data?.quests ?? []).length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: '#667085' }}>
                    Bạn chưa có Quest (Goal) nào. Hãy tạo 1 Quest trước rồi mời nhóm nhé.
                  </p>
                ) : (
                  <>
                    <select
                      data-testid="group-quest-goal-select"
                      value={groupGoalId}
                      onChange={(e) => setGroupGoalId(e.target.value)}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 10,
                        border: '1px solid #dfd3c0',
                        fontSize: 13,
                      }}
                    >
                      {(data?.quests ?? []).map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title} ({g.progress}%)
                        </option>
                      ))}
                    </select>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {peerMembers.map((m) => {
                        const checked = selectedInvitees.includes(m.id)
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleInvitee(m.id)}
                            style={{
                              padding: '5px 10px',
                              borderRadius: 999,
                              border: checked ? '1px solid #168c78' : '1px solid #dfd3c0',
                              background: checked ? '#ecfdf5' : '#ffffff',
                              color: checked ? '#0f766e' : '#475467',
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <CheckCircle2 size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                            {m.name}
                          </button>
                        )
                      })}
                    </div>
                    <button
                      type="submit"
                      disabled={busy || !groupGoalId}
                      data-testid="group-quest-create-submit"
                      style={{
                        padding: '10px 14px',
                        borderRadius: 12,
                        border: 'none',
                        background: '#168c78',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: 13.5,
                        cursor: busy ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {busy ? 'Đang khởi tạo…' : 'Mời tham gia Quest nhóm'}
                    </button>
                  </>
                )}
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}
