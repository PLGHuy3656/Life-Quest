import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import {
  COSMETIC_CATALOG,
  OUTFIT_PRESETS,
  type CosmeticItemId,
  type CosmeticSlot,
  type OutfitPresetId
} from '@/mascot/cosmetics/cosmeticContract'
import type { FoxController, FoxEventResult } from '@/mascot/FoxController'
import type { FoxPoseMode } from '@/mascot/FoxExpressivePose'
import type { FoxEventName, FoxEventPayloads } from '@/mascot/FoxEventMap'
import type { FoxActivity, FoxMood, FoxOneShotClip } from '@/mascot/foxContract'
import { useAuthStore } from '@/stores/authStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useUiStore } from '@/stores/uiStore'
import { shopApi } from '@/services/api/shopApi'
import { usePrefersReducedMotion } from './environment'

export type VoiceUiPhase =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'suggesting'
  | 'notebook_open'
  | 'writing'
  | 'confirmed'
  | 'retry'
  | 'cancelled'
  | 'permission_denied'

export interface CompanionSettings {
  level: number
  mood: FoxMood
  activity: FoxActivity
  interaction: boolean
  lookAt: boolean
  idleVariation: boolean
}

export interface CompanionEventLog {
  id: number
  at: number
  name: string
  results: { instance: string; result: FoxEventResult }[]
}

export interface CompanionInstanceMeta {
  presentation: string
  label: string
}

export type EquippedCosmeticMap = Partial<Record<CosmeticSlot, CosmeticItemId>>

export const PREVIEW_COSMETICS_STORAGE_KEY = 'lq.mascot.previewCosmetics.v1'

function loadStoredPreviewCosmetics(): EquippedCosmeticMap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(PREVIEW_COSMETICS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return {}
    const next: EquippedCosmeticMap = {}
    for (const [slot, itemId] of Object.entries(parsed)) {
      if (typeof itemId !== 'string') continue
      const def = COSMETIC_CATALOG[itemId as CosmeticItemId]
      if (def && def.slot === slot) {
        next[def.slot] = itemId as CosmeticItemId
      }
    }
    return next
  } catch {
    return {}
  }
}

