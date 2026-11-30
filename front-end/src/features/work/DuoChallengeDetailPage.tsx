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
                  {(duo.status === 'PENDING' || duo.status === 'ACTIVE') && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        await socialApi.leaveDuo(duo.id)
                        await queryClient.invalidateQueries({ queryKey: ['duos'] })
                        navigate('/work/quests')
                      }}
                    >
                      {duo.status === 'PENDING' ? 'Hủy lời mời' : 'Rời / Kết thúc Duo'}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>

          {notice && (
            <div style={{ fontSize: 13, color: '#0f766e', fontWeight: 600 }}>{notice}</div>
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
