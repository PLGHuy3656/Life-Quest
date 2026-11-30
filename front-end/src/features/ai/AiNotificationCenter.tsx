import { useEffect, useState } from 'react'
import { Bell, Clock, Moon, Sparkles, X } from 'lucide-react'
import { aiPipelineApi } from '@/services/api/aiPipelineApi'
import { aiNotificationBus, type AiNotificationItem } from '@/services/notifications/aiNotificationBus'
import type { NotificationPlanResponse } from '@/types/ai'

export interface AiNotificationCenterProps {
  open: boolean
  onClose: () => void
}

export function AiNotificationCenter({ open, onClose }: AiNotificationCenterProps) {
  const [items, setItems] = useState<AiNotificationItem[]>(() => aiNotificationBus.getAll())
  const [toast, setToast] = useState<AiNotificationItem | null>(() =>
    aiNotificationBus.getActiveToast()
  )
  const [simHour, setSimHour] = useState<number>(20)
  const [planResult, setPlanResult] = useState<NotificationPlanResponse | null>(null)
  const [loadingPlan, setLoadingPlan] = useState(false)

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

  const runNotificationScheduleSim = async (hour: number) => {
    setSimHour(hour)
    setLoadingPlan(true)
    try {
      const res = await aiPipelineApi.requestNotificationPlan({
        userId: 'demo-user',
        localHour: hour,
        events: [
          {
            id: 'ev-50',
            type: 'ai.progress.halfway',
            title: '🦊 Đạt 50% mục tiêu hôm nay!',
            body: 'Bạn đã đi được nửa chặng đường — hoàn thành thêm 1 Quest để giữ chuỗi nhé.',
            priority: 'NORMAL'
          },
          {
            id: 'ev-dup',
            type: 'ai.progress.halfway',
            title: 'Trùng lặp mốc 50%',
            body: 'Sự kiện trùng để test bộ lọc chống spam.',
            priority: 'NORMAL'
          },
          {
            id: 'ev-muted',
            type: 'group_streak.at_risk',
            title: 'Phòng chat đang tắt tiếng',
            body: 'Nhắc nhóm trong phòng đã bật Mute.',
            priority: 'NORMAL',
            conversationMuted: true
          },
          {
            id: 'ev-alarm',
            type: 'alarm.ringing',
            title: '⏰ Báo thức 06:30 đang reo!',
            body: 'Hoàn thành Mini-game để tắt chuông.',
            priority: 'URGENT'
          }
        ]
      })
      setPlanResult(res)
    } finally {
      setLoadingPlan(false)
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
            zIndex: 1200,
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
          aria-label="Trung tâm Thông báo AI"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1100,
            background: 'rgba(15, 23, 42, 0.45)',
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
              boxShadow: '-12px 0 32px rgba(15,23,42,0.18)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={18} color="#f26733" />
                <h3 style={{ margin: 0, fontSize: 17, color: '#182640' }}>
                  Trung tâm Thông báo AI (FCM Planner)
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

            <div
              style={{
                background: '#fff',
                border: '1px solid #eadfd2',
                borderRadius: 14,
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#182640' }}>
                Mô phỏng lập lịch thông báo FCM (`POST /v1/notifications/schedule`)
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => void runNotificationScheduleSim(20)}
                  disabled={loadingPlan}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    borderRadius: 10,
                    border: simHour === 20 ? '1.5px solid #f26733' : '1px solid #dfd3c5',
                    background: simHour === 20 ? '#fff2e8' : '#fff',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                >
                  <Clock size={14} /> 20:00 Giờ vàng
                </button>
                <button
                  type="button"
                  onClick={() => void runNotificationScheduleSim(23)}
                  disabled={loadingPlan}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    borderRadius: 10,
                    border: simHour === 23 ? '1.5px solid #4338ca' : '1px solid #dfd3c5',
                    background: simHour === 23 ? '#eef2ff' : '#fff',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                >
                  <Moon size={14} /> 23:00 Quiet Hours
                </button>
              </div>

              {planResult && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                  <div style={{ fontSize: 12, color: '#475569' }}>
                    Trạng thái:{' '}
                    <strong>{planResult.inQuietHours ? '🌙 Đang trong Quiet Hours (22:00–06:00)' : '☀️ Ngoài Quiet Hours'}</strong>
                    {' — '}Gửi ngay: <b>{planResult.sendNowCount}</b> | Hoãn sáng mai:{' '}
                    <b>{planResult.deferredCount}</b> | Chặn/Gộp: <b>{planResult.suppressedCount}</b>
                  </div>
                  {planResult.items.map((it) => (
                    <div
                      key={it.id}
                      style={{
                        fontSize: 12,
                        padding: '7px 9px',
                        borderRadius: 10,
                        background:
                          it.decision === 'SEND_NOW'
                            ? '#ecfdf5'
                            : it.decision === 'DEFER_UNTIL_MORNING'
                              ? '#eff6ff'
                              : '#f8fafc',
                        border: '1px solid #e2e8f0'
                      }}
                    >
                      <div style={{ fontWeight: 700, color: '#1e293b' }}>
                        [{it.decision}] {it.type}
                      </div>
                      <div style={{ color: '#475569' }}>
                        {it.scheduledLabel} — {it.reason}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Thông báo gần đây ({items.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.map((item) => (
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
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
