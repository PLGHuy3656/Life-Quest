import { describe, expect, it, vi } from 'vitest'
import {
  getVietnamDateAndPhase,
  mapDomainNotificationToMascotEvent,
  MASCOT_MAX_QUEUE_SIZE,
  MASCOT_PRIORITY,
  MascotRuntimeCoordinator
} from './mascotRuntimeCoordinator'

describe('INT-01K MascotRuntimeCoordinator', () => {
  it('deduplicates repeated eventIds and prioritizes major/critical events ahead of ambient greetings', async () => {
    vi.useFakeTimers()
    const coordinator = new MascotRuntimeCoordinator(500)
    const calls: string[] = []

    // Enqueue before attaching so queue ordering is deterministic
    expect(coordinator.enqueue({ eventId: 'greet-1', name: 'APP_GREETING', priority: MASCOT_PRIORITY.AMBIENT })).toBe(true)
    expect(coordinator.enqueue({ eventId: 'ach-1', name: 'ACHIEVEMENT_UNLOCKED', priority: MASCOT_PRIORITY.MAJOR })).toBe(true)
    expect(coordinator.enqueue({ eventId: 'heart-1', name: 'QUEST_EXPIRED', priority: MASCOT_PRIORITY.CRITICAL })).toBe(true)
    // Duplicate eventId must be dropped
    expect(coordinator.enqueue({ eventId: 'ach-1', name: 'ACHIEVEMENT_UNLOCKED', priority: MASCOT_PRIORITY.MAJOR })).toBe(false)

    const detach = coordinator.attach((name) => {
      calls.push(name)
    })

    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(500)
    await vi.advanceTimersByTimeAsync(500)

    expect(calls).toEqual(['QUEST_EXPIRED', 'ACHIEVEMENT_UNLOCKED', 'APP_GREETING'])
    detach()
    coordinator.dispose()
    vi.useRealTimers()
  })

  it('bounds queue size to MASCOT_MAX_QUEUE_SIZE by dropping lowest-priority tail', () => {
    const coordinator = new MascotRuntimeCoordinator(500)
    for (let i = 0; i < 15; i += 1) {
      coordinator.enqueue({
        eventId: `evt-${i}`,
        name: 'TASK_COMPLETED',
        priority: MASCOT_PRIORITY.NORMAL
      })
    }
    expect(coordinator.getQueueLength()).toBe(MASCOT_MAX_QUEUE_SIZE)
    coordinator.dispose()
  })

  it('maps Asia/Ho_Chi_Minh hours to morning, noon, afternoon, and sleep phases accurately', () => {
    expect(getVietnamDateAndPhase(new Date('2026-12-02T01:00:00Z')).phase).toBe('morning') // 08:00 VN
    expect(getVietnamDateAndPhase(new Date('2026-12-02T05:00:00Z')).phase).toBe('noon')    // 12:00 VN
    expect(getVietnamDateAndPhase(new Date('2026-12-02T09:00:00Z')).phase).toBe('afternoon') // 16:00 VN
    expect(getVietnamDateAndPhase(new Date('2026-12-02T16:30:00Z')).phase).toBe('sleep')   // 23:30 VN
  })

  it('maps committed domain notifications to verified FoxEventMap events', () => {
    expect(mapDomainNotificationToMascotEvent({ id: 'n1', type: 'achievement.unlocked' })?.name).toBe('ACHIEVEMENT_UNLOCKED')
    expect(mapDomainNotificationToMascotEvent({ id: 'n2', type: 'gamification.heart_lost' })?.name).toBe('QUEST_EXPIRED')
    expect(mapDomainNotificationToMascotEvent({ id: 'n3', type: 'social_streak.formed', data: { streakCount: 5 } })?.name).toBe('GROUP_STREAK_ACTIVE')
    expect(mapDomainNotificationToMascotEvent({ id: 'n4', type: 'social_streak.lost' })?.name).toBe('GROUP_STREAK_LOST')
    expect(mapDomainNotificationToMascotEvent({ id: 'n5', type: 'challenge.completed', data: { outcome: 'WIN' } })?.name).toBe('CHALLENGE_WON')
    expect(mapDomainNotificationToMascotEvent({ id: 'n6', type: 'challenge.completed', data: { outcome: 'DRAW' } })?.name).toBe('CHALLENGE_DRAW')
  })
})