function saveStoredPreviewCosmetics(map: EquippedCosmeticMap): void {
  if (typeof window === 'undefined') return
  try {
    const keys = Object.keys(map)
    if (keys.length === 0) {
      window.localStorage.removeItem(PREVIEW_COSMETICS_STORAGE_KEY)
    } else {
      window.localStorage.setItem(PREVIEW_COSMETICS_STORAGE_KEY, JSON.stringify(map))
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface CompanionContextValue {
  settings: CompanionSettings
  update: (patch: Partial<CompanionSettings>) => void
  effectiveReducedMotion: boolean
  modelUrl: string
  /** Effective appearance currently rendered on Fox V2 (persisted + local preview overlay) */
  equippedCosmetics: EquippedCosmeticMap
  /** Confirmed server-persisted outfit (empty while Equipment Persistence API is pending) */
  persistedCosmetics: EquippedCosmeticMap
  /** Temporary local-only visual try-on selections */
  previewCosmetics: EquippedCosmeticMap
  /** True when local preview differs from confirmed persisted equipment */
  hasUnsavedPreview: boolean
  /** Backend equipment persistence capability status */
  equipmentPersistenceStatus: 'PENDING_API' | 'LIVE'
  equipCosmetic: (itemId: CosmeticItemId) => void
  unequipSlot: (slot: CosmeticSlot) => void
  applyOutfit: (presetId: OutfitPresetId) => void
  resetCosmetics: () => void
  restoreEquippedOutfit: () => void
  voicePhase: VoiceUiPhase
  dispatchVoiceEvent: (
    event:
      | 'VOICE_LISTEN_STARTED'
      | 'VOICE_LISTENING'
      | 'VOICE_PROCESSING'
      | 'TASK_SUGGESTION_READY'
      | 'TASK_NOTEBOOK_OPEN'
      | 'TASK_WRITING'
      | 'TASK_CREATED'
      | 'VOICE_RETRY_REQUESTED'
      | 'VOICE_CANCELLED'
      | 'VOICE_PERMISSION_DENIED',
    payload?: Record<string, unknown>
  ) => void
  publish: <E extends FoxEventName>(name: E, payload?: FoxEventPayloads[E]) => void
  setPoseMode: (mode: FoxPoseMode) => void
  playClip: (clip: FoxOneShotClip) => void
  setActivityTempo: (scale: number) => void
  register: (controller: FoxController, meta: CompanionInstanceMeta) => () => void
  activeInstanceCount: number
  eventLog: CompanionEventLog[]
}

const CompanionContext = createContext<CompanionContextValue | null>(null)

// eslint-disable-next-line react-refresh/only-export-components
export function useCompanion(): CompanionContextValue {
  const ctx = useContext(CompanionContext)
  if (!ctx) throw new Error('useCompanion must be used within CompanionProvider')
  return ctx
}

// eslint-disable-next-line react-refresh/only-export-components
export function useOptionalCompanion(): CompanionContextValue | null {
  return useContext(CompanionContext)
}

const MODEL_URL = `${import.meta.env.BASE_URL}models/fox_v2_anim_e2.glb`

const VOICE_EVENT_TO_PHASE: Record<string, VoiceUiPhase> = {
  VOICE_LISTEN_STARTED: 'listening',
  VOICE_LISTENING: 'listening',
  VOICE_PROCESSING: 'processing',
  TASK_SUGGESTION_READY: 'suggesting',
  TASK_NOTEBOOK_OPEN: 'notebook_open',
  TASK_WRITING: 'writing',
  TASK_CREATED: 'confirmed',
  VOICE_RETRY_REQUESTED: 'retry',
  VOICE_CANCELLED: 'cancelled',
  VOICE_PERMISSION_DENIED: 'permission_denied'
}

export function CompanionProvider({ children }: { children: ReactNode }) {
  const osReducedMotion = usePrefersReducedMotion()
  const uiReducedMotion = useUiStore((s) => s.reducedMotion)
  const effectiveReducedMotion = osReducedMotion || uiReducedMotion
  const accessToken = useAuthStore((s) => s.accessToken)
  const isAuthenticated = Boolean(accessToken.trim())
  const isLiveAuth = isAuthenticated && accessToken !== 'mock-local-session-token'
  const isMockSession = useMockProfileStore((s) => s.isMockSession)
  const isSignedIn = isAuthenticated || isMockSession

  const [settings, setSettings] = useState<CompanionSettings>({
    level: isSignedIn ? 5 : 1,
    mood: 'neutral',
    activity: 'idle',
    interaction: true,
    lookAt: true,
    idleVariation: true
  })

  // Confirmed server-persisted outfit hydrated from live Backend Inventory API
  const [persistedCosmetics, setPersistedCosmetics] = useState<EquippedCosmeticMap>({})
  // Only hydrate stored personal cosmetics when the user is signed in
  const [previewCosmetics, setPreviewCosmetics] = useState<EquippedCosmeticMap>(() =>
    isSignedIn ? loadStoredPreviewCosmetics() : {}
  )
  const equipmentPersistenceStatus: 'PENDING_API' | 'LIVE' = isLiveAuth ? 'LIVE' : 'PENDING_API'
  const prevSignedInRef = useRef(isSignedIn)

  const syncPersistedCosmetics = useCallback(async () => {
    if (!isLiveAuth) {
      setPersistedCosmetics({})
      return
    }
    try {
      const inventory = await shopApi.getInventory({ isEquipped: true })
      if (!Array.isArray(inventory)) return
      const next: EquippedCosmeticMap = {}
      const catalogEntries = Object.values(COSMETIC_CATALOG)
      for (const inv of inventory) {
        if (!inv.isEquipped) continue
        const assetRef = inv.rewardItem?.assetRef?.trim() ?? ''
        const code = inv.rewardItem?.code?.trim() ?? ''
        const stem = assetRef
          ? assetRef.split('/').pop()?.replace(/\.glb$/i, '') ?? ''
          : ''
        const matchedDef = catalogEntries.find(
          (def) =>
            (assetRef.length > 0 && def.path === assetRef) ||
            (stem.length > 0 && def.id === stem) ||
            (code.length > 0 &&
              (def.id === code || def.id === code.replace(/^fox_/, '').toLowerCase()))
        )
        if (matchedDef) {
          next[matchedDef.slot] = matchedDef.id as CosmeticItemId
        }
      }
      setPersistedCosmetics(next)
    } catch {
      // Keep last known cosmetics if network fails
    }
  }, [isLiveAuth])

  useEffect(() => {
    void syncPersistedCosmetics()
    if (typeof window === 'undefined' || !isLiveAuth) return
    const onWardrobeChanged = () => {
      void syncPersistedCosmetics()
    }
    window.addEventListener('lq:wardrobe-changed', onWardrobeChanged)
    return () => window.removeEventListener('lq:wardrobe-changed', onWardrobeChanged)
  }, [isLiveAuth, syncPersistedCosmetics])

  useEffect(() => {
    if (isSignedIn && !prevSignedInRef.current) {
      setPreviewCosmetics(loadStoredPreviewCosmetics())
      setSettings((prev) => ({ ...prev, level: Math.max(prev.level, 5) }))
    } else if (!isSignedIn && prevSignedInRef.current) {
      setPreviewCosmetics({})
      setSettings((prev) => ({
        ...prev,
        level: 1,
        mood: 'neutral',
        activity: 'idle'
      }))
    }
    prevSignedInRef.current = isSignedIn
  }, [isSignedIn])

  useEffect(() => {
    if (!isSignedIn) return
    saveStoredPreviewCosmetics(previewCosmetics)
  }, [previewCosmetics, isSignedIn])

  useEffect(() => {
    if (typeof window === 'undefined' || !isSignedIn) return
    const onStorage = (e: StorageEvent) => {
      if (e.key === PREVIEW_COSMETICS_STORAGE_KEY) {
        setPreviewCosmetics(loadStoredPreviewCosmetics())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [isSignedIn])

  const equippedCosmetics = useMemo<EquippedCosmeticMap>(
    () => ({ ...persistedCosmetics, ...previewCosmetics }),
    [persistedCosmetics, previewCosmetics]
  )

  const hasUnsavedPreview = useMemo(() => {
    const previewKeys = Object.keys(previewCosmetics) as CosmeticSlot[]
    return previewKeys.some((slot) => previewCosmetics[slot] !== persistedCosmetics[slot])
  }, [previewCosmetics, persistedCosmetics])
  const [voicePhase, setVoicePhase] = useState<VoiceUiPhase>('idle')
  const [eventLog, setEventLog] = useState<CompanionEventLog[]>([])
  const [activeInstanceCount, setActiveInstanceCount] = useState(0)

  const instancesRef = useRef(new Map<string, { c: FoxController; meta: CompanionInstanceMeta }>())
  const seqRef = useRef(0)

  const update = useCallback((patch: Partial<CompanionSettings>) => {
    setSettings((prev) => {
      const changed = (Object.keys(patch) as (keyof CompanionSettings)[]).some(
        (k) => patch[k] !== prev[k]
      )
      return changed ? { ...prev, ...patch } : prev
    })
  }, [])

  const publish = useCallback(<E extends FoxEventName>(name: E, payload?: FoxEventPayloads[E]) => {
    const results: CompanionEventLog['results'] = []
    for (const [id, { c }] of instancesRef.current) {
      results.push({ instance: id, result: c.handleEvent(name as string, payload) })
    }
    if (name === 'LEVEL_UP' && payload && typeof (payload as { level?: number }).level === 'number') {
      setSettings((prev) => ({ ...prev, level: (payload as { level: number }).level }))
    }
    setEventLog((prev) => [{ id: ++seqRef.current, at: Date.now(), name, results }, ...prev].slice(0, 15))
  }, [])

  const dispatchVoiceEvent = useCallback(
    (
      event:
        | 'VOICE_LISTEN_STARTED'
        | 'VOICE_LISTENING'
        | 'VOICE_PROCESSING'
        | 'TASK_SUGGESTION_READY'
        | 'TASK_NOTEBOOK_OPEN'
        | 'TASK_WRITING'
        | 'TASK_CREATED'
        | 'VOICE_RETRY_REQUESTED'
        | 'VOICE_CANCELLED'
        | 'VOICE_PERMISSION_DENIED',
      payload?: Record<string, unknown>
    ) => {
      setVoicePhase(VOICE_EVENT_TO_PHASE[event] ?? 'idle')
      publish(event as FoxEventName, payload as never)
    },
    [publish]
  )

  const equipCosmetic = useCallback((itemId: CosmeticItemId) => {
    const def = COSMETIC_CATALOG[itemId]
    if (!def) return
    setPreviewCosmetics((prev) => ({ ...prev, [def.slot]: itemId }))
  }, [])

  const unequipSlot = useCallback((slot: CosmeticSlot) => {
    setPreviewCosmetics((prev) => {
      const next = { ...prev }
      delete next[slot]
      return next
    })
  }, [])

  const applyOutfit = useCallback((presetId: OutfitPresetId) => {
    const preset = OUTFIT_PRESETS[presetId]
    setPreviewCosmetics({ ...(preset as EquippedCosmeticMap) })
  }, [])

  const resetCosmetics = useCallback(() => {
    setPreviewCosmetics({})
  }, [])

  const restoreEquippedOutfit = useCallback(() => {
    setPreviewCosmetics({})
  }, [])

  const setPoseMode = useCallback((mode: FoxPoseMode) => {
    for (const { c } of instancesRef.current.values()) {
      c.setPoseMode(mode)
    }
  }, [])

  const playClip = useCallback((clip: FoxOneShotClip) => {
    for (const { c } of instancesRef.current.values()) {
      c.playClip(clip)
    }
  }, [])

  const setActivityTempo = useCallback((scale: number) => {
    for (const { c } of instancesRef.current.values()) {
      c.setActivityTempo(scale)
    }
  }, [])

  const register = useCallback((controller: FoxController, meta: CompanionInstanceMeta) => {
    instancesRef.current.set(controller.id, { c: controller, meta })
    setActiveInstanceCount(instancesRef.current.size)
    return () => {
      instancesRef.current.delete(controller.id)
      setActiveInstanceCount(instancesRef.current.size)
    }
  }, [])

  // Diagnostic bridge for Playwright QA
  useEffect(() => {
    const w = window as unknown as { __lqMascot?: Record<string, unknown> }
    w.__lqMascot = {
      activeCount: () => instancesRef.current.size,
      equippedCosmetics,
      voicePhase,
      effectiveReducedMotion,
      publish
    }
  }, [equippedCosmetics, voicePhase, effectiveReducedMotion, publish])

  const value = useMemo<CompanionContextValue>(
    () => ({
      settings,
      update,
      effectiveReducedMotion,
      modelUrl: MODEL_URL,
      equippedCosmetics,
      persistedCosmetics,
      previewCosmetics,
      hasUnsavedPreview,
      equipmentPersistenceStatus,
      equipCosmetic,
      unequipSlot,
      applyOutfit,
      resetCosmetics,
      restoreEquippedOutfit,
      voicePhase,
      dispatchVoiceEvent,
      publish,
      setPoseMode,
      playClip,
      setActivityTempo,
      register,
      activeInstanceCount,
      eventLog
    }),
    [
      settings,
      update,
      effectiveReducedMotion,
      equippedCosmetics,
      persistedCosmetics,
      previewCosmetics,
      hasUnsavedPreview,
      equipmentPersistenceStatus,
      equipCosmetic,
      unequipSlot,
      applyOutfit,
      resetCosmetics,
      restoreEquippedOutfit,
      voicePhase,
      dispatchVoiceEvent,
      publish,
      setPoseMode,
      playClip,
      setActivityTempo,
      register,
      activeInstanceCount,
      eventLog
    ]
  )

  return <CompanionContext.Provider value={value}>{children}</CompanionContext.Provider>
}
