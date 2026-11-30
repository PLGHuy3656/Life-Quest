import { useEffect, useState } from 'react'
import { AlarmClock, Calendar, CheckCircle2, FastForward, RefreshCw, Sparkles, X } from 'lucide-react'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { soundEffectService } from '@/services/audio/soundEffectService'
import { aiPipelineApi } from '@/services/api/aiPipelineApi'
import { gamificationApi, type DailyBonusResult } from '@/services/api/gamificationApi'
import { aiNotificationBus } from '@/services/notifications/aiNotificationBus'
import { dailyWakeupState } from '@/services/repositories/dailyWakeupState'
import { useAuthStore } from '@/stores/authStore'
import { useFocusOverlay } from '@/stores/uiStore'
import type { DailyWakeupAlarmStatus } from '@/types/ai'

export interface AlarmMinigameModalProps {
  open: boolean
  onClose: () => void
  onStatusChange?: (completedToday: boolean) => void
}

function getTodayDateKey(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export function AlarmMinigameModal({ open, onClose, onStatusChange }: AlarmMinigameModalProps) {
  useFocusOverlay('alarm-minigame-modal', open)

  const [isAlarmRinging, setIsAlarmRinging] = useState(() => soundEffectService.isAlarmRinging())

  useEffect(() => {
    return soundEffectService.subscribeRing(setIsAlarmRinging)
  }, [])

  useEffect(() => {
    if (!open) {
      soundEffectService.stopAlarmRing()
    }
  }, [open])

  const [simDateKey, setSimDateKey] = useState<string>(() => getTodayDateKey())
  const [status, setStatus] = useState<DailyWakeupAlarmStatus | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [bonusResult, setBonusResult] = useState<DailyBonusResult | null>(null)

  // Game-specific interactive states
  const [mathInputs, setMathInputs] = useState<string[]>([])
  const [typingInput, setTypingInput] = useState('')
  const [tapCount, setTapCount] = useState(0)
  const [memoryStepIdx, setMemoryStepIdx] = useState(0)
  const [showingSequence, setShowingSequence] = useState(false)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)

  const playSequencePreview = (seq: string[]) => {
    setShowingSequence(true)
    setMemoryStepIdx(0)
    setErrorMsg(null)
    seq.forEach((id, idx) => {
      window.setTimeout(() => setHighlightedId(id), idx * 650 + 150)
      window.setTimeout(() => setHighlightedId(null), idx * 650 + 520)
    })
    window.setTimeout(() => {
      setShowingSequence(false)
      setHighlightedId(null)
    }, seq.length * 650 + 250)
  }

  const loadDailyWakeup = async (dateKey: string) => {
    setLoading(true)
    setErrorMsg(null)
    setTypingInput('')
    setTapCount(0)
    setMemoryStepIdx(0)
    try {
      const activeUserId = useAuthStore.getState().user?.id || 'guest'
      const data = await aiPipelineApi.getDailyWakeupAlarm({
        userId: activeUserId,
        dateKey,
        alarmTime: '07:00'
      })
      setStatus(data)
      dailyWakeupState.setCompleted(data.completedToday, activeUserId)
      onStatusChange?.(data.completedToday)
      const ch = data.todayChallenge
      if (ch.mathProblems) {
        setMathInputs(ch.mathProblems.map(() => ''))
      }
      if (!data.completedToday && ch.miniGameType === 'MEMORY_SEQUENCE' && ch.memorySequence) {
        playSequencePreview(ch.memorySequence)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open) {
      void loadDailyWakeup(simDateKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, simDateKey])

  if (!open) return null

  const challenge = status?.todayChallenge ?? null
  const solved = Boolean(status?.completedToday)

  const completeWakeupMission = async () => {
    if (!status || !challenge || solved) return
    setErrorMsg(null)
    const authState = useAuthStore.getState()
    const activeUserId = authState.user?.id || 'guest'
    const updated = await aiPipelineApi.completeDailyWakeupAlarm({
      userId: activeUserId,
      dateKey: status.dateKey
    })
    let nextBonus: DailyBonusResult | null = null
    if (Boolean(authState.accessToken.trim())) {
      try {
        nextBonus = await gamificationApi.claimDailyBonus('WAKEUP_ALARM')
        setBonusResult(nextBonus)
      } catch {
        nextBonus = null
      }
    }
    setStatus(updated)
    dailyWakeupState.setCompleted(true, activeUserId)
    onStatusChange?.(true)
    soundEffectService.stopAlarmRing()
    soundEffectService.playWinFanfare()

    const bonusText =
      nextBonus && !nextBonus.granted
        ? `Đã nhận đủ ${nextBonus.maxPerDay}/${nextBonus.maxPerDay} lượt Bonus hôm nay`
        : `+${nextBonus?.xp ?? 50} Bonus XP, +${nextBonus?.coin ?? 50} Bonus Coin`

    foxDialogueBus.emitCustomBubble({
      text: `Cáo sẵn sàng! 🦊✨ Cảm ơn bạn đã đánh thức Fox (${bonusText})!`,
      emotion: 'happy'
    })
    aiNotificationBus.push({
      title: `🦊 Cáo sẵn sàng! (${bonusText})`,
      body: `Đã hoàn thành nhiệm vụ Đánh thức cáo ngày ${status.dateKey}. Hẹn 07:00 sáng mai nhé!`,
      category: 'ALARM',
      priority: 'HIGH'
    })
  }

  const handleMemoryClick = (id: string) => {
    if (!challenge?.memorySequence || showingSequence || solved) return
    const expected = challenge.memorySequence[memoryStepIdx]
    if (id === expected) {
      const nextIdx = memoryStepIdx + 1
      setMemoryStepIdx(nextIdx)
      setErrorMsg(null)
      if (nextIdx >= challenge.memorySequence.length) {
        void completeWakeupMission()
      }
    } else {
      setMemoryStepIdx(0)
      setErrorMsg('Chưa đúng thứ tự rồi! Bấm "Xem lại chuỗi" và thử lại nhé.')
    }
  }

  const handleMathVerify = () => {
    if (!challenge?.mathProblems) return
    const allCorrect = challenge.mathProblems.every(
      (p, idx) => Number(mathInputs[idx]?.trim()) === p.answer
    )
    if (allCorrect) {
      void completeWakeupMission()
    } else {
      setErrorMsg('Một phép tính chưa chính xác — kiểm tra lại nhé!')
    }
  }

  const handleTypingVerify = () => {
    if (!challenge?.typingTarget) return
    if (typingInput.trim().toLowerCase() === challenge.typingTarget.trim().toLowerCase()) {
      void completeWakeupMission()
    } else {
      setErrorMsg('Hãy gõ chính xác câu khẳng định (không phân biệt chữ hoa/thường).')
    }
  }

  const handleQuickTap = () => {
    if (!challenge?.quickTapTargetCount || solved) return
    const next = tapCount + 1
    setTapCount(next)
    if (next >= challenge.quickTapTargetCount) {
      void completeWakeupMission()
    }
  }

  const handleModalClose = () => {
    soundEffectService.stopAlarmRing()
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-label="Báo thức 07:00 — Nhiệm vụ Daily khởi đầu ngày mới"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1150,
        background: 'rgba(15, 23, 42, 0.58)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={handleModalClose}
    >
      <div
        style={{
          width: 'min(500px, 100%)',
          background: '#fffaf4',
          borderRadius: 22,
          padding: 20,
          boxShadow: '0 24px 60px rgba(15,23,42,0.32)',
          border: '1.5px solid #f0dfd0',
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlarmClock size={20} color="#f26733" />
            <div>
              <h3 style={{ margin: 0, fontSize: 16.5, color: '#182640' }}>
                {solved
                  ? '🦊 Cáo sẵn sàng! (07:00)'
                  : `💤 Đánh thức cáo — Báo thức ${status?.alarmTime ?? '07:00'} (Bonus)`}
              </h3>
              <div style={{ fontSize: 11.5, color: '#64748b', display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                <Calendar size={12} /> Ngày {simDateKey} · Chơi 1 lần/ngày · Tự đổi mini-game qua ngày mới
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleModalClose}
            aria-label="Đóng báo thức"
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              border: '1px solid #e5d8c8',
              background: '#fff',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={16} />
          </button>
        </div>

        {isAlarmRinging && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              borderRadius: 10,
              background: '#fef2f2',
              border: '1px solid #fecaca'
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 700, color: '#dc2626' }}>
              🔔 Chuông đang reo!
            </span>
            <button
              type="button"
              onClick={() => soundEffectService.stopAlarmRing()}
              style={{
                border: 'none',
                background: '#dc2626',
                color: '#fff',
                borderRadius: 8,
                padding: '5px 12px',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              ⏹ Dừng chuông (Stop)
            </button>
          </div>
        )}

        {loading || !challenge ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
            LifeQuest đang chuẩn bị nhiệm vụ thức dậy 06:00...
          </div>
        ) : solved ? (
          <div
            style={{
              background: '#ecfdf5',
              border: '1.5px solid #6ee7b7',
              borderRadius: 16,
              padding: 18,
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8
            }}
          >
            <CheckCircle2 size={36} color="#059669" />
            <div style={{ fontSize: 15.5, fontWeight: 800, color: '#065f46' }}>
              🦊 Cáo sẵn sàng!
            </div>
            <div style={{ fontSize: 13, color: '#047857' }}>
              {bonusResult && !bonusResult.granted ? (
                <>
                  Bạn đã đánh thức Fox thành công! <strong>Đã nhận đủ 2/2 lượt Bonus hôm nay</strong>. Hẹn{' '}
                  <strong>07:00 sáng mai</strong> với mini-game mới!
                </>
              ) : (
                <>
                  Bạn đã đánh thức Fox thành công và nhận <strong>+{bonusResult?.xp ?? 50} Bonus XP</strong> &amp;{' '}
                  <strong>+{bonusResult?.coin ?? 50} Bonus Coin</strong>
                  {bonusResult ? ` (Lượt ${bonusResult.countToday}/${bonusResult.maxPerDay})` : ''}. Hẹn{' '}
                  <strong>07:00 sáng mai</strong> với mini-game mới!
                </>
              )}
            </div>
            <div style={{ fontSize: 11.5, color: '#0f766e', fontWeight: 600 }}>
              Bonus +50 Coin &amp; +50 XP — Tối đa 2 lần/ngày, không nhân Streak
            </div>
            <div style={{ fontSize: 12.5, fontStyle: 'italic', color: '#065f46' }}>
              “{challenge.affirmation}”
            </div>
          </div>
        ) : (
          <div
            style={{
              background: '#fff',
              borderRadius: 16,
              padding: 16,
              border: '1px solid #eadfd2',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: 14.5, color: '#182640' }}>
                Thử thách hôm nay: {challenge.title}
              </div>
              <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3 }}>
                {challenge.instruction}
              </div>
              <div style={{ fontSize: 12, color: '#d9531e', marginTop: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={13} /> {challenge.foxPrompt}
              </div>
            </div>

            {challenge.miniGameType === 'MEMORY_SEQUENCE' && challenge.memoryPalette && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  {challenge.memoryPalette.map((item) => {
                    const lit = highlightedId === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={showingSequence}
                        onClick={() => handleMemoryClick(item.id)}
                        style={{
                          padding: '14px 8px',
                          borderRadius: 14,
                          border: lit ? '2.5px solid #f26733' : '1.5px solid #e5d8c8',
                          background: lit ? '#fff0e5' : '#fffaf5',
                          transform: lit ? 'scale(1.06)' : 'scale(1)',
                          transition: 'all 140ms ease',
                          cursor: showingSequence ? 'wait' : 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 4
                        }}
                      >
                        <span style={{ fontSize: 26 }}>{item.emoji}</span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#182640' }}>
                          {item.label}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                  <span>
                    {showingSequence
                      ? '👀 Đang phát chuỗi mẫu...'
                      : `Tiến độ bấm: ${memoryStepIdx}/${challenge.memorySequence?.length ?? 0}`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      challenge.memorySequence && playSequencePreview(challenge.memorySequence)
                    }
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      border: '1px solid #dfd3c5',
                      background: '#fff',
                      borderRadius: 8,
                      padding: '4px 8px',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <RefreshCw size={12} /> Xem lại chuỗi
                  </button>
                </div>
              </div>
            )}

            {challenge.miniGameType === 'MATH' && challenge.mathProblems && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {challenge.mathProblems.map((prob, idx) => (
                  <div
                    key={prob.expression}
                    style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                  >
                    <span style={{ fontWeight: 800, fontSize: 15, minWidth: 110 }}>
                      {prob.expression} =
                    </span>
                    <input
                      type="number"
                      value={mathInputs[idx] ?? ''}
                      onChange={(e) => {
                        const next = [...mathInputs]
                        next[idx] = e.target.value
                        setMathInputs(next)
                      }}
                      placeholder="Nhập đáp án..."
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        borderRadius: 10,
                        border: '1.5px solid #dfd3c5',
                        fontSize: 14
                      }}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleMathVerify}
                  style={{
                    marginTop: 4,
                    padding: '9px 14px',
                    borderRadius: 12,
                    border: 'none',
                    background: '#f26733',
                    color: '#fff',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Đánh thức cáo ngay!
                </button>
              </div>
            )}

            {challenge.miniGameType === 'TYPING' && challenge.typingTarget && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#fff7ed',
                    border: '1px dashed #f59e0b',
                    fontSize: 13.5,
                    fontWeight: 700,
                    color: '#9a3412'
                  }}
                >
                  {challenge.typingTarget}
                </div>
                <input
                  type="text"
                  value={typingInput}
                  onChange={(e) => setTypingInput(e.target.value)}
                  placeholder="Gõ câu khẳng định..."
                  style={{
                    padding: '9px 12px',
                    borderRadius: 10,
                    border: '1.5px solid #dfd3c5',
                    fontSize: 13.5
                  }}
                />
                <button
                  type="button"
                  onClick={handleTypingVerify}
                  style={{
                    padding: '9px 14px',
                    borderRadius: 12,
                    border: 'none',
                    background: '#f26733',
                    color: '#fff',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Kiểm tra &amp; Đánh thức cáo!
                </button>
              </div>
            )}

            {challenge.miniGameType === 'QUICK_TAP' && challenge.quickTapTargetCount && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  onClick={handleQuickTap}
                  style={{
                    width: 140,
                    height: 140,
                    borderRadius: '50%',
                    border: '4px solid #f26733',
                    background: 'linear-gradient(135deg, #fff2e8, #ffd9c2)',
                    fontSize: 18,
                    fontWeight: 800,
                    color: '#c2410c',
                    cursor: 'pointer'
                  }}
                >
                  ⏰ CHẠM!
                  <div style={{ fontSize: 14, marginTop: 4 }}>
                    {tapCount} / {challenge.quickTapTargetCount}
                  </div>
                </button>
              </div>
            )}

            {errorMsg && (
              <div style={{ fontSize: 12.5, color: '#dc2626', fontWeight: 600 }}>{errorMsg}</div>
            )}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #efe4d7',
            paddingTop: 10,
            fontSize: 11.5,
            color: '#64748b'
          }}
        >
          <span>Chế độ QA: test xoay vòng mini-game qua ngày mới</span>
          <button
            type="button"
            onClick={() => setSimDateKey((prev) => addDaysToDateKey(prev, 1))}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 10px',
              borderRadius: 10,
              border: '1px solid #d7c7b5',
              background: '#fff',
              color: '#182640',
              fontWeight: 700,
              fontSize: 11.5,
              cursor: 'pointer'
            }}
          >
            <FastForward size={13} /> Giả lập sang ngày mai (07:00)
          </button>
        </div>
      </div>
    </div>
  )
}
