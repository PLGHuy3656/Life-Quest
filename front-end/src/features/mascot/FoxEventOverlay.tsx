import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, FastForward, Flame } from 'lucide-react'
import { CHALLENGE_FOX_CUES } from '@/features/challenges/challengeFoxBridge'
import styles from '@/features/collaboration/Collaboration.module.css'
import { FoxStage } from '@/features/journal/JournalPrimitives'
import { useOptionalCompanion } from '@/features/mascot/CompanionProvider'
import { hasWebGL } from '@/features/mascot/environment'
import { FoxCompanionView } from '@/features/mascot/FoxCompanionView'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useUiStore } from '@/stores/uiStore'

/**
 * Full-Screen Dark Cinematic Fox V2 Event Overlay.
 *
 * - Mounted ONCE inside AppShell.tsx (AppShell unmounts side FoxCompanionRail while active
 *   so strictly at most ONE 3D WebGL context exists at any time).
 * - Renders the real 3D FoxCompanionView (large, centered on a dark radial-lit backdrop)
 *   and dispatches the verified FoxEventName (e.g. STREAK_UPDATED / GROUP_STREAK_ACTIVE
 *   for Fox holding the animated 3D StreakFlame, STREAK_LOST for lightning, CHALLENGE_WON).
 * - Falls back cleanly to approved Gate I FoxStage WebP when prefers-reduced-motion is active
 *   or WebGL is unavailable.
 */
export function FoxEventOverlay() {
  const activeEvent = useFoxEventOverlayStore((s) => s.activeEvent)
  const dismissActive = useFoxEventOverlayStore((s) => s.dismissActive)
  const companion = useOptionalCompanion()
  const reducedMotion = useUiStore((s) => s.reducedMotion)
  const navigate = useNavigate()
  const skipBtnRef = useRef<HTMLButtonElement>(null)

  const effectiveReducedMotion = Boolean(companion?.effectiveReducedMotion || reducedMotion)
  const canUseLive3D = !effectiveReducedMotion && hasWebGL()

  // Dispatch verified FoxEventMap event (and re-trigger briefly while 3D Fox mounts so StreakFlame ignites)
  useEffect(() => {
    if (!activeEvent) return

    const dispatchFoxAnimation = () => {
      if (!companion?.publish || effectiveReducedMotion) return
      const cueSpec = CHALLENGE_FOX_CUES[activeEvent.clipId]
      const payload = cueSpec?.buildPayload({
        challengeId: activeEvent.eventId,
        days: 12,
        members: 4,
      })

      // For streak events, ignite the 3D StreakFlame in the Fox's paw
      if (
        activeEvent.foxEventName === 'STREAK_UPDATED' ||
        activeEvent.foxEventName === 'GROUP_STREAK_ACTIVE'
      ) {
        companion.publish('STREAK_UPDATED', { days: 12 })
      }
      companion.publish(activeEvent.foxEventName, payload as never)
    }

    dispatchFoxAnimation()
    const replayTick1 = canUseLive3D ? window.setTimeout(dispatchFoxAnimation, 350) : null
    const replayTick2 = canUseLive3D ? window.setTimeout(dispatchFoxAnimation, 800) : null

    skipBtnRef.current?.focus()

    const timer = window.setTimeout(() => {
      dismissActive()
    }, activeEvent.durationMs)

    return () => {
      window.clearTimeout(timer)
      if (replayTick1 !== null) window.clearTimeout(replayTick1)
      if (replayTick2 !== null) window.clearTimeout(replayTick2)
    }
  }, [activeEvent, companion, effectiveReducedMotion, canUseLive3D, dismissActive])

  // Escape dismissal
  useEffect(() => {
    if (!activeEvent) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        dismissActive()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeEvent, dismissActive])

  if (!activeEvent) return null

  const cueSpec = CHALLENGE_FOX_CUES[activeEvent.clipId]
  const mood = cueSpec?.staticMood ?? 'cheer'

  return (
    <div
      className={styles.foxOverlayScrim}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismissActive()
      }}
      data-testid="fox-event-overlay"
      data-event-id={activeEvent.eventId}
      data-event-kind={activeEvent.kind}
      data-reduced-motion={effectiveReducedMotion ? '1' : '0'}
    >
      <div
        className={styles.foxOverlayCard}
        role="dialog"
        aria-modal="true"
        aria-live="polite"
        aria-labelledby="fox-event-overlay-title"
      >
        <span className={styles.foxOverlayBadge}>
          <Flame size={13} aria-hidden="true" />
          <span>{cueSpec?.labelVi ?? 'Fox V2'}</span>
        </span>

        <div className={styles.foxOverlayStageWrap}>
          {canUseLive3D ? (
            <FoxCompanionView
              presentation="full"
              label={cueSpec?.labelVi ?? 'Hoạt ảnh Fox V2'}
              style={{ width: '100%', height: '100%', background: 'transparent' }}
            />
          ) : (
            <FoxStage
              mood={mood}
              caption={effectiveReducedMotion ? 'Chế độ giảm chuyển động' : undefined}
            />
          )}
        </div>

        {activeEvent.contextTitle && (
          <h2 id="fox-event-overlay-title" className={styles.foxOverlayTitle}>
            {activeEvent.contextTitle}
          </h2>
        )}

        <p className={styles.foxOverlayDialogue} data-testid="fox-event-overlay-dialogue">
          {activeEvent.dialogueVi}
        </p>

        <div className={styles.foxOverlayActions}>
          <button
            ref={skipBtnRef}
            type="button"
            className={styles.foxOverlaySkipBtn}
            onClick={dismissActive}
            data-testid="fox-event-overlay-skip-btn"
          >
            <FastForward size={14} aria-hidden="true" />
            <span>Bỏ qua</span>
          </button>

          {activeEvent.conversationId && (
            <button
              type="button"
              className={styles.btnTeal}
              onClick={() => {
                const conv = activeEvent.conversationId
                dismissActive()
                if (conv) navigate(`/messages?conv=${conv}`)
              }}
              data-testid="fox-event-overlay-open-chat-btn"
            >
              <span>Mở chat</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
