import { useCallback, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { AlarmMinigameModal } from '@/features/ai/AlarmMinigameModal'
import { MorningWakeupPromptModal } from '@/features/ai/MorningWakeupPromptModal'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { notificationsApi } from '@/services/api/notificationsApi'
import { soundEffectService } from '@/services/audio/soundEffectService'
import {
  aiNotificationBus,
  type MorningWakeupPrompt
} from '@/services/notifications/aiNotificationBus'
import { ringMorningAlarm } from '@/services/notifications/morningWakeupPrompt'
import { dailyWakeupState } from '@/services/repositories/dailyWakeupState'
import { morningAlarmStore } from '@/services/repositories/morningAlarmStore'
import { socketClient } from '@/services/socketClient'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationsStore } from '@/stores/notificationsStore'

export const FOX_SLEEPING_MESSAGE = '🦊 Cáo chưa tỉnh, hãy gọi Cáo dậy với @@!'

interface HostToast {
  id: number
  text: string
  actionLabel?: string
  onAction?: () => void
  kind: 'wakeup' | 'info'
}

// One reminder per login session (per user) until Fox is awake.
const remindedUsers = new Set<string>()

function useAlarmBusSnapshot() {
  const [, force] = useState(0)
  useEffect(() => aiNotificationBus.subscribe(() => force((n) => n + 1)), [])
  return {
    alarmOpen: aiNotificationBus.isAlarmModalOpen(),
    prompt: aiNotificationBus.getMorningPrompt()
  }
}

/** Keeps the notifications store in sync with real Backend data + Socket.IO `notification:new`. */
function useLiveNotificationsSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) {
      const store = useNotificationsStore.getState()
      if (store.items.some((n) => n.source === 'LIVE')) store.resetDemoState()
      return
    }
    let cancelled = false
    const load = () => {
      notificationsApi
        .list({ limit: 50 })
        .then((list) => {
          if (!cancelled && Array.isArray(list)) useNotificationsStore.getState().syncLive(list)
        })
        .catch(() => undefined)
    }
    load()
    const unsub = socketClient.subscribeNotifications((payload) => {
      useNotificationsStore.getState().upsertLive({
        id: payload.id,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        data: payload.data ?? null,
        readAt: payload.readAt ?? null,
        createdAt: payload.createdAt
      })
    })
    return () => {
      cancelled = true
      unsub()
    }
  }, [enabled])
}

export function GlobalAlarmHost() {
  const accessToken = useAuthStore((s) => s.accessToken)
  const userId = useAuthStore((s) => s.user?.id ?? '')
  const isAuthenticated = Boolean(accessToken.trim()) && Boolean(userId)
  const { alarmOpen, prompt } = useAlarmBusSnapshot()
  const [toast, setToast] = useState<HostToast | null>(null)
  const [isAlarmRinging, setIsAlarmRinging] = useState(() => soundEffectService.isAlarmRinging())

  useEffect(() => {
    return soundEffectService.subscribeRing(setIsAlarmRinging)
  }, [])

  const toastSeq = useRef(0)
  const toastTimer = useRef<number | null>(null)

  useLiveNotificationsSync(Boolean(accessToken.trim()))

  const showToast = useCallback((t: Omit<HostToast, 'id'>, ttlMs: number | null) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastSeq.current += 1
    setToast({ ...t, id: toastSeq.current })
    toastTimer.current =
      ttlMs === null
        ? null
        : window.setTimeout(() => {
            setToast(null)
            toastTimer.current = null
          }, ttlMs)
  }, [])

  const dismissToast = useCallback(() => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = null
    setToast(null)
  }, [])

  // 1) Login reminder: "Cáo chưa tỉnh" (once per login session until Fox is awake)
  useEffect(() => {
    if (!isAuthenticated) {
      remindedUsers.clear()
      return
    }
    if (dailyWakeupState.isCompleted(userId) || remindedUsers.has(userId)) return
    remindedUsers.add(userId)
    showToast(
      {
        kind: 'wakeup',
        text: FOX_SLEEPING_MESSAGE,
        actionLabel: 'Đánh thức Cáo ngay',
        onAction: () => {
          aiNotificationBus.openAlarmModal()
        }
      },
      null
    )
    foxDialogueBus.emitCustomBubble({ text: FOX_SLEEPING_MESSAGE, emotion: 'alert' })
  }, [isAuthenticated, userId, showToast])

  // Hide the reminder the moment Fox is awake
  useEffect(() => {
    return dailyWakeupState.subscribe((done) => {
      if (done) setToast((t) => (t?.kind === 'wakeup' ? null : t))
    })
  }, [])

  // 2) Light per-minute client check for scheduled morning alarms
  useEffect(() => {
    if (!isAuthenticated) return
    const tick = () => {
      const now = new Date()
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
      const due = morningAlarmStore.consumeDue(hhmm, dayKey, userId)
      if (due.length > 0) ringMorningAlarm(due[0])
    }
    tick()
    const id = window.setInterval(tick, 20_000)
    return () => window.clearInterval(id)
  }, [isAuthenticated, userId])

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    },
    []
  )

  const handleConfirmPrompt = (p: MorningWakeupPrompt) => {
    morningAlarmStore.add({ questId: p.questId, taskTitle: p.taskTitle, wakeTime: p.wakeTime }, userId || undefined)
    aiNotificationBus.clearMorningPrompt()
    const text = `Đã hẹn Cáo kêu dậy lúc ${p.wakeTime} cho nhiệm vụ ${p.taskTitle}!`
    showToast({ kind: 'info', text }, 5200)
    foxDialogueBus.emitCustomBubble({ text: `🦊 ${text}`, emotion: 'happy' })
  }

  return (
    <>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="global-alarm-toast"
          style={{
            position: 'fixed',
            top: 18,
            right: 18,
            zIndex: 1250,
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
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 13, lineHeight: 1.45 }}>{toast.text}</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.()
                    if (toast.kind !== 'wakeup') dismissToast()
                  }}
                  data-testid="global-alarm-toast-action"
                  style={{
                    border: 'none',
                    background: '#f26733',
                    color: '#fff',
                    borderRadius: 10,
                    padding: '6px 12px',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {toast.actionLabel}
                </button>
              )}
              {isAlarmRinging && (
                <button
                  type="button"
                  onClick={() => soundEffectService.stopAlarmRing()}
                  style={{
                    border: 'none',
                    background: '#ef4444',
                    color: '#fff',
                    borderRadius: 10,
                    padding: '6px 12px',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  ⏹ Dừng chuông (Stop)
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={dismissToast}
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

      <AlarmMinigameModal open={alarmOpen} onClose={() => aiNotificationBus.closeAlarmModal()} />

      <MorningWakeupPromptModal
        open={Boolean(prompt)}
        taskTitle={prompt?.taskTitle ?? ''}
        wakeTime={prompt?.wakeTime ?? ''}
        onConfirm={() => prompt && handleConfirmPrompt(prompt)}
        onDecline={() => aiNotificationBus.clearMorningPrompt()}
      />
    </>
  )
}
