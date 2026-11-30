import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { soundEffectService } from '@/services/audio/soundEffectService'
import {
  isMorningWakeTime,
  isoToLocalHHmm,
  normalizeHHmm,
  type MorningAlarm
} from '@/services/repositories/morningAlarmStore'
import { aiNotificationBus } from './aiNotificationBus'

/** Extracts a time like "6h", "6h30", "06:30", "7 giờ 15" from free text (returns 'HH:mm' or null). */
export function extractTimeFromText(text: string): string | null {
  const m = /(?:^|\s)(\d{1,2})\s*(?::|h|giờ)\s*(\d{2})?(?!\d)/i.exec(text)
  if (!m) return null
  const hh = Number(m[1])
  const mm = m[2] ? Number(m[2]) : 0
  if (hh > 23 || mm > 59) return null
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

/**
 * Asks "Có cần Cáo kêu dậy không?" when a task time falls in 05:00–09:00.
 * Returns true when the prompt was requested.
 */
export function maybePromptMorningWakeup(input: {
  taskTitle: string
  /** 'HH:mm' */
  time: string | null | undefined
  questId?: string
}): boolean {
  const hhmm = input.time ? normalizeHHmm(input.time) : null
  if (!hhmm || !isMorningWakeTime(hhmm)) return false
  aiNotificationBus.requestMorningPrompt({
    taskTitle: input.taskTitle,
    wakeTime: hhmm,
    questId: input.questId
  })
  return true
}

export function maybePromptMorningWakeupFromIso(input: {
  taskTitle: string
  iso: string
  questId?: string
}): boolean {
  return maybePromptMorningWakeup({
    taskTitle: input.taskTitle,
    time: isoToLocalHHmm(input.iso),
    questId: input.questId
  })
}

/** Rings a morning alarm: notification + Fox line + sound + opens AlarmMinigameModal. */
export function ringMorningAlarm(alarm: Pick<MorningAlarm, 'taskTitle' | 'wakeTime'>): void {
  soundEffectService.startAlarmRing()
  aiNotificationBus.push({
    title: `⏰ ${alarm.wakeTime} — Cáo gọi bạn dậy!`,
    body: `Đến giờ cho nhiệm vụ "${alarm.taskTitle}". Hoàn thành mini-game để đánh thức Cáo nhé!`,
    category: 'ALARM',
    priority: 'URGENT'
  })
  foxDialogueBus.emitCustomBubble({
    text: `Dậy thôi nào! ⏰ Đã tới ${alarm.wakeTime} cho "${alarm.taskTitle}" rồi đó @@`,
    emotion: 'alert'
  })
  aiNotificationBus.openAlarmModal()
}
