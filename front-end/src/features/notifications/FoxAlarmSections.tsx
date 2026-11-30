import { useEffect, useState, useSyncExternalStore } from 'react'
import { BellRing, Trash2 } from 'lucide-react'
import { aiNotificationBus } from '@/services/notifications/aiNotificationBus'
import { ringMorningAlarm } from '@/services/notifications/morningWakeupPrompt'
import { dailyWakeupState } from '@/services/repositories/dailyWakeupState'
import { morningAlarmStore } from '@/services/repositories/morningAlarmStore'
import { useAuthStore } from '@/stores/authStore'

export const FOX_SLEEPING_TEXT = '🦊 Cáo chưa tỉnh, hãy gọi Cáo dậy với @@!'

const cardBase = {
  borderRadius: 12,
  padding: '10px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: 10
} as const

const smallBtn = {
  border: '1px solid #e2d8c8',
  background: '#fff',
  borderRadius: 8,
  padding: '4px 8px',
  fontSize: 11.5,
  fontWeight: 700,
  cursor: 'pointer',
  color: '#475569',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4
} as const

/** Pinned "Cáo chưa tỉnh" card — disappears as soon as Fox is awake today. */
export function FoxSleepingPinnedCard({ onAction }: { onAction?: () => void }) {
  const userId = useAuthStore((s) => s.user?.id ?? '')
  const [done, setDone] = useState(() => dailyWakeupState.isCompleted(userId || undefined))

  useEffect(() => {
    setDone(dailyWakeupState.isCompleted(userId || undefined))
    return dailyWakeupState.subscribe(setDone)
  }, [userId])

  if (done) return null

  return (
    <div
      data-testid="fox-sleeping-pinned-card"
      style={{ ...cardBase, background: '#fef2f2', border: '1.5px solid #fca5a5' }}
    >
      <div style={{ flex: 1, fontSize: 13, fontWeight: 700, color: '#991b1b', lineHeight: 1.4 }}>
        📌 {FOX_SLEEPING_TEXT}
      </div>
      <button
        type="button"
        data-testid="fox-sleeping-call-btn"
        onClick={() => {
          aiNotificationBus.openAlarmModal()
          onAction?.()
        }}
        style={{
          border: 'none',
          background: '#f26733',
          color: '#fff',
          borderRadius: 10,
          padding: '6px 11px',
          fontSize: 12,
          fontWeight: 700,
          cursor: 'pointer',
          whiteSpace: 'nowrap'
        }}
      >
        Gọi Cáo dậy
      </button>
    </div>
  )
}

/** "Báo thức sáng (5h–9h)" list from morningAlarmStore with toggle / delete / test ring. */
export function MorningAlarmSection({ compact = false }: { compact?: boolean }) {
  const userId = useAuthStore((s) => s.user?.id ?? '')
  const alarms = useSyncExternalStore(
    morningAlarmStore.subscribe,
    () => morningAlarmStore.getSnapshot(userId || undefined)
  )

  if (alarms.length === 0) return null

  return (
    <section data-testid="morning-alarm-section" aria-label="Báo thức sáng (5h–9h)">
      <div
        style={{
          fontSize: 11.5,
          fontWeight: 800,
          color: '#64748b',
          textTransform: 'uppercase',
          marginBottom: 6
        }}
      >
        ⏰ Báo thức sáng (5h–9h)
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {alarms.map((a) => (
          <div
            key={a.id}
            data-testid="morning-alarm-item"
            style={{
              ...cardBase,
              background: a.enabled ? '#fff7ed' : '#f8fafc',
              border: '1px solid #fed7aa',
              opacity: a.enabled ? 1 : 0.7,
              flexWrap: compact ? 'wrap' : 'nowrap'
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#182640' }}>{a.wakeTime}</div>
              <div
                style={{
                  fontSize: 12,
                  color: '#475569',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {a.taskTitle}
              </div>
            </div>
            <label style={{ ...smallBtn, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={a.enabled}
                onChange={(e) => morningAlarmStore.setEnabled(a.id, e.target.checked, userId || undefined)}
                aria-label={`${a.enabled ? 'Tắt' : 'Bật'} báo thức ${a.wakeTime}`}
              />
              {a.enabled ? 'Bật' : 'Tắt'}
            </label>
            <button
              type="button"
              style={smallBtn}
              onClick={() => ringMorningAlarm(a)}
              title="Thử chuông"
              aria-label={`Thử chuông ${a.wakeTime}`}
            >
              <BellRing size={12} aria-hidden="true" /> Thử chuông
            </button>
            <button
              type="button"
              style={{ ...smallBtn, color: '#b91c1c', borderColor: '#fecaca' }}
              onClick={() => morningAlarmStore.remove(a.id, userId || undefined)}
              aria-label={`Xóa báo thức ${a.wakeTime}`}
              title="Xóa"
            >
              <Trash2 size={12} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
