import { useEffect, useRef } from 'react'
import { useOptionalCompanion } from './CompanionProvider'
import {
  getVietnamDateAndPhase,
  hasGreetedThisPhase,
  mapDomainNotificationToMascotEvent,
  markGreetedThisPhase,
  MASCOT_PRIORITY,
  mascotRuntimeCoordinator,
  type IncomingDomainNotification
} from './mascotRuntimeCoordinator'

export interface MascotEventAdapterProps {
  /** Authoritative level from LIVE GET /api/v1/today (undefined when mock/unauthenticated) */
  authoritativeLevel?: number
  /** Fires Asia/Ho_Chi_Minh time-of-day APP_GREETING or SLEEP_ENTERED once per session phase */
  triggerGreetingOnMount?: boolean
}

export function MascotEventAdapter({
  authoritativeLevel,
  triggerGreetingOnMount = false
}: MascotEventAdapterProps) {
  const companion = useOptionalCompanion()
  const publish = companion?.publish
  const update = companion?.update
  const prevLevelRef = useRef<number | null>(null)

  // Attach bounded priority coordinator to CompanionProvider.publish
  useEffect(() => {
    if (!publish) return
    return mascotRuntimeCoordinator.attach(publish)
  }, [publish])

  // Time-of-day greeting / night sleep in Asia/Ho_Chi_Minh (deduplicated per session phase)
  useEffect(() => {
    if (!publish || !triggerGreetingOnMount) return
    const { businessDay, phase } = getVietnamDateAndPhase()
    if (hasGreetedThisPhase(businessDay, phase)) return
    markGreetedThisPhase(businessDay, phase)

    publish('APP_GREETING')
    if (phase === 'sleep') {
      mascotRuntimeCoordinator.enqueue({
        eventId: `sleep:${businessDay}`,
        name: 'SLEEP_ENTERED',
        payload: { source: 'schedule' },
        priority: MASCOT_PRIORITY.AMBIENT
      })
    }
  }, [publish, triggerGreetingOnMount])

  // Authoritative Level sync + Level-Up reaction (only on real upward transitions, never on reload)
  useEffect(() => {
    if (!update || typeof authoritativeLevel !== 'number' || authoritativeLevel < 1) return
    update({ level: authoritativeLevel })
    if (prevLevelRef.current !== null && authoritativeLevel > prevLevelRef.current) {
      mascotRuntimeCoordinator.enqueue({
        eventId: `level_up:${authoritativeLevel}`,
        name: 'LEVEL_UP',
        payload: { level: authoritativeLevel },
        priority: MASCOT_PRIORITY.MAJOR
      })
    }
    prevLevelRef.current = authoritativeLevel
  }, [update, authoritativeLevel])

  // Subscribe to real committed Socket.IO Notification V2 events bridged via window event
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onNotifNew = (evt: Event) => {
      const payload = (evt as CustomEvent<IncomingDomainNotification>).detail
      if (!payload || typeof payload.type !== 'string') return
      const mapped = mapDomainNotificationToMascotEvent(payload)
      if (mapped) {
        mascotRuntimeCoordinator.enqueue(mapped)
      }
    }
    window.addEventListener('lifequest:notification_new', onNotifNew)
    return () => {
      window.removeEventListener('lifequest:notification_new', onNotifNew)
    }
  }, [])

  return null
}
