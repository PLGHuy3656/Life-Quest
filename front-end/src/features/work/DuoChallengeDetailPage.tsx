import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, Flame, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import { mediaApi } from '@/services/api/mediaApi'
import { socialApi } from '@/services/api/socialApi'
import { socketClient } from '@/services/socketClient'
import { useAuthStore } from '@/stores/authStore'

export function DuoChallengeDetailPage() {
  const { duoId = '' } = useParams<{ duoId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const currentUserId = useAuthStore((s) => s.user?.id ?? '')
  const [notice, setNotice] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [customStake, setCustomStake] = useState<number>(20)
  const [proposingWager, setProposingWager] = useState(false)
  const [respondingWager, setRespondingWager] = useState(false)

  const duoQuery = useQuery({
    queryKey: ['duo', duoId],
    queryFn: () => socialApi.getDuoById(duoId),
    enabled: Boolean(duoId)
  })

  const proofsQuery = useQuery({
    queryKey: ['duo-proofs', duoId],
    queryFn: () => socialApi.getDuoProofs(duoId),
    enabled: Boolean(duoId)
  })

  useEffect(() => {
    if (!duoId) return
    const unsub = socketClient.on<{ id?: string }>('duo:updated', (payload) => {
      if (!payload?.id || payload.id === duoId) {
        void queryClient.invalidateQueries({ queryKey: ['duo', duoId] })
        void queryClient.invalidateQueries({ queryKey: ['duo-proofs', duoId] })
        void queryClient.invalidateQueries({ queryKey: ['duos'] })
      }
    })
    return () => unsub()
  }, [duoId, queryClient])

  if (duoQuery.isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <LoadingSkeleton height={120} />
        <LoadingSkeleton height={220} />
      </div>
    )
  }

  if (duoQuery.error || !duoQuery.data) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Button variant="ghost" size="sm" onClick={() => navigate('/work/quests')}>
          <ArrowLeft size={14} /> Quay lại mục Quest
        </Button>
        <ErrorBanner
          error={duoQuery.error ?? new Error('Không tìm thấy thử thách Duo')}
          onRetry={() => void duoQuery.refetch()}
        />
      </div>
    )
  }

  const duo = duoQuery.data
  const myMember = duo.members?.find((m) => m.userId === currentUserId)
  const partner = duo.members?.find((m) => m.userId !== currentUserId)
  const partnerUsername = partner?.user?.username || 'partner'
  const isInviteePending =
    duo.status === 'PENDING' && duo.createdBy !== currentUserId && myMember?.status === 'INVITED'
  const durationDays = duo.durationDays ?? 7
  const proofsByDay = proofsQuery.data?.proofsByDay ?? []
  const hasWager = Boolean(duo.stakeCoins && duo.stakeCoins > 0)

  const activatedAtMs = new Date(duo.activatedAt || duo.createdAt).getTime()
  const isExpired = Date.now() >= activatedAtMs + durationDays * 24 * 60 * 60 * 1000
  const toVnDayKey = (d: Date) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(d)
  const todayKey = toVnDayKey(new Date())
  const yesterdayKey = toVnDayKey(new Date(Date.now() - 24 * 60 * 60 * 1000))
  const activatedDayKey = toVnDayKey(new Date(activatedAtMs))
  const hasElapsedOneDay = todayKey > activatedDayKey && yesterdayKey >= activatedDayKey
  const yesterdayRow = proofsByDay.find((d) => d.dayKey === yesterdayKey)
  const hasBrokenStreak = Boolean(
    hasElapsedOneDay &&
      yesterdayRow &&
      yesterdayRow.memberStatuses?.length >= 2 &&
      yesterdayRow.memberStatuses.some((ms) => (ms.proofs?.length ?? 0) > 0) &&
      yesterdayRow.memberStatuses.some((ms) => (ms.proofs?.length ?? 0) === 0)
  )
  const canSettleWager = !hasWager || isExpired || hasBrokenStreak

  const handleProposeWager = async (stake: number) => {
    try {
      setProposingWager(true)
      await socialApi.proposeDuoWager(duo.id, stake)
      await queryClient.invalidateQueries({ queryKey: ['duo', duoId] })
      setNotice(`Đã gửi đề xuất cược ${stake} Coin cho đối tác!`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không thể đề xuất cược lúc này.')
    } finally {
      setProposingWager(false)
    }
  }

  const handleRespondWager = async (accept: boolean) => {
    try {
      setRespondingWager(true)
      await socialApi.respondDuoWager(duo.id, accept)
      await queryClient.invalidateQueries({ queryKey: ['duo', duoId] })
      setNotice(accept ? 'Đã đồng ý cược! Hũ cược đã được khóa thành công.' : 'Đã từ chối đề xuất cược.')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Lỗi phản hồi cược.')
    } finally {
      setRespondingWager(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} data-testid="duo-detail-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <Button variant="ghost" size="sm" onClick={() => navigate('/work/quests')}>
          <ArrowLeft size={14} /> Quay lại mục Quest
        </Button>
      </div>

      <Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#16324a' }}>
                  {duo.title?.trim() || `Thử thách Duo cùng @${partnerUsername}`}
                </h1>
                <span
                  style={{
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: duo.status === 'ACTIVE' ? '#ccfbf1' : '#fef3c7',
                    color: duo.status === 'ACTIVE' ? '#0f766e' : '#92400e',
                    fontSize: 12,
                    fontWeight: 700
                  }}
                >
                  🤝 Duo với @{partnerUsername}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8, fontSize: 13, color: '#475569' }}>
                <span>
                  <Calendar size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                  Mục tiêu: <strong>{durationDays} ngày</strong>
                </span>
                <span>
                  <Flame size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4, color: '#ea580c' }} />
                  Chuỗi hiện tại: <strong>{duo.currentStreak} ngày</strong> (Kỷ lục: {duo.longestStreak} ngày)
                </span>
                <span>
                  Trạng thái:{' '}
                  <strong>
                    {duo.status === 'ACTIVE'
                      ? 'Đang hoạt động'
                      : duo.status === 'PENDING'
                        ? 'Đang chờ phản hồi'
                        : 'Đã kết thúc'}
                  </strong>
                </span>
              </div>

              {Boolean(duo.stakeCoins && duo.stakeCoins > 0) && (
                <div
                  style={{
                    marginTop: 10,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    background: '#fef3c7',
                    border: '1px solid #fde68a',
                    color: '#92400e',
                    padding: '6px 12px',
                    borderRadius: 10,
                    fontWeight: 700,
                    fontSize: 13
                  }}
                >
                  <span>🪙 Hũ cược: {duo.stakeCoins! * 2} Coin</span>
                  <span style={{ fontSize: 12, opacity: 0.85, fontWeight: 500 }}>
                    (Mỗi người đặt {duo.stakeCoins} Coin)
                  </span>
                </div>
              )}

              {duo.status === 'ACTIVE' && (!duo.stakeCoins || duo.stakeCoins === 0) && (
                <>
                  {!duo.pendingStakeCoins ? (
                    <div
                      style={{
                        marginTop: 12,
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: '#fffbeb',
                        border: '1px solid #fef3c7'
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#92400e', marginBottom: 8 }}>
                        🪙 Thêm cược Coin cho kèo này:
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {[20, 50, 100].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setCustomStake(amt)}
                            style={{
                              padding: '5px 12px',
                              borderRadius: 8,
                              border: customStake === amt ? '2px solid #d97706' : '1px solid #cbd5e1',
                              background: customStake === amt ? '#fef3c7' : '#fff',
                              color: customStake === amt ? '#b45309' : '#334155',
                              fontWeight: 700,
                              fontSize: 12,
                              cursor: 'pointer'
                            }}
                          >
                            {amt} Coin
                          </button>
                        ))}
                        <input
                          type="number"
                          min={1}
                          value={customStake || ''}
                          onChange={(e) => setCustomStake(Math.max(1, parseInt(e.target.value, 10) || 0))}
                          style={{
                            width: 80,
                            padding: '5px 8px',
                            borderRadius: 8,
                            border: '1px solid #cbd5e1',
                            fontSize: 12
                          }}
                          placeholder="Số khác"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={proposingWager || customStake <= 0}
                          onClick={() => handleProposeWager(customStake)}
                        >
                          {proposingWager ? 'Đang gửi...' : 'Gửi đề xuất cược'}
                        </Button>
                      </div>
                    </div>
                  ) : duo.pendingStakeByUserId === currentUserId ? (
                    <div
                      style={{
                        marginTop: 12,
                        padding: '8px 14px',
                        borderRadius: 10,
                        background: '#fef3c7',
                        border: '1px solid #fde68a',
                        color: '#92400e',
                        fontSize: 13,
                        fontWeight: 600
                      }}
                    >
                      ⏳ Đang chờ đối tác đồng ý cược {duo.pendingStakeCoins} Coin (Hũ cược: {duo.pendingStakeCoins * 2} Coin)
                    </div>
                  ) : (
                    <div
                      style={{
                        marginTop: 12,
                        padding: '12px 14px',
                        borderRadius: 12,
                        background: '#fef3c7',
                        border: '1.5px solid #f59e0b',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 10
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13.5, color: '#92400e' }}>
                          🎲 Đối tác đề xuất cược {duo.pendingStakeCoins} Coin cho kèo này!
                        </div>
                        <div style={{ fontSize: 12, color: '#b45309', marginTop: 2 }}>
                          Hũ cược sẽ là {duo.pendingStakeCoins * 2} Coin nếu bạn đồng ý.
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={respondingWager}
                          onClick={() => handleRespondWager(true)}
                        >
                          ✅ Đồng ý cược {duo.pendingStakeCoins} Coin
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={respondingWager}
                          onClick={() => handleRespondWager(false)}
                        >
                          ❌ Từ chối
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {isInviteePending && myMember ? (
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={async () => {
                      await socialApi.acceptDuo(duo.id, myMember.id)
                      await queryClient.invalidateQueries({ queryKey: ['duo', duoId] })
                      await queryClient.invalidateQueries({ queryKey: ['duos'] })
                      setNotice(`Đã tham gia Duo với @${partnerUsername}!`)
                    }}
                  >
                    Đồng ý tham gia
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await socialApi.declineDuo(duo.id, myMember.id)
                      await queryClient.invalidateQueries({ queryKey: ['duos'] })
                      navigate('/work/quests')
                    }}
                  >
                    Từ chối
                  </Button>
                </>
              ) : (
                <>
                  {duo.status === 'ACTIVE' && (
                    <label
                      style={{
                        padding: '8px 14px',
                        borderRadius: 10,
                        background: '#0f766e',
                        color: '#fff',
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {uploading ? 'Đang tải...' : '📷 Nộp ảnh minh chứng hôm nay'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          e.target.value = ''
                          if (!file) return
                          setUploading(true)
                          try {
                            const up = await mediaApi.uploadImage(file, 'duo')
                            await socialApi.submitDuoProof(duo.id, { mediaId: up.mediaId })
                            await queryClient.invalidateQueries({ queryKey: ['duo-proofs', duoId] })
                            await queryClient.invalidateQueries({ queryKey: ['duo', duoId] })
                            setNotice('Đã nộp ảnh minh chứng Duo hôm nay!')
                          } catch (err) {
                            setNotice(err instanceof Error ? err.message : 'Không thể nộp ảnh.')
                          } finally {
                            setUploading(false)
                          }
                        }}
                      />
                    </label>
                  )}
                  {duo.status === 'ACTIVE' && (
                    <Button
                      variant="subtle"
                      size="sm"
                      disabled={hasWager && !canSettleWager}
                      title={
                        hasWager && !canSettleWager
                          ? 'Kèo cược đang khóa cho tới khi hết hạn hoặc có người gãy chuỗi'
                          : 'Chốt kết quả kèo'
                      }
                      onClick={async () => {
                        try {
                          await socialApi.settleDuo(duo.id)
                          await queryClient.invalidateQueries({ queryKey: ['duo', duoId] })
                          await queryClient.invalidateQueries({ queryKey: ['duos'] })
                          setNotice('Đã chốt kết quả kèo Duo thành công!')
                        } catch (err) {
                          setNotice(err instanceof Error ? err.message : 'Không thể chốt kèo lúc này.')
                        }
                      }}
                    >
                      {hasWager && !canSettleWager ? '🔒 Kèo cược đang khóa' : '🏁 Chốt kết quả kèo'}
                    </Button>
                  )}
                  {(duo.status === 'PENDING' || duo.status === 'ACTIVE') && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        if (duo.status === 'ACTIVE' && hasWager) {
                          const ok = window.confirm(
                            `Bạn chắc chắn muốn đầu hàng? Bạn sẽ mất ${duo.stakeCoins} Coin đã đặt cược và đối tác sẽ thắng trọn hũ ${duo.stakeCoins! * 2} Coin.`
                          )
                          if (!ok) return
                        }
                        await socialApi.leaveDuo(duo.id)
                        await queryClient.invalidateQueries({ queryKey: ['duos'] })
                        navigate('/work/quests')
                      }}
                    >
                      {duo.status === 'PENDING'
                        ? 'Hủy lời mời'
                        : hasWager
                          ? `🏳️ Đầu hàng (Mất ${duo.stakeCoins} Coin)`
                          : 'Rời / Kết thúc Duo'}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>

          {notice && (
            <div
              role="status"
              style={{
                fontSize: 13,
                fontWeight: 600,
                padding: '8px 12px',
                borderRadius: 10,
                background: /không đủ|không thể|khóa|lỗi/i.test(notice) ? '#fef2f2' : '#ecfdf5',
                color: /không đủ|không thể|khóa|lỗi/i.test(notice) ? '#b91c1c' : '#0f766e',
                border: `1px solid ${/không đủ|không thể|khóa|lỗi/i.test(notice) ? '#fecaca' : '#a7f3d0'}`
              }}
            >
              {notice}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 12.5, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Users size={14} /> Thành viên ({duo.members?.length ?? 0}/2):
            </span>
            {(duo.members ?? []).map((m) => (
              <span
                key={m.id}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: m.status === 'ACCEPTED' ? '#dcfce7' : '#fef3c7',
                  color: m.status === 'ACCEPTED' ? '#166534' : '#92400e',
                  fontSize: 12.5,
                  fontWeight: 600
                }}
              >
                {m.user?.profile?.displayName || m.user?.username} (@{m.user?.username || 'user'}) —{' '}
                {m.status === 'ACCEPTED' ? 'Đã tham gia' : m.status === 'INVITED' ? 'Đang mời' : m.status}
              </span>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <h2 style={{ margin: '0 0 12px 0', fontSize: 16, fontWeight: 800, color: '#16324a' }}>
          Bảng đối chiếu minh chứng theo ngày
        </h2>
        {proofsQuery.isLoading ? (
          <LoadingSkeleton height={120} />
        ) : proofsByDay.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
            Chưa có ảnh minh chứng nào. Hãy nộp ảnh minh chứng đầu tiên để bắt đầu giữ chuỗi!
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {proofsByDay.map((day) => (
              <div
                key={day.dayKey}
                style={{
                  border: '1px solid rgba(148,163,184,0.25)',
                  borderRadius: 12,
                  padding: 12
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13, color: '#1e293b', marginBottom: 8 }}>
                  Ngày {day.dayKey}{' '}
                  {day.allSubmitted ? '• ✅ Cả 2 đã nộp đủ' : '• ⏳ Đang chờ đủ thành viên'}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  {day.memberStatuses.map((ms) => (
                    <div
                      key={ms.userId}
                      style={{
                        borderRadius: 10,
                        background: 'rgba(248,250,252,0.8)',
                        border: '1px solid rgba(148,163,184,0.2)',
                        padding: 10
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 12.5, marginBottom: 6 }}>
                        {ms.displayName || ms.username}: {ms.submitted ? '✅ Đã nộp' : '⏳ Chưa nộp'}
                      </div>
                      {ms.proofs.map((p) =>
                        p.media?.url ? (
                          <img
                            key={p.id}
                            src={p.media.url}
                            alt={`Minh chứng ${day.dayKey}`}
                            style={{
                              width: '100%',
                              maxHeight: 160,
                              objectFit: 'cover',
                              borderRadius: 8,
                              marginTop: 4
                            }}
                          />
                        ) : null
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
