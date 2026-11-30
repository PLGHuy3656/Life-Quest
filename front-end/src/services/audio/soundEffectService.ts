import { useUiStore } from '@/stores/uiStore'

let ctx: AudioContext | null = null
let unlockBound = false
let alarmTimer: number | null = null

type AlarmRingSubscriber = (ringing: boolean) => void
const ringSubscribers = new Set<AlarmRingSubscriber>()

function notifyRingSubscribers(ringing: boolean) {
  for (const sub of ringSubscribers) {
    try {
      sub(ringing)
    } catch {
      // ignore
    }
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      ctx = new Ctor()
    } catch {
      return null
    }
  }
  return ctx
}

/** Unlock AudioContext on first user gesture (Chrome/Edge autoplay policy). */
export function bindAudioUnlock(): void {
  if (unlockBound || typeof window === 'undefined') return
  unlockBound = true
  const unlock = () => {
    const c = getCtx()
    if (c && c.state === 'suspended') void c.resume().catch(() => undefined)
    if (c && c.state !== 'suspended') {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
}

function allowed(): boolean {
  if (!useUiStore.getState().soundEnabled) return false
  return true
}

function tone(
  c: AudioContext,
  freq: number,
  start: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number } = {}
): void {
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = opts.type ?? 'sine'
  osc.frequency.setValueAtTime(freq, start)
  const peak = Math.min(0.12, opts.gain ?? 0.11)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(peak, start + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  osc.connect(g).connect(c.destination)
  osc.start(start)
  osc.stop(start + dur + 0.04)
}

function withCtx(fn: (c: AudioContext, t: number) => void): void {
  if (!allowed()) return
  const c = getCtx()
  if (!c) return
  const run = () => fn(c, c.currentTime + 0.02)
  if (c.state === 'suspended') {
    void c.resume().then(run).catch(() => undefined)
  } else {
    run()
  }
}

/**
 * Single standard soft app chime: 2 gentle sine tones (659Hz & 880Hz) with smooth fade-out.
 * Gain peak <= 0.11. Same harmonious sound as "Thử loa".
 */
export function playAppChime(): void {
  withCtx((c, t) => {
    tone(c, 659.25, t, 0.22, { type: 'sine', gain: 0.10 })
    tone(c, 880.0, t + 0.16, 0.32, { type: 'sine', gain: 0.11 })
  })
}

export const soundEffectService = {
  /** Phát tiếng chuông êm chuẩn của ứng dụng */
  playAppChime(): void {
    playAppChime()
  },

  /** Bắt đầu báo thức: kêu ngay lập tức và lặp lại đều đặn mỗi 1800ms cho tới khi bấm Stop */
  startAlarmRing(): void {
    if (alarmTimer !== null) return
    if (!allowed()) return
    playAppChime()
    alarmTimer = window.setInterval(() => {
      playAppChime()
    }, 1800)
    notifyRingSubscribers(true)
  },

  /** Dừng hẳn chuông báo thức */
  stopAlarmRing(): void {
    if (alarmTimer !== null) {
      window.clearInterval(alarmTimer)
      alarmTimer = null
      notifyRingSubscribers(false)
    }
  },

  isAlarmRinging(): boolean {
    return alarmTimer !== null
  },

  subscribeRing(sub: AlarmRingSubscriber): () => void {
    ringSubscribers.add(sub)
    return () => ringSubscribers.delete(sub)
  },

  playFocusComplete(): void {
    playAppChime()
  },

  playDeadlineAlert(): void {
    playAppChime()
  },

  playNotificationPing(): void {
    playAppChime()
  },

  playWinFanfare(): void {
    playAppChime()
  },

  playLoseTone(): void {
    playAppChime()
  },

  playTest(): void {
    playAppChime()
  },

  testSpeaker(): void {
    playAppChime()
  }
}

bindAudioUnlock()
