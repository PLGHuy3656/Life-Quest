import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Lock,
  Swords,
  Upload,
  X
} from 'lucide-react'
import {
  collaborationApi,
  type ChallengeDailyDayDto,
  type ChallengeDailyDetailDto
} from '@/services/api/collaborationApi'
import { mediaApi, privatePhotoUrl } from '@/services/api/mediaApi'
import { useAuthStore } from '@/stores/authStore'

const DAY_STATE_META: Record<
  ChallengeDailyDayDto['state'],
  { label: string; bg: string; border: string; color: string }
> = {
  COMPLETED: { label: 'Đã hoàn thành', bg: '#ecfdf5', border: '#a7f3d0', color: '#0f766e' },
  TODAY_PENDING: { label: 'Hôm nay', bg: '#fff3eb', border: '#fdba74', color: '#c2410c' },
  FUTURE: { label: 'Sắp tới', bg: '#f8fafc', border: '#e2e8f0', color: '#64748b' },
  MISSED: { label: 'Bỏ lỡ', bg: '#fef2f2', border: '#fecaca', color: '#b42318' },
  ENDED: { label: 'Đã kết thúc', bg: '#f3f4f6', border: '#e5e7eb', color: '#4b5563' },
  INCOMPLETE: { label: 'Chưa hoàn thành', bg: '#faf6ef', border: '#e7dcc9', color: '#64748b' }
}

function formatShortDay(ymd: string) {
  const parts = ymd.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : ymd
}

function formatDateTimeVi(iso: string | null) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function AuthorizedProofThumb({ proofUrl, alt }: { proofUrl: string; alt: string }) {
  const accessToken = useAuthStore((s) => s.accessToken)
  const [blobUrl, setBlobUrl] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    const resolvedUrl = privatePhotoUrl(proofUrl) ?? proofUrl
    fetch(resolvedUrl, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return
        objectUrl = URL.createObjectURL(blob)
        setBlobUrl(objectUrl)
      })
      .catch(() => {})
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [proofUrl, accessToken])

  if (!blobUrl) {
    return (
      <div
        style={{
          width: '100%',
          height: 140,
          borderRadius: 12,
          background: '#f3ede2',
          display: 'grid',
          placeItems: 'center',
          color: '#64748b',
          fontSize: 12
        }}
      >
        Đang tải ảnh minh chứng...
      </div>
    )
  }

  return (
    <img
      src={blobUrl}
      alt={alt}
      data-testid="challenge-proof-image"
      style={{
        width: '100%',
        maxHeight: 220,
        objectFit: 'cover',
        borderRadius: 12,
        border: '1px solid #e7dcc9'
      }}
    />
  )
}

export interface ChallengeDailyDetailModalProps {
  challengeId: string
  initialDate?: string | null
  onClose: () => void
  onMutated: () => Promise<void> | void
}

