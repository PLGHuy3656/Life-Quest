import { useEffect } from 'react'
import { create } from 'zustand'
import type { WorkEntityType } from '@/features/work/creationContract'

export type ActiveSheet =
  | null
  | 'quick-create'
  | 'manage-pins'
  | 'search'
  | 'notifications'
  | 'api-status'

const REDUCED_MOTION_KEY = 'lq_reduced_motion'
const PINNED_RAIL_COLLAPSED_KEY = 'lq_pinned_rail_collapsed'
const SOUND_KEY = 'lq_sound_enabled'

function readBool(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback
  try {
    const v = window.localStorage.getItem(key)
    return v === null ? fallback : v === '1'
  } catch {
    return fallback
  }
}

function writeBool(key: string, value: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, value ? '1' : '0')
  } catch {
    // Ignore storage errors
  }
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(REDUCED_MOTION_KEY) === '1'
  } catch {
    return false
  }
}

function getDefaultPinnedRailCollapsed(): boolean {
  if (typeof window === 'undefined') return true
  try {
    const stored = window.localStorage.getItem(PINNED_RAIL_COLLAPSED_KEY)
    if (stored === '0') return false
    if (stored === '1') return true
  } catch {
    // Ignore storage errors
  }
  // FE-04A.3: PinnedTaskRail defaults collapsed for new users and fresh UI state
  return true
}

function persistPinnedRailCollapsed(collapsed: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PINNED_RAIL_COLLAPSED_KEY, collapsed ? '1' : '0')
  } catch {
    // Ignore storage errors
  }
}

export function applyReducedMotionClass(enabled: boolean): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('lq-rm', enabled)
}

interface UiState {
  /** Owners (ids) of currently open focus overlays; floating bars hide while non-empty */
  focusOverlayOwners: string[]
  soundEnabled: boolean
  registerFocusOverlay: (id: string) => void
  unregisterFocusOverlay: (id: string) => void
  setSoundEnabled: (enabled: boolean) => void
  reducedMotion: boolean
  activeSheet: ActiveSheet
  searchQuery: string
  pinnedRailCollapsed: boolean
  foxRailCollapsed: boolean
  quickCreateDraft: string
  quickCreateEntityType: WorkEntityType
  quickCreateDate: string
  quickCreateTime: string
  socialComposerDraft: string
  setReducedMotion: (enabled: boolean) => void
  toggleReducedMotion: () => void
  openSheet: (sheet: Exclude<ActiveSheet, null>) => void
  closeSheet: () => void
  setSearchQuery: (query: string) => void
  setPinnedRailCollapsed: (collapsed: boolean) => void
  togglePinnedRail: () => void
  setFoxRailCollapsed: (collapsed: boolean) => void
  toggleFoxRail: () => void
  setQuickCreateDraft: (draft: string) => void
  setQuickCreateEntityType: (entityType: WorkEntityType) => void
  setQuickCreateDate: (date: string) => void
  setQuickCreateTime: (time: string) => void
  setSocialComposerDraft: (draft: string) => void
}

const initialReducedMotion = readReducedMotion()
applyReducedMotionClass(initialReducedMotion)

export const useUiStore = create<UiState>((set, get) => ({
  focusOverlayOwners: [],
  soundEnabled: readBool(SOUND_KEY, true),
  registerFocusOverlay: (id) =>
    set((s) => (s.focusOverlayOwners.includes(id) ? s : { focusOverlayOwners: [...s.focusOverlayOwners, id] })),
  unregisterFocusOverlay: (id) =>
    set((s) => (s.focusOverlayOwners.includes(id) ? { focusOverlayOwners: s.focusOverlayOwners.filter((o) => o !== id) } : s)),
  setSoundEnabled: (soundEnabled) => {
    writeBool(SOUND_KEY, soundEnabled)
    set({ soundEnabled })
  },
  reducedMotion: initialReducedMotion,
  activeSheet: null,
  searchQuery: '',
  pinnedRailCollapsed: getDefaultPinnedRailCollapsed(),
  foxRailCollapsed: false,
  quickCreateDraft: '',
  quickCreateEntityType: 'TASK',
  quickCreateDate: '',
  quickCreateTime: '',
  socialComposerDraft: '',
  setReducedMotion: (enabled) => {
    applyReducedMotionClass(enabled)
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(REDUCED_MOTION_KEY, enabled ? '1' : '0')
      } catch {
        // Ignore storage errors
      }
    }
    set({ reducedMotion: enabled })
  },
  toggleReducedMotion: () => {
    get().setReducedMotion(!get().reducedMotion)
  },
  openSheet: (sheet) => set({ activeSheet: sheet }),
  closeSheet: () => set({ activeSheet: null }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setPinnedRailCollapsed: (pinnedRailCollapsed) => {
    persistPinnedRailCollapsed(pinnedRailCollapsed)
    set({ pinnedRailCollapsed })
  },
  togglePinnedRail: () =>
    set((s) => {
      const next = !s.pinnedRailCollapsed
      persistPinnedRailCollapsed(next)
      return { pinnedRailCollapsed: next }
    }),
  setFoxRailCollapsed: (foxRailCollapsed) => set({ foxRailCollapsed }),
  toggleFoxRail: () => set((s) => ({ foxRailCollapsed: !s.foxRailCollapsed })),
  setQuickCreateDraft: (quickCreateDraft) => set({ quickCreateDraft }),
  setQuickCreateEntityType: (quickCreateEntityType) => set({ quickCreateEntityType }),
  setQuickCreateDate: (quickCreateDate) => set({ quickCreateDate }),
  setQuickCreateTime: (quickCreateTime) => set({ quickCreateTime }),
  setSocialComposerDraft: (socialComposerDraft) => set({ socialComposerDraft })
}))

/** Registers an overlay while open is true so floating bars hide (PlayerStatsRail, search bar, chat bubbles). */
export function useFocusOverlay(id: string, open: boolean): void {
  useEffect(() => {
    if (!open) return undefined
    useUiStore.getState().registerFocusOverlay(id)
    return () => useUiStore.getState().unregisterFocusOverlay(id)
  }, [id, open])
}
