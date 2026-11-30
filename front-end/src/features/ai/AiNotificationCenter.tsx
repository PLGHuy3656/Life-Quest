import { useEffect, useState } from 'react'
import {
  Bell,
  Clock,
  Moon,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap
} from 'lucide-react'
import { FoxSleepingPinnedCard, MorningAlarmSection } from '@/features/notifications/FoxAlarmSections'
import { gamificationApi, type DailyBonusResult } from '@/services/api/gamificationApi'
import { soundEffectService } from '@/services/audio/soundEffectService'
import { aiNotificationBus, type AiNotificationItem } from '@/services/notifications/aiNotificationBus'
import { useFocusOverlay, useUiStore } from '@/stores/uiStore'

export interface AiNotificationCenterProps {
  open: boolean
  onClose: () => void
}

export function AiNotificationCenter({ open, onClose }: AiNotificationCenterProps) {
  const [items, setItems] = useState<AiNotificationItem[]>(() => aiNotificationBus.getAll())
  const [toast, setToast] = useState<AiNotificationItem | null>(() =>
    aiNotificationBus.getActiveToast()
  )

  const soundEnabled = useUiStore((s) => s.soundEnabled)
  const setSoundEnabled = useUiStore((s) => s.setSoundEnabled)

  const [goldenHourEnabled, setGoldenHourEnabled] = useState(true)
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(true)
  const [bonusState, setBonusState] = useState<DailyBonusResult | null>(null)
  const [claimingBonus, setClaimingBonus] = useState(false)
  const [bonusFeedback, setBonusFeedback] = useState<string | null>(null)

  useFocusOverlay('ai-notification-center', open)

  useEffect(() => {
    return aiNotificationBus.subscribe(() => {
      setItems([...aiNotificationBus.getAll()])
      setToast(aiNotificationBus.getActiveToast())
    })
  }, [])

  useEffect(() => {
    if (open) {
      aiNotificationBus.markAllRead()
    }
  }, [open])

  const handleTestGoldenHourBonus = async () => {
    setClaimingBonus(true)
    setBonusFeedback(null)
    try {
      const res = await gamificationApi.claimDailyBonus('GOLDEN_HOUR')
      setBonusState(res)
      if (res.granted) {
        soundEffectService.playWinFanfare()
        setBonusFeedback(`+${res.xp} XP & +${res.coin} Coin thưởng Giờ Vàng! (${res.countToday}/${res.maxPerDay} lượt)`)
      } else {
        setBonusFeedback(`Đã nhận hết ${res.countToday}/${res.maxPerDay} lượt Bonus hôm nay!`)
      }
    } catch (err) {
      setBonusFeedback(err instanceof Error ? err.message : 'Chưa thể nhận thưởng lúc này.')
    } finally {
      setClaimingBonus(false)
    }
  }

  return (
    <>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="ai-push-toast"
          style={{
            position: 'fixed',
            top: 18,
            right: 18,
            zIndex: 1450,
            maxWidth: 360,
            background: '#182640',
            color: '#fff',
            borderRadius: 16,
            padding: '12px 14px',
            boxShadow: '0 14px 36px rgba(24,38,64,0.28)',
            border: '1px solid rgba(255,255,255,0.14)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10
          }}
        >
          <Sparkles size={18} style={{ color: '#ffb454', flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{toast.title}</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 3, lineHeight: 1.4 }}>
              {toast.body}
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => aiNotificationBus.dismissToast()}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'rgba(255,255,255,0.7)',
              cursor: 'pointer',
              padding: 2
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Thông báo đồng hành từ Cáo"
          data-testid="ai-notification-center"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1400,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            justifyContent: 'flex-end'
          }}
          onClick={onClose}
        >
          <div
            style={{
              width: 'min(440px, 100vw)',
              height: '100%',
              background: '#fffaf4',
              padding: 20,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              boxShadow: '-12px 0 32px rgba(15,23,42,0.22)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={20} color="#f26733" />
                <h3 style={{ margin: 0, fontSize: 17, color: '#182640', fontWeight: 800 }}>
                  Thông báo đồng hành từ Cáo
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng trung tâm thông báo"
                style={{
                  border: '1px solid #e5d8c8',
                  background: '#fff',
                  borderRadius: 10,
                  width: 32,
                  height: 32,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Quick Sound & Audio Settings Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                background: '#fff',
                padding: '8px 12px',
                borderRadius: 12,
                border: '1px solid #eadfd2'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                {soundEnabled ? <Volume2 size={16} color="#0f766e" /> : <VolumeX size={16} color="#94a3b8" />}
                <span>Âm thanh ứng dụng: {soundEnabled ? 'Bật' : 'Tắt'}</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setSoundEnabled(!soundEnabled)}
                  style={{
                    padding: '4px 8px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: soundEnabled ? '#f0fdfa' : '#f8fafc',
                    color: soundEnabled ? '#0f766e' : '#64748b',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {soundEnabled ? 'Tắt âm' : 'Bật âm'}
                </button>
                <button
                  type="button"
                  onClick={() => soundEffectService.playTest()}
                  style={{
                    padding: '4px 8px',
                    borderRadius: 8,
                    border: '1px solid #fed7aa',
                    background: '#fff7ed',
                    color: '#c2410c',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                  title="Thử loa phát tiếng chuông mẫu"
                >
                  🔊 Thử loa
                </button>
              </div>
            </div>

            {/* Pinned Morning Wakeup & Alarms */}
            <FoxSleepingPinnedCard onAction={onClose} />
            <MorningAlarmSection compact />

            {/* Khối Khung Giờ Vàng (20:00 - 21:00) & Giờ Cáo ngủ (22:00 - 06:00) */}
            <div
              style={{
                background: '#fff',
                border: '1px solid #eadfd2',
                borderRadius: 16,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 800, color: '#182640' }}>
                <Zap size={16} color="#ea580c" />
                <span>⚡ Khung Giờ Vàng &amp; 🌙 Giờ Cáo ngủ</span>
              </div>

              {/* Giờ Vàng Row */}
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: goldenHourEnabled ? '#fff7ed' : '#f8fafc',
                  border: goldenHourEnabled ? '1px solid #fed7aa' : '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: '#9a3412' }}>
                    <Clock size={14} /> Khung Giờ Vàng (20:00 – 21:00)
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={goldenHourEnabled}
                      onChange={(e) => setGoldenHourEnabled(e.target.checked)}
                    />
                    <span>{goldenHourEnabled ? 'Bật' : 'Tắt'}</span>
                  </label>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.45 }}>
                  Cáo nhắc bạn hoàn thành nốt nhiệm vụ trong ngày. Hoàn thành task trong khung 20:00–21:00 nhận thưởng Bonus +50 Coin / +50 XP (tối đa 2 lần/ngày, không nhân Streak).
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    disabled={claimingBonus}
                    onClick={() => void handleTestGoldenHourBonus()}
                    style={{
                      border: '1px solid #f97316',
                      background: '#ea580c',
                      color: '#fff',
                      borderRadius: 8,
                      padding: '5px 10px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: claimingBonus ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {claimingBonus ? 'Đang kiểm tra...' : '🎁 Thử nhận thưởng Giờ Vàng'}
                  </button>
                  {bonusState && (
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#c2410c' }}>
                      Quỹ hôm nay: {bonusState.countToday}/{bonusState.maxPerDay}
                    </span>
                  )}
                </div>
                {bonusFeedback && (
                  <div style={{ fontSize: 12, fontWeight: 700, color: bonusFeedback.includes('+') ? '#15803d' : '#b45309' }}>
                    {bonusFeedback}
                  </div>
                )}
              </div>

              {/* Quiet Hours Row */}
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: quietHoursEnabled ? '#f1f5f9' : '#f8fafc',
                  border: quietHoursEnabled ? '1px solid #cbd5e1' : '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: '#334155' }}>
                    <Moon size={14} /> Giờ Cáo ngủ / Quiet Hours (22:00 – 06:00)
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={quietHoursEnabled}
                      onChange={(e) => setQuietHoursEnabled(e.target.checked)}
                    />
                    <span>{quietHoursEnabled ? 'Bật' : 'Tắt'}</span>
                  </label>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.45 }}>
                  Tự động tắt tiếng thông báo làm phiền ban đêm khi Cáo đi ngủ (báo thức đã hẹn vẫn luôn phát đúng giờ).
                </div>
              </div>
            </div>

            {/* List of Companion AI Notifications */}
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>
              Thông báo đồng hành ({items.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 12px', color: '#94a3b8', fontSize: 13 }}>
                  Chưa có thông báo mới từ Fox hôm nay.
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      background: '#fff',
                      borderRadius: 12,
                      padding: '10px 12px',
                      border: '1px solid #eadfd2'
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#182640' }}>{item.title}</div>
                    <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3, lineHeight: 1.45 }}>
                      {item.body}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