export function ChallengeDailyDetailModal({
  challengeId,
  initialDate = null,
  onClose,
  onMutated
}: ChallengeDailyDetailModalProps) {
  const [detail, setDetail] = useState<ChallengeDailyDetailDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<string | null>(initialDate)
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [uploadedMediaId, setUploadedMediaId] = useState<string | null>(null)
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null)
  const [similarWarning, setSimilarWarning] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadDetail = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await collaborationApi.getChallengeDetail(challengeId)
      setDetail(res)
      setSelectedDay((prev) => {
        if (prev && res.days.some((d) => d.businessDay === prev)) return prev
        if (res.days.some((d) => d.businessDay === res.todayBusinessDay)) return res.todayBusinessDay
        return res.days[0]?.businessDay ?? null
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải chi tiết thử thách.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadDetail()
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl)
    }
  }, [challengeId]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleFileChange = async (file: File | null) => {
    if (!file) return
    setError(null)
    setSimilarWarning(null)
    setSuccessMsg(null)
    if (!file.type.startsWith('image/')) {
      setError('Vui lòng chọn tệp ảnh hợp lệ (JPG, PNG, WEBP).')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Ảnh minh chứng tối đa 5MB.')
      return
    }
    setUploading(true)
    try {
      const uploaded = await mediaApi.uploadSocialPhoto(file)
      setUploadedMediaId(uploaded.id)
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl)
      setLocalPreviewUrl(URL.createObjectURL(file))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tải ảnh minh chứng thất bại.')
    } finally {
      setUploading(false)
    }
  }

  const handleCompleteToday = async (acknowledgeSimilarProof = false) => {
    if (!detail || !uploadedMediaId) {
      setError('Vui lòng tải ảnh minh chứng trước khi hoàn thành hôm nay.')
      return
    }
    setSubmitting(true)
    setError(null)
    setSimilarWarning(null)
    try {
      const res = await collaborationApi.completeChallengeDay(detail.id, {
        mediaId: uploadedMediaId,
        businessDay: detail.todayBusinessDay,
        acknowledgeSimilarProof
      })
      setDetail(res.detail)
      setSelectedDay(res.businessDay)
      setUploadedMediaId(null)
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl)
        setLocalPreviewUrl(null)
      }
      setSuccessMsg('Đã hoàn thành lượt thử thách hôm nay và cập nhật bảng xếp hạng!')
      await onMutated()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Hoàn thành thất bại.'
      const code = (err as { code?: string })?.code
      if (code === 'PROOF_SIMILAR_ADVISORY' || msg.toLowerCase().includes('similar')) {
        setSimilarWarning(msg)
      } else {
        setError(msg)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const activeDayEntry = detail?.days.find((d) => d.businessDay === selectedDay) ?? null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chi tiết thách đấu ${detail?.title || ''}`}
      data-testid="habit-challenge-detail-modal"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 130,
        background: 'rgba(22, 50, 74, 0.48)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
        overflowY: 'auto'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 620,
          maxHeight: '90vh',
          overflowY: 'auto',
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
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 9px',
                borderRadius: 999,
                background: detail?.mode === 'GROUP' ? '#eef4fa' : '#fff3eb',
                color: detail?.mode === 'GROUP' ? '#16324a' : '#c2410c',
                fontSize: 11.5,
                fontWeight: 800
              }}
            >
              <Swords size={12} aria-hidden="true" />
              {detail?.mode === 'GROUP' ? 'Thách đấu Nhóm · 0 Xu' : 'Thách đấu Duo · 0 Xu'}
            </span>
            <h3 style={{ margin: '8px 0 2px', fontSize: 19, fontWeight: 800, color: '#16324a' }}>
              {detail?.title || 'Đang tải...'}
            </h3>
            {detail?.description && (
              <p style={{ margin: 0, fontSize: 13, color: '#475467' }}>{detail.description}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Đóng chi tiết thách đấu"
            onClick={onClose}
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

        {loading && (
          <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: '#64748b' }}>
            Đang tải lịch thực hiện hằng ngày...
          </div>
        )}

        {error && (
          <div
            role="alert"
            data-testid="challenge-detail-error"
            style={{
              padding: '9px 12px',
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

        {successMsg && (
          <div
            data-testid="challenge-detail-success"
            style={{
              padding: '9px 12px',
              borderRadius: 12,
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#0f766e',
              fontSize: 12.5,
              fontWeight: 700
            }}
          >
            {successMsg}
          </div>
        )}

        {detail && !loading && (
          <>
            {/* 1. Daily Date Strip */}
            <section aria-label="Lịch ngày thử thách" data-testid="challenge-daily-strip">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: '#16324a' }}>
                  Lịch thực hiện hằng ngày ({detail.timezone})
                </span>
                <span style={{ fontSize: 11.5, color: '#64748b' }}>
                  Tiến độ của bạn: <strong>{detail.myProgress}/{detail.targetCount} lượt</strong>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
                {detail.days.map((d) => {
                  const meta = DAY_STATE_META[d.state]
                  const isSelected = d.businessDay === selectedDay
                  return (
                    <button
                      key={d.businessDay}
                      type="button"
                      data-testid={`challenge-day-btn-${d.businessDay}`}
                      data-day-state={d.state}
                      onClick={() => setSelectedDay(d.businessDay)}
                      style={{
                        flexShrink: 0,
                        minWidth: 66,
                        padding: '7px 8px',
                        borderRadius: 12,
                        border: isSelected ? '2px solid #16324a' : `1px solid ${meta.border}`,
                        background: meta.bg,
                        color: meta.color,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 2,
                        cursor: 'pointer'
                      }}
                    >
                      <span style={{ fontSize: 12, fontWeight: 800 }}>{formatShortDay(d.businessDay)}</span>
                      <span style={{ fontSize: 10, fontWeight: 700 }}>{meta.label}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 2. Selected Day Execution & Proof Panel */}
            {activeDayEntry && (
              <section
                data-testid="challenge-selected-day-panel"
                style={{
                  padding: 14,
                  borderRadius: 16,
                  background: '#faf6ef',
                  border: '1px solid #efe6d7',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: '#16324a' }}>
                    Ngày {activeDayEntry.businessDay}
                    {activeDayEntry.businessDay === detail.todayBusinessDay ? ' · Hôm nay' : ''}
                  </div>
                  <span
                    style={{
                      padding: '2px 9px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 800,
                      background: DAY_STATE_META[activeDayEntry.state].bg,
                      color: DAY_STATE_META[activeDayEntry.state].color,
                      border: `1px solid ${DAY_STATE_META[activeDayEntry.state].border}`
                    }}
                  >
                    {DAY_STATE_META[activeDayEntry.state].label}
                  </span>
                </div>

                {activeDayEntry.state === 'COMPLETED' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#0f766e', fontWeight: 700 }}>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      Hoàn thành lúc {formatDateTimeVi(activeDayEntry.completedAt)}
                    </div>
                    {activeDayEntry.proofUrl && (
                      <AuthorizedProofThumb
                        proofUrl={activeDayEntry.proofUrl}
                        alt={`Minh chứng ngày ${activeDayEntry.businessDay}`}
                      />
                    )}
                  </div>
                )}

                {activeDayEntry.state === 'TODAY_PENDING' && detail.canCompleteToday && (
                  <div data-testid="challenge-today-execution-box" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontSize: 12.5, color: '#475467' }}>
                      Tải ảnh minh chứng riêng tư để xác nhận hoàn thành lượt hôm nay (tối đa 1 lượt/ngày, không thưởng thêm Xu/XP).
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      data-testid="challenge-proof-file-input"
                      style={{ display: 'none' }}
                      onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
                    />

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={uploading || submitting}
                        data-testid="challenge-upload-proof-btn"
                        onClick={() => fileInputRef.current?.click()}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '8px 14px',
                          borderRadius: 999,
                          border: '1px solid #d5cab8',
                          background: '#fff',
                          color: '#16324a',
                          fontSize: 12.5,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        <Upload size={14} aria-hidden="true" />
                        {uploading ? 'Đang tải ảnh...' : (uploadedMediaId ? 'Đổi ảnh minh chứng' : 'Chọn ảnh minh chứng')}
                      </button>

                      <button
                        type="button"
                        disabled={!uploadedMediaId || uploading || submitting}
                        data-testid="challenge-complete-today-btn"
                        onClick={() => void handleCompleteToday(false)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '8px 16px',
                          borderRadius: 999,
                          border: 'none',
                          background: uploadedMediaId ? '#f26b3a' : '#d6cfc2',
                          color: '#fff',
                          fontSize: 12.5,
                          fontWeight: 800,
                          cursor: uploadedMediaId ? 'pointer' : 'not-allowed'
                        }}
                      >
                        <Camera size={14} aria-hidden="true" />
                        {submitting ? 'Đang xác nhận...' : 'Hoàn thành hôm nay'}
                      </button>
                    </div>

                    {localPreviewUrl && (
                      <img
                        src={localPreviewUrl}
                        alt="Xem trước ảnh minh chứng"
                        style={{
                          width: '100%',
                          maxHeight: 180,
                          objectFit: 'cover',
                          borderRadius: 12,
                          border: '1px solid #e7dcc9'
                        }}
                      />
                    )}

                    {similarWarning && (
                      <div
                        style={{
                          padding: '9px 12px',
                          borderRadius: 12,
                          background: '#fffbeb',
                          border: '1px solid #fcd34d',
                          color: '#92400e',
                          fontSize: 12
                        }}
                      >
                        <div>{similarWarning}</div>
                        <button
                          type="button"
                          onClick={() => void handleCompleteToday(true)}
                          style={{
                            marginTop: 6,
                            padding: '5px 10px',
                            borderRadius: 999,
                            border: 'none',
                            background: '#d97706',
                            color: '#fff',
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Xác nhận đây là ảnh mới hợp lệ
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {activeDayEntry.state === 'FUTURE' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#64748b' }}>
                    <Lock size={14} aria-hidden="true" />
                    Ngày tương lai — không thể hoàn thành trước ngày thực hiện.
                  </div>
                )}

                {activeDayEntry.state === 'MISSED' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#9a4d12' }}>
                    <Clock size={14} aria-hidden="true" />
                    Ngày này chưa được hoàn thành. Tiến độ tích lũy của bạn vẫn được giữ nguyên (theo lượt).
                  </div>
                )}
              </section>
            )}

            {/* 3. Completion History */}
            <section data-testid="challenge-history-section" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#16324a' }}>
                Lịch sử hoàn thành của bạn ({detail.history.length} lượt)
              </div>
              {detail.history.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  Chưa có lượt hoàn thành nào được ghi nhận.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {detail.history.map((h) => (
                    <button
                      key={h.businessDay}
                      type="button"
                      data-testid={`challenge-history-item-${h.businessDay}`}
                      onClick={() => setSelectedDay(h.businessDay)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 12,
                        border: '1px solid #efe6d7',
                        background: '#fff',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: '#16324a' }}>
                        {h.businessDay} · {formatDateTimeVi(h.completedAt)}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 700, color: '#0f766e' }}>
                        <ImageIcon size={13} aria-hidden="true" /> Xem minh chứng
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* 4. Leaderboard */}
            <section data-testid="challenge-leaderboard-section" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#16324a' }}>Bảng xếp hạng thành viên</div>
              {detail.leaderboard.map((m, idx) => {
                const mpct = detail.targetCount > 0 ? Math.min(100, Math.round((m.progress / detail.targetCount) * 100)) : 0
                return (
                  <div
                    key={m.userId}
                    data-testid={`challenge-leaderboard-row-${m.username}`}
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, gap: 8 }}>
                      <strong style={{ color: '#16324a' }}>
                        #{idx + 1} {m.displayName} (@{m.username})
                        {m.completedToday && (
                          <span
                            style={{
                              marginLeft: 6,
                              padding: '1px 7px',
                              borderRadius: 999,
                              background: '#ecfdf5',
                              color: '#0f766e',
                              fontSize: 10.5,
                              fontWeight: 700
                            }}
                          >
                            Đã xong hôm nay
                          </span>
                        )}
                      </strong>
                      <span style={{ fontWeight: 800, color: '#0f766e' }}>
                        {m.progress}/{detail.targetCount} lượt ({mpct}%)
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: '#f0e7d8', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${mpct}%`, background: '#168c78', borderRadius: 999 }} />
                    </div>
                  </div>
                )
              })}
            </section>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 16px',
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
  )
}
