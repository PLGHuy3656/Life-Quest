import { useEffect, useMemo, useState } from 'react'
import { Flame, Plus, Sparkles, Trophy, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { goalsApi } from '@/services/api/goalsApi'
import { socialApi, type DuoDto } from '@/services/api/socialApi'
import type { Goal } from '@/types/domain'

const PRESET_CHALLENGES: ReadonlyArray<{
  id: string
  title: string
  durationDays: 3 | 7 | 20
}> = [
  { id: 'preset-run', title: 'Chạy bộ giữ chuỗi', durationDays: 7 },
  { id: 'preset-water', title: 'Uống đủ 2L nước', durationDays: 3 },
  { id: 'preset-read', title: 'Đọc sách 20 phút', durationDays: 20 }
]

export interface ChallengeSelection {
  existingDuo?: DuoDto
  title: string
  durationDays: 3 | 7 | 20
  stakeCoins?: number
}

export interface ChallengePickerModalProps {
  open: boolean
  partnerId: string | null
  partnerName: string
  isGroup: boolean
  onClose: () => void
  onConfirm: (selection: ChallengeSelection) => Promise<void>
}

export function ChallengePickerModal({
  open,
  partnerId,
  partnerName,
  isGroup,
  onClose,
  onConfirm
}: ChallengePickerModalProps) {
  const [tab, setTab] = useState<'existing' | 'custom'>('existing')
  const [duos, setDuos] = useState<DuoDto[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [selectedPayload, setSelectedPayload] = useState<ChallengeSelection | null>(null)
  const [customTitle, setCustomTitle] = useState('')
  const [customDuration, setCustomDuration] = useState<3 | 7 | 20>(7)
  const [customStakeCoins, setCustomStakeCoins] = useState<number>(0)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setErrorMsg(null)
    setSelectedKey(null)
    setSelectedPayload(null)
    setCustomTitle('')
    setCustomDuration(7)
    setCustomStakeCoins(0)
    setTab('existing')
    let active = true
    setLoading(true)
    Promise.all([
      socialApi.getDuos().catch(() => [] as DuoDto[]),
      goalsApi.listGoals().catch(() => [] as Goal[])
    ])
      .then(([duoList, goalList]) => {
        if (!active) return
        setDuos(duoList)
        setGoals(goalList)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [open])

  const partnerDuos = useMemo(() => {
    if (isGroup || !partnerId) return []
    return duos.filter(
      (d) =>
        (d.status === 'PENDING' || d.status === 'ACTIVE') &&
        d.members?.some((m) => m.userId === partnerId)
    )
  }, [duos, isGroup, partnerId])

  if (!open) return null

  const canConfirm =
    !submitting &&
    (tab === 'existing' ? Boolean(selectedPayload) : customTitle.trim().length > 0)

  const handleConfirm = async () => {
    const payload: ChallengeSelection | null =
      tab === 'existing'
        ? selectedPayload
        : customTitle.trim()
          ? { title: customTitle.trim(), durationDays: customDuration, stakeCoins: customStakeCoins }
          : null
    if (!payload) return
    setSubmitting(true)
    setErrorMsg(null)
    try {
      await onConfirm(payload)
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gửi lời mời thử thách.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chọn thử thách Duo"
      data-testid="challenge-picker-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose()
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          maxHeight: '85vh',
          overflowY: 'auto',
          background: '#fff',
          borderRadius: 16,
          padding: 18,
          boxShadow: '0 20px 50px rgba(15,23,42,0.25)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Trophy size={18} color="#d97706" />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#16324a' }}>
              {isGroup ? `Thử thách nhóm: ${partnerName}` : `Thử thách Duo cùng ${partnerName}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: 4,
              color: '#64748b'
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => setTab('existing')}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: 10,
              border: '1px solid',
              borderColor: tab === 'existing' ? '#0f766e' : '#cbd5e1',
              background: tab === 'existing' ? '#ccfbf1' : '#f8fafc',
              color: tab === 'existing' ? '#0f766e' : '#334155',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Có sẵn &amp; Gợi ý
          </button>
          <button
            type="button"
            onClick={() => setTab('custom')}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: 10,
              border: '1px solid',
              borderColor: tab === 'custom' ? '#0f766e' : '#cbd5e1',
              background: tab === 'custom' ? '#ccfbf1' : '#f8fafc',
              color: tab === 'custom' ? '#0f766e' : '#334155',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4
            }}
          >
            <Plus size={14} /> Nhập thử thách mới
          </button>
        </div>

        {tab === 'existing' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {loading && <div style={{ fontSize: 12.5, color: '#64748b' }}>Đang tải danh sách...</div>}

            {partnerDuos.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0f766e', marginBottom: 6 }}>
                  🤝 Duo đang có với {partnerName} (Gửi lại thẻ vào chat)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {partnerDuos.map((d) => {
                    const key = `duo:${d.id}`
                    const isSelected = selectedKey === key
                    const title = d.title?.trim() || `Thử thách Duo (${d.durationDays ?? 7} ngày)`
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSelectedKey(key)
                          setSelectedPayload({
                            existingDuo: d,
                            title,
                            durationDays:
                              d.durationDays === 3 || d.durationDays === 20 ? d.durationDays : 7
                          })
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: isSelected ? '2px solid #0f766e' : '1px solid #e2e8f0',
                          background: isSelected ? '#f0fdfa' : '#fff',
                          cursor: 'pointer'
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 13, color: '#16324a' }}>{title}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                          <Flame size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> Chuỗi{' '}
                          {d.currentStreak} ngày • {d.durationDays ?? 7} ngày •{' '}
                          {d.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đang chờ'}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {goals.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                  🎯 Hành trình / Quest đã tạo sẵn
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                  {goals.map((g) => {
                    const key = `goal:${g.id}`
                    const isSelected = selectedKey === key
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSelectedKey(key)
                          setSelectedPayload({ title: g.title, durationDays: 7 })
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '9px 12px',
                          borderRadius: 10,
                          border: isSelected ? '2px solid #0f766e' : '1px solid #e2e8f0',
                          background: isSelected ? '#f0fdfa' : '#fff',
                          cursor: 'pointer'
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13, color: '#16324a' }}>{g.title}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>Mục tiêu gợi ý: 7 ngày</div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                <Sparkles size={12} style={{ display: 'inline', verticalAlign: '-1px' }} /> Mẫu gợi ý nhanh
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {PRESET_CHALLENGES.map((preset) => {
                  const isSelected = selectedKey === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedKey(preset.id)
                        setSelectedPayload({
                          title: preset.title,
                          durationDays: preset.durationDays
                        })
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '9px 12px',
                        borderRadius: 10,
                        border: isSelected ? '2px solid #0f766e' : '1px solid #e2e8f0',
                        background: isSelected ? '#f0fdfa' : '#fff',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: 13, color: '#16324a' }}>
                        {preset.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        Thời lượng: {preset.durationDays} ngày
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
              Tên thử thách
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Ví dụ: Học từ vựng 15 phút mỗi tối"
                style={{
                  width: '100%',
                  marginTop: 6,
                  padding: '9px 12px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  fontSize: 13,
                  boxSizing: 'border-box'
                }}
              />
            </label>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
              Thời lượng giữ chuỗi
              <select
                value={customDuration}
                onChange={(e) => setCustomDuration(Number(e.target.value) as 3 | 7 | 20)}
                style={{
                  width: '100%',
                  marginTop: 6,
                  padding: '9px 12px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  fontSize: 13
                }}
              >
                <option value={3}>3 ngày</option>
                <option value={7}>7 ngày</option>
                <option value={20}>20 ngày</option>
              </select>
            </label>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
              Cược Coin (Mỗi người cược)
              <select
                value={customStakeCoins}
                onChange={(e) => setCustomStakeCoins(Number(e.target.value))}
                style={{
                  width: '100%',
                  marginTop: 6,
                  padding: '9px 12px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  fontSize: 13,
                  background: customStakeCoins > 0 ? '#fffbeb' : '#fff'
                }}
              >
                <option value={0}>🪙 Không cược Coin (0)</option>
                <option value={20}>🪙 Cược 20 Coin (Hũ: 40)</option>
                <option value={50}>🪙 Cược 50 Coin (Hũ: 100)</option>
                <option value={100}>🪙 Cược 100 Coin (Hũ: 200)</option>
              </select>
            </label>
          </div>
        )}

        {errorMsg && (
          <div
            style={{
              padding: '8px 10px',
              borderRadius: 8,
              background: '#fef2f2',
              color: '#b91c1c',
              fontSize: 12.5,
              fontWeight: 600
            }}
          >
            {errorMsg}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!canConfirm}
            onClick={() => void handleConfirm()}
          >
            {submitting ? 'Đang gửi...' : 'Gửi lời mời Thử thách'}
          </Button>
        </div>
      </div>
    </div>
  )
}
