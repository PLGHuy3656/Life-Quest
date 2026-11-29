import { create } from 'zustand'
import type {
  FoxOverlayEventKind,
  FoxPresentationEvent,
} from '@/features/collaboration/collaborationTypes'

const MAX_QUEUE_LENGTH = 3

const DEFAULT_DURATION_BY_KIND: Record<FoxOverlayEventKind, 1600 | 1800 | 2000> = {
  INVITE_ACCEPTED: 1600,
  DUEL_STARTED: 1800,
  DUEL_RESULT: 1800,
  STREAK_MAINTAINED: 1800,
  STREAK_LOST: 2000,
}

export interface FoxEventOverlayState {
  activeEvent: FoxPresentationEvent | null
  queue: FoxPresentationEvent[]
  /** Stable eventId registry ensuring exactly-once presentation (no replay on route re-entry) */
  seenEventIds: string[]

  enqueueEvent: (
    input: Omit<FoxPresentationEvent, 'durationMs' | 'createdAt'> & {
      durationMs?: 1600 | 1800 | 2000
    }
  ) => boolean
  /**
   * FE-18I User-Triggered Replay:
   * Bypasses automatic seenEventIds deduplication ONLY for visual presentation.
   * NEVER mutates Streak, rewards, notifications, or business state.
   */
  replayEvent: (
    input: Omit<FoxPresentationEvent, 'durationMs' | 'createdAt'> & {
      durationMs?: 1600 | 1800 | 2000 | 3500
    }
  ) => void
  dismissActive: () => void
  clearAll: () => void
  resetForTests: () => void
}

export const useFoxEventOverlayStore = create<FoxEventOverlayState>((set, get) => ({
  activeEvent: null,
  queue: [],
  seenEventIds: [],

  enqueueEvent: (input) => {
    const state = get()
    // Exactly-once deduplication by stable eventId
    if (state.seenEventIds.includes(input.eventId)) {
      return false
    }

    const event: FoxPresentationEvent = {
      ...input,
      durationMs: input.durationMs ?? DEFAULT_DURATION_BY_KIND[input.kind],
      createdAt: Date.now(),
    }

    const nextSeen = [...state.seenEventIds, event.eventId]

    if (!state.activeEvent) {
      set({
        activeEvent: event,
        seenEventIds: nextSeen,
      })
      return true
    }

    // Bounded FIFO queue (max 3 waiting events; drop oldest waiting if full)
    const nextQueue =
      state.queue.length >= MAX_QUEUE_LENGTH
        ? [...state.queue.slice(state.queue.length - MAX_QUEUE_LENGTH + 1), event]
        : [...state.queue, event]

    set({
      queue: nextQueue,
      seenEventIds: nextSeen,
    })
    return true
  },

  replayEvent: (input) => {
    const event: FoxPresentationEvent = {
      ...input,
      durationMs: input.durationMs ?? DEFAULT_DURATION_BY_KIND[input.kind],
      createdAt: Date.now(),
    }
    // Presentation-only replay: displays immediately without adding to seenEventIds or mutating Streak
    set({ activeEvent: event })
  },

  dismissActive: () => {
    const state = get()
    if (state.queue.length === 0) {
      set({ activeEvent: null })
      return
    }
    const [next, ...rest] = state.queue
    set({
      activeEvent: next,
      queue: rest,
    })
  },

  clearAll: () => set({ activeEvent: null, queue: [] }),

  resetForTests: () => set({ activeEvent: null, queue: [], seenEventIds: [] }),
}))
