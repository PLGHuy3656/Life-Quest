import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlarmClock,
  AlignLeft,
  Bell,
  Check,
  ChevronDown,
  Clock,
  MessageCircle,
  Mic,
  MoreHorizontal,
  Send,
  Sparkles,
  Square,
  Star
} from 'lucide-react'
import { MascotSceneBackdrop } from '@/features/dashboard/MascotSceneBackdrop'
import { useOptionalCompanion } from '@/features/mascot/CompanionProvider'
import { FoxCompanionView } from '@/features/mascot/FoxCompanionView'
import { FoxSpeechBubble } from '@/features/mascot/FoxSpeechBubble'
import { evaluateQuestDeadlines } from '@/features/mascot/dialogue/deadlineMonitor'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import { FoxTouchClassifier } from '@/features/mascot/dialogue/touchClassifier'
import type { ActiveDialogueBubble, DialogueEventType } from '@/features/mascot/dialogue/types'
import { useDocumentVisible } from '@/features/mascot/environment'
import { AiNotificationCenter } from '@/features/ai/AiNotificationCenter'
import { FoxAiStudioSheet } from '@/features/ai/FoxAiStudioSheet'
import {
  getEntityTypeMeta,
  validateCreationTitle,
  WORK_ENTITY_OPTIONS
} from '@/features/work/creationContract'
import {
  useCreateQuestMutation,
  useQuestsQuery,
  useTodayQuery,
  useUserMeQuery
} from '@/hooks/useDashboardData'
import { useGoalMutations } from '@/hooks/useWorkData'
import { aiPipelineApi } from '@/services/api/aiPipelineApi'
import { aiNotificationBus } from '@/services/notifications/aiNotificationBus'
import {
  extractTimeFromText,
  maybePromptMorningWakeup
} from '@/services/notifications/morningWakeupPrompt'
import { dailyWakeupState } from '@/services/repositories/dailyWakeupState'
import { addPreviewQuickItem } from '@/services/repositories/previewWorkState'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import type { FoxSuggestedAction } from '@/types/ai'
import { addDaysLocal, getTodayLocalDate } from '@/utils/date'
import { FoxPawToggle } from './FoxPawToggle'
import styles from './FoxCompanionRail.module.css'

type QuickHorizon = 'today' | 'tomorrow' | 'week'

const QUICK_CHIPS: { id: QuickHorizon; label: string }[] = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'tomorrow', label: 'Ngày mai' },
  { id: 'week', label: 'Tuần này' }
]

const IDLE_THRESHOLD_MS = 45_000
const DEADLINE_POLL_MS = 60_000
const IDLE_CYCLE: DialogueEventType[] = ['IDLE_CHATTER', 'ENCOURAGEMENT', 'TASK_SUGGESTION']

function getVietnameseGreeting(hour: number): string {
  if (hour < 12) return 'Chào buổi sáng'
  if (hour < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable
}

export interface FoxCompanionRailProps {
  /** Omit 3D canvas on /wardrobe so the full-stage Wardrobe Fox remains the sole WebGL context */
  hideCanvas?: boolean
}

/**
 * Shared Desktop RIGHT FoxCompanionPanel promoted into AppShell (FE-03.5I + FOX-D03).
 * - Persists across all application routes without remounting Fox V2 WebGL.
 * - Integrates the FOX-D03 contextual dialogue engine (idle chatter, dashboard & social
 *   reactions, verified task creation, and timezone-safe deadline warnings).
 */
export function FoxCompanionRail({ hideCanvas = false }: FoxCompanionRailProps) {
  const queryClient = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  const documentVisible = useDocumentVisible()
  const collapsed = useUiStore((s) => s.foxRailCollapsed)
  const toggleCollapsed = useUiStore((s) => s.toggleFoxRail)
  const prompt = useUiStore((s) => s.quickCreateDraft)
  const setPrompt = useUiStore((s) => s.setQuickCreateDraft)
  const entityType = useUiStore((s) => s.quickCreateEntityType)
  const setEntityType = useUiStore((s) => s.setQuickCreateEntityType)
  const activeSheet = useUiStore((s) => s.activeSheet)
  const openSheet = useUiStore((s) => s.openSheet)

  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const companion = useOptionalCompanion()
  const userQuery = useUserMeQuery()
  const todayQuery = useTodayQuery()
  const questsQuery = useQuestsQuery()
  const createQuest = useCreateQuestMutation()
  const { createGoal } = useGoalMutations()

  const [horizon, setHorizon] = useState<QuickHorizon>('today')
  const [highPriority, setHighPriority] = useState(false)
  const [entityMenuOpen, setEntityMenuOpen] = useState(false)
  const [isListeningMic, setIsListeningMic] = useState(false)
  const [speechError, setSpeechError] = useState<string | null>(null)
  const recognitionRef = useRef<any>(null)

  const stopMicListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore
      }
      recognitionRef.current = null
    }
    setIsListeningMic(false)
  }, [])

  const startMicListening = useCallback(() => {
    setSpeechError(null)
    const SpeechRecognition =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null

    if (!SpeechRecognition) {
      setSpeechError('Trình duyệt chưa hỗ trợ Web Speech API.')
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.continuous = false
      recognition.interimResults = true
      recognition.lang = 'vi-VN'

      recognition.onresult = (event: any) => {
        let text = ''
        for (let i = 0; i < event.results.length; i++) {
          text += event.results[i][0].transcript
        }
        setPrompt(text)
      }

      recognition.onerror = (e: any) => {
        setIsListeningMic(false)
        recognitionRef.current = null
        if (e.error !== 'no-speech') {
          setSpeechError('Lỗi micro: ' + (e.error || 'không nhận diện được'))
        }
      }

      recognition.onend = () => {
        setIsListeningMic(false)
        recognitionRef.current = null
      }

      recognitionRef.current = recognition
      recognition.start()
      setIsListeningMic(true)
    } catch (err) {
      setIsListeningMic(false)
      setSpeechError('Không thể mở micro: ' + (err instanceof Error ? err.message : String(err)))
    }
  }, [setPrompt])

  const toggleMicListening = useCallback(() => {
    if (isListeningMic) {
      stopMicListening()
    } else {
      startMicListening()
    }
  }, [isListeningMic, startMicListening, stopMicListening])

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // ignore
        }
      }
    }
  }, [])
  const [aiStudioOpen, setAiStudioOpen] = useState(false)
  const [notifCenterOpen, setNotifCenterOpen] = useState(false)
  const [unreadNotifs, setUnreadNotifs] = useState(() => aiNotificationBus.getUnreadCount())
  const [dailyWakeupDone, setDailyWakeupDone] = useState(() => dailyWakeupState.isCompleted())
  const [interactionMode, setInteractionMode] = useState<'chat' | 'task'>('chat')
  const [chatPending, setChatPending] = useState(false)
  const [chatLog, setChatLog] = useState<
    Array<{
      id: string
      role: 'user' | 'assistant'
      content: string
      scope?: 'IN_DOMAIN' | 'OUT_OF_DOMAIN'
      actions?: FoxSuggestedAction[]
    }>
  >([
    {
      id: 'welcome-fox',
      role: 'assistant',
      content:
        'Chào bạn! Mình là Fox của LifeQuest — hỏi mình về tiến độ 50%, lộ trình AI, báo thức 07:00, gửi ảnh xác thực nhiệm vụ hay trò chuyện thư giãn nhé!',
      scope: 'IN_DOMAIN'
    }
  ])
  const entityMenuRef = useRef<HTMLDivElement>(null)
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(
    null
  )
  const [activeDialogue, setActiveDialogue] = useState<ActiveDialogueBubble | null>(() =>
    foxDialogueBus.getActive()
  )

  useEffect(() => {
    const unsubNotif = aiNotificationBus.subscribe(() => {
      setUnreadNotifs(aiNotificationBus.getUnreadCount())
    })
    const unsubAlarm = dailyWakeupState.subscribe(setDailyWakeupDone)
    return () => {
      unsubNotif()
      unsubAlarm()
    }
  }, [])

  // Show sleepy ".zzzz" bubble when daily wake-up mission hasn't been completed yet
  useEffect(() => {
    if (!dailyWakeupDone) {
      if (aiStudioOpen) setAiStudioOpen(false)
      if (!activeDialogue) {
        foxDialogueBus.emitCustomBubble({
          text: '.zzzz 💤 (Chạm "Đánh thức cáo" để gọi Fox dậy nhé!)',
          emotion: 'calm'
        })
      }
    }
  }, [dailyWakeupDone, activeDialogue, aiStudioOpen])

  const notifyFoxSleeping = useCallback(() => {
    const msg = '🦊 Cáo đang ngủ .zzz — Hãy đánh thức Cáo (từ 07:00) để sử dụng Fox Support nhé!'
    foxDialogueBus.emitCustomBubble({ text: msg, emotion: 'calm' })
    setFeedback({ kind: 'info', text: msg })
  }, [])

  const lastHandledEventIdRef = useRef<number>(0)
  const lastEmptyShownRef = useRef<boolean>(false)
  const lastErrorShownRef = useRef<string | null>(null)
  const lastRouteRef = useRef<string>(location.pathname)
  const lastSheetRef = useRef<typeof activeSheet>(activeSheet)
  const idleIdxRef = useRef<number>(0)
  const lastForwardedGateIIdRef = useRef<string | null>(null)
  const touchClassifierRef = useRef<FoxTouchClassifier>(new FoxTouchClassifier())
  const hoverTimerRef = useRef<number | null>(null)

  const cancelSceneHover = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }, [])

  const scheduleSceneHover = useCallback(
    (
      event:
        | 'HOVER_BACKGROUND'
        | 'HOVER_COFFEE'
        | 'HOVER_BOOKS'
        | 'HOVER_WINDOW'
        | 'HOVER_CHAIR'
        | 'HOVER_PINBOARD'
    ) => {
      if (collapsed) return
      cancelSceneHover()
      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null
        foxDialogueBus.emit({ event })
      }, 180)
    },
    [collapsed, cancelSceneHover]
  )

  useEffect(() => cancelSceneHover, [cancelSceneHover])

  // Subscribe to centralized dialogue bus
  useEffect(() => {
    return foxDialogueBus.subscribe((bubble) => {
      setActiveDialogue(bubble)
      const voiceBusy = companion && companion.voicePhase !== 'idle'
      if (
        bubble?.gateIEvent &&
        bubble.instanceId !== lastForwardedGateIIdRef.current &&
        bubble.event !== 'APP_GREETING' &&
        bubble.event !== 'TASK_CREATED' &&
        !voiceBusy
      ) {
        lastForwardedGateIIdRef.current = bubble.instanceId
        companion?.publish(bubble.gateIEvent as never)
      }
    })
  }, [companion])

  // Keep engine pause flags synchronized with UI state
  useEffect(() => {
    foxDialogueBus.setPauseReason({
      foxCollapsed: collapsed,
      modalOpen: activeSheet !== null || aiStudioOpen,
      pageHidden: !documentVisible
    })
  }, [collapsed, activeSheet, aiStudioOpen, documentVisible])

  // Track user typing focus cleanly without leaking listeners
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      if (isEditableElement(e.target)) {
        foxDialogueBus.setPauseReason({ typing: true })
      }
    }
    const onFocusOut = () => {
      const stillTyping = isEditableElement(document.activeElement)
      foxDialogueBus.setPauseReason({ typing: stillTyping })
    }
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      foxDialogueBus.setPauseReason({ typing: false })
    }
  }, [])

  // Idle chatter timer (only fires after meaningful inactivity; auto-cleaned on unmount)
  useEffect(() => {
    let timer: number | null = null
    const scheduleIdle = () => {
      if (timer !== null) window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (!foxDialogueBus.isIdlePaused()) {
          const nextEvt = IDLE_CYCLE[idleIdxRef.current % IDLE_CYCLE.length]
          idleIdxRef.current += 1
          foxDialogueBus.emit({ event: nextEvt })
        }
        scheduleIdle()
      }, IDLE_THRESHOLD_MS)
    }

    const onActivity = () => scheduleIdle()
    scheduleIdle()
    window.addEventListener('pointerdown', onActivity, { passive: true })
    window.addEventListener('keydown', onActivity, { passive: true })

    return () => {
      if (timer !== null) window.clearTimeout(timer)
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
    }
  }, [])

  // React to verified CompanionProvider events (APP_GREETING, TASK_CREATED, TASK_COMPLETED)
  const latestEvent = companion?.eventLog[0]
  useEffect(() => {
    if (!latestEvent || latestEvent.id <= lastHandledEventIdRef.current) return
    lastHandledEventIdRef.current = latestEvent.id

    if (latestEvent.name === 'APP_GREETING') {
      foxDialogueBus.emit({ event: 'APP_GREETING', dedupeKey: `greeting-${latestEvent.id}` })
    } else if (latestEvent.name === 'TASK_CREATED') {
      foxDialogueBus.emit({ event: 'TASK_CREATED', dedupeKey: `task-created-${latestEvent.id}` })
    } else if (latestEvent.name === 'TASK_COMPLETED') {
      foxDialogueBus.emit({
        event: 'TASK_COMPLETED',
        dedupeKey: `task-completed-${latestEvent.id}`
      })
    }
  }, [latestEvent])

  // Meaningful route transition reaction (not on initial mount)
  useEffect(() => {
    if (location.pathname !== lastRouteRef.current) {
      lastRouteRef.current = location.pathname
      foxDialogueBus.emit({ event: 'ROUTE_SWITCHED' })
    }
  }, [location.pathname])

  // Meaningful Dashboard sheet open reaction
  useEffect(() => {
    if (activeSheet && activeSheet !== lastSheetRef.current) {
      if (activeSheet === 'manage-pins' || activeSheet === 'quick-create') {
        foxDialogueBus.emit({ event: 'DASHBOARD_ACTION' })
      }
    }
    lastSheetRef.current = activeSheet
  }, [activeSheet])

  // Verified empty task list state
  const isEmptyQuests = questsQuery.isSuccess && questsQuery.data.data.length === 0
  useEffect(() => {
    if (isEmptyQuests && !lastEmptyShownRef.current) {
      lastEmptyShownRef.current = true
      foxDialogueBus.emit({ event: 'EMPTY_TASKS', dedupeKey: 'empty-tasks-initial' })
    } else if (!isEmptyQuests) {
      lastEmptyShownRef.current = false
    }
  }, [isEmptyQuests])

  // Verified Backend error state
  const backendErrorKey = questsQuery.error
    ? questsQuery.error instanceof Error
      ? questsQuery.error.message
      : 'backend-error'
    : null
  useEffect(() => {
    if (backendErrorKey && lastErrorShownRef.current !== backendErrorKey) {
      lastErrorShownRef.current = backendErrorKey
      foxDialogueBus.emit({ event: 'BACKEND_ERROR', dedupeKey: `err:${backendErrorKey}` })
    } else if (!backendErrorKey) {
      lastErrorShownRef.current = null
    }
  }, [backendErrorKey])

  // Timezone-safe deadline monitor (60m / 15m / overdue) for verified active quests
  const questsList = questsQuery.data?.data
  const questsSource = questsQuery.data?.source
  useEffect(() => {
    if (!questsList || questsList.length === 0 || questsSource !== 'LIVE') return

    const checkDeadlines = () => {
      const candidates = evaluateQuestDeadlines(questsList, Date.now())
      for (const candidate of candidates) {
        foxDialogueBus.emit({
          event: candidate.event,
          dedupeKey: candidate.dedupeKey,
          taskTitle: candidate.questTitle,
          actionRoute: '/work',
          actionLabel: 'Mở nhiệm vụ'
        })
      }
    }

    checkDeadlines()
    const intervalId = window.setInterval(checkDeadlines, DEADLINE_POLL_MS)
    return () => window.clearInterval(intervalId)
  }, [questsList, questsSource])

  const dismissDialogue = useCallback(() => {
    foxDialogueBus.dismiss()
  }, [])

  const handleFoxTouch = useCallback(() => {
    if (collapsed) return
    const isSleeping =
      companion?.settings.activity === 'resting' || companion?.settings.mood === 'sleepy'
    const touchEvent = touchClassifierRef.current.classify({ isSleeping })
    if (!touchEvent) return
    foxDialogueBus.emit({ event: touchEvent })
  }, [collapsed, companion?.settings.activity, companion?.settings.mood])

  const selectedEntity = getEntityTypeMeta(entityType)
  useEffect(() => {
    if (!entityMenuOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (entityMenuRef.current && !entityMenuRef.current.contains(e.target as Node)) {
        setEntityMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEntityMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [entityMenuOpen])

  const selectEntityType = (nextType: typeof entityType) => {
    setEntityType(nextType)
    setEntityMenuOpen(false)
    setFeedback(null)
  }
  const hasDraft = prompt.trim().length > 0
  const user = userQuery.data?.data
  const today = todayQuery.data?.data
  const displayName = user?.profile?.displayName?.trim() || user?.username?.trim() || 'Bạn'
  const greetingPrefix = getVietnameseGreeting(new Date().getHours())

  const isSubmitting = createQuest.isPending || createGoal.isPending

  const executeFoxAction = (action: FoxSuggestedAction) => {
    if (action.actionType === 'LAUNCH_ALARM_MINIGAME') {
      aiNotificationBus.openAlarmModal()
      return
    }
    if (action.actionType === 'OPEN_NOTIFICATION_CENTER') {
      setNotifCenterOpen(true)
      return
    }
    if (action.actionType === 'OPEN_WORK_HUB') {
      navigate('/work/tasks')
      return
    }
    if (!dailyWakeupDone) {
      notifyFoxSleeping()
      return
    }
    setAiStudioOpen(true)
  }

  const sendFoxChatMessage = async (rawMessage: string) => {
    const clean = rawMessage.trim()
    if (!clean || chatPending) return
    if (!dailyWakeupDone) {
      notifyFoxSleeping()
      return
    }
    setChatPending(true)
    setFeedback(null)
    const userTurn = { id: `u-${Date.now()}`, role: 'user' as const, content: clean }
    const historyPayload = chatLog.slice(-10).map((m) => ({ role: m.role, content: m.content }))
    setChatLog((prev) => [...prev.slice(-48), userTurn])
    setPrompt('')
    try {
      const res = await aiPipelineApi.chatWithFoxAssistant({
        message: clean,
        history: historyPayload,
        userContext: {
          userName: displayName,
          completedToday: today?.summary.completedTasks ?? 2,
          totalToday: today?.summary.totalTasks ?? 4,
          coinBalance: 340,
          currentStreak: 12
        }
      })
      foxDialogueBus.emitCustomBubble({ text: res.reply, emotion: res.emotion })
      setChatLog((prev) => [
        ...prev.slice(-48),
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          scope: res.scope,
          actions: res.suggestedActions
        }
      ])
    } catch {
      const fallbackText = `Chào ${displayName}! Mở AI Studio hoặc Báo thức 07:00 ngay bên trên để trải nghiệm nhé!`
      foxDialogueBus.emitCustomBubble({ text: fallbackText, emotion: 'happy' })
      setChatLog((prev) => [
        ...prev.slice(-48),
        { id: `a-${Date.now()}`, role: 'assistant', content: fallbackText, scope: 'IN_DOMAIN' }
      ])
    } finally {
      setChatPending(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting || chatPending) return
    setFeedback(null)

    const title = prompt.trim()
    if (!title) {
      setFeedback({ kind: 'info', text: 'Hãy nhắn gì đó cho Fox AI hoặc nhập việc cần làm nhé!' })
      return
    }

    if (interactionMode === 'chat') {
      await sendFoxChatMessage(title)
      return
    }

    // Even in Quick Task mode, short greetings route gently to Fox AI instead of erroring
    const isShortGreeting =
      /^(hi|hello|hey|yo|alo|ok|chào|chao|fox ơi|fox oi)/i.test(title) || title.length < 3
    if (isShortGreeting) {
      setInteractionMode('chat')
      await sendFoxChatMessage(title)
      return
    }

    const validationErr = validateCreationTitle(title)
    if (validationErr) {
      setFeedback({ kind: 'err', text: validationErr })
      return
    }

    if (entityType === 'HABIT') {
      setFeedback({
        kind: 'info',
        text: 'Tạo Thói quen (Habit) đang chờ Backend Habit API (PENDING) — chưa lưu lên máy chủ.'
      })
      return
    }

    const baseDate = getTodayLocalDate()
    const targetDate =
      horizon === 'today'
        ? baseDate
        : horizon === 'tomorrow'
          ? addDaysLocal(baseDate, 1)
          : addDaysLocal(baseDate, 7)

    if (!isAuthenticated) {
      addPreviewQuickItem({
        title,
        entityType: entityType === 'QUEST' ? 'QUEST' : 'TASK',
        priority: highPriority ? 1 : 2,
        dueDateIso: `${targetDate}T23:59:00.000Z`
      })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['work'] })
      foxDialogueBus.emitCustomBubble({
        text: `Fox đã thêm "${title}" vào danh sách Mock Preview cho bạn rồi nè!`,
        emotion: 'happy'
      })
      setPrompt('')
      setFeedback({
        kind: 'ok',
        text: `[Mock Preview] Đã thêm "${title}" vào mục Công việc của bạn!`
      })
      return
    }

    try {
      if (entityType === 'QUEST') {
        await createGoal.mutateAsync({
          title,
          description: '',
          startDate: `${baseDate}T00:00:00.000Z`,
          dueDate: `${addDaysLocal(baseDate, 30)}T23:59:59.000Z`
        })
        setPrompt('')
        setFeedback({ kind: 'ok', text: `Đã tạo hành trình "${title}"!` })
        return
      }

      const createdQuest = await createQuest.mutateAsync({
        title,
        type: 'SIMPLE',
        priority: highPriority ? 1 : 2,
        dueAt: `${targetDate}T23:59:00.000Z`
      })
      maybePromptMorningWakeup({
        taskTitle: title,
        time: extractTimeFromText(title),
        questId: (createdQuest as { id?: string } | undefined)?.id
      })
      setPrompt('')
      setFeedback({ kind: 'ok', text: `Đã thêm "${title}" vào danh sách của bạn!` })
    } catch (err) {
      foxDialogueBus.emit({ event: 'BACKEND_ERROR' })
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu lúc này.'
      })
    }
  }

  return (
    <div
      className={collapsed ? styles.railCollapsedWrap : styles.railExpandedWrap}
      role="region"
      data-testid="shared-fox-rail"
      data-state={collapsed ? 'collapsed' : 'expanded'}
      aria-label="Bạn đồng hành Fox V2"
    >
      {collapsed && (
        <div className={styles.collapsedStrip}>
          <FoxPawToggle
            direction="right"
            collapsed
            label="Mở rộng Fox Companion"
            onClick={toggleCollapsed}
          />

          <button
            type="button"
            className={styles.foxMiniBadge}
            onClick={toggleCollapsed}
            aria-label="Mở góc đồng hành Fox V2"
            title={hasDraft ? 'Mở lại Fox (đang có bản nháp chưa gửi)' : 'Mở lại Fox Companion'}
          >
            <Sparkles size={16} aria-hidden="true" />
            {hasDraft && <span className={styles.draftDot} aria-label="Có bản nháp chưa gửi" />}
          </button>

          <button
            type="button"
            className={styles.miniMicBtn}
            onClick={() => {
              if (collapsed) toggleCollapsed()
              toggleMicListening()
            }}
            aria-label={isListeningMic ? 'Dừng lắng nghe' : 'Nói cùng Fox'}
            title={isListeningMic ? 'Đang nghe... bấm để dừng' : 'Nói cùng Fox'}
            style={isListeningMic ? { background: '#ef4444', color: '#fff' } : undefined}
          >
            {isListeningMic ? (
              <Square size={13} fill="currentColor" aria-hidden="true" />
            ) : (
              <Mic size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      {/* Kept mounted & visually hidden when collapsed to preserve Quick Create draft & WebGL context */}
      <div className={collapsed ? styles.hiddenPreserve : styles.panel}>
        <div className={styles.topBar}>
          <span className={styles.companionPill}>
            <Sparkles size={11} aria-hidden="true" />
            <span>Fox đồng hành</span>
          </span>
          <div className={styles.topBarActions}>
            <FoxPawToggle
              direction="right"
              collapsed={false}
              label="Thu gọn Fox Companion"
              onClick={toggleCollapsed}
            />
          </div>
        </div>

        <div className={styles.greetingBlock} data-testid="mascot-greeting-block">
          <h2 className={styles.greetingTitle}>
            {greetingPrefix}, {displayName}!
          </h2>
        </div>

        {!hideCanvas ? (
          <div
            className={styles.stageWrap}
            data-testid="mascot-decorated-stage"
            onMouseEnter={() => scheduleSceneHover('HOVER_BACKGROUND')}
            onMouseLeave={cancelSceneHover}
          >
            <MascotSceneBackdrop />
            {/* Interactive cozy room prop hover zones (strictly below Fox touch target & SpeechBubble) */}
            <div
              className={`${styles.sceneHotspot} ${styles.hotspotPinboard}`}
              data-testid="scene-hover-pinboard"
              aria-hidden="true"
              onMouseEnter={(e) => {
                e.stopPropagation()
                scheduleSceneHover('HOVER_PINBOARD')
              }}
              onMouseLeave={cancelSceneHover}
            />
            <div
              className={`${styles.sceneHotspot} ${styles.hotspotWindow}`}
              data-testid="scene-hover-window"
              aria-hidden="true"
              onMouseEnter={(e) => {
                e.stopPropagation()
                scheduleSceneHover('HOVER_WINDOW')
              }}
              onMouseLeave={cancelSceneHover}
            />
            <div
              className={`${styles.sceneHotspot} ${styles.hotspotChair}`}
              data-testid="scene-hover-chair"
              aria-hidden="true"
              onMouseEnter={(e) => {
                e.stopPropagation()
                scheduleSceneHover('HOVER_CHAIR')
              }}
              onMouseLeave={cancelSceneHover}
            />
            <div
              className={`${styles.sceneHotspot} ${styles.hotspotBooks}`}
              data-testid="scene-hover-books"
              aria-hidden="true"
              onMouseEnter={(e) => {
                e.stopPropagation()
                scheduleSceneHover('HOVER_BOOKS')
              }}
              onMouseLeave={cancelSceneHover}
            />
            <div
              className={`${styles.sceneHotspot} ${styles.hotspotCoffee}`}
              data-testid="scene-hover-coffee"
              aria-hidden="true"
              onMouseEnter={(e) => {
                e.stopPropagation()
                scheduleSceneHover('HOVER_COFFEE')
              }}
              onMouseLeave={cancelSceneHover}
            />
            <FoxSpeechBubble
              dialogue={activeDialogue}
              visible={!collapsed}
              onDismiss={dismissDialogue}
            />
            <button
              type="button"
              className={styles.foxTouchTarget}
              onClick={handleFoxTouch}
              onMouseEnter={cancelSceneHover}
              aria-label="Chạm vào Fox"
              title="Chạm vào Fox"
              data-testid="fox-touch-target"
            />
            <div className={styles.canvasLayer}>
              <FoxCompanionView
                presentation="widget"
                label="Bạn đồng hành Cáo V2"
                suspended={collapsed}
                className={styles.canvasTransparent}
              />
              {!dailyWakeupDone && (
                <div
                  data-testid="fox-sleeping-zzz-badge"
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 12,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: 'rgba(24, 38, 64, 0.78)',
                    color: '#fde68a',
                    fontSize: 11.5,
                    fontWeight: 800,
                    letterSpacing: '0.04em',
                    pointerEvents: 'none'
                  }}
                >
                  .zzz 💤
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className={styles.wardrobeNotice}>
            Fox V2 đang hiển thị ở sân khấu chính của Tủ đồ để giữ đúng 1 ngữ cảnh WebGL.
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 8,
            marginBottom: 10
          }}
        >
          <button
            type="button"
            onClick={() => {
              if (!dailyWakeupDone) {
                notifyFoxSleeping()
                return
              }
              setAiStudioOpen(true)
            }}
            data-testid="fox-quick-ai-studio-btn"
            title={dailyWakeupDone ? 'Fox Support' : 'Fox Support (Đánh thức Cáo để mở)'}
            aria-label={dailyWakeupDone ? 'Fox Support' : 'Fox Support (Đánh thức Cáo để mở)'}
            style={{
              height: 40,
              borderRadius: 12,
              border: dailyWakeupDone ? '1.5px solid rgba(242,103,51,0.35)' : '1.5px solid #cbd5e1',
              background: dailyWakeupDone ? '#fff3ea' : '#f1f5f9',
              color: dailyWakeupDone ? '#c2410c' : '#94a3b8',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Sparkles size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => aiNotificationBus.openAlarmModal()}
            data-testid="fox-quick-alarm-game-btn"
            title={dailyWakeupDone ? 'Cáo sẵn sàng' : 'Đánh thức Cáo'}
            aria-label={dailyWakeupDone ? 'Cáo sẵn sàng' : 'Đánh thức Cáo'}
            style={{
              height: 40,
              borderRadius: 12,
              border: dailyWakeupDone ? '1.5px solid #34d399' : '1.5px solid #f87171',
              background: dailyWakeupDone ? '#ecfdf5' : '#fef2f2',
              color: dailyWakeupDone ? '#065f46' : '#b91c1c',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <AlarmClock size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setNotifCenterOpen(true)}
            data-testid="fox-quick-notif-btn"
            title="Thông báo của Cáo"
            aria-label="Thông báo của Cáo"
            style={{
              height: 40,
              borderRadius: 12,
              border: '1.5px solid rgba(79,70,229,0.3)',
              background: '#eef2ff',
              color: '#3730a3',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative'
            }}
          >
            <Bell size={18} aria-hidden="true" />
            {unreadNotifs > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -3,
                  right: -3,
                  background: '#ef4444',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 800,
                  borderRadius: 999,
                  minWidth: 16,
                  height: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 4px',
                  border: '2px solid #fff'
                }}
              >
                {unreadNotifs}
              </span>
            )}
          </button>
        </div>

        <div className={styles.promptBox} data-testid="mascot-prompt-box">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
            <h3 className={styles.promptTitle} style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#182640', whiteSpace: 'nowrap' }}>
              Hôm nay bạn muốn làm gì?
            </h3>
            <div style={{ display: 'inline-flex', background: '#f5ece2', borderRadius: 10, padding: 2, flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setInteractionMode('chat')}
                style={{
                  border: 'none',
                  borderRadius: 8,
                  padding: '3px 7px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: interactionMode === 'chat' ? '#fff' : 'transparent',
                  color: interactionMode === 'chat' ? '#f26733' : '#64748b',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  whiteSpace: 'nowrap'
                }}
              >
                <MessageCircle size={11} /> Fox AI
              </button>
              <button
                type="button"
                onClick={() => setInteractionMode('task')}
                style={{
                  border: 'none',
                  borderRadius: 8,
                  padding: '3px 7px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: interactionMode === 'task' ? '#fff' : 'transparent',
                  color: interactionMode === 'task' ? '#182640' : '#64748b',
                  whiteSpace: 'nowrap'
                }}
              >
                + Task
              </button>
            </div>
          </div>

          {interactionMode === 'chat' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'flex-start', margin: '4px 0 8px 0' }}>
                <button
                  type="button"
                  disabled={chatPending}
                  onClick={async () => {
                    setChatPending(true)
                    try {
                      const recap = await aiPipelineApi.requestDailyReflection({
                        userName: displayName,
                        completedCount: today?.summary.completedTasks ?? 2,
                        totalCount: today?.summary.totalTasks ?? 4,
                        verifiedProofCount: today?.summary.completedTasks ?? 0,
                        currentStreak: 12
                      })
                      const text = `${recap.headline}: ${recap.summary} Điểm sáng: ${recap.highlightOfDay} Gợi ý mai: ${recap.tomorrowTip}`
                      foxDialogueBus.emitCustomBubble({ text: recap.foxSignOff, emotion: 'happy' })
                      setChatLog((prev) => [
                        ...prev.slice(-48),
                        { id: `recap-${Date.now()}`, role: 'assistant', content: text, scope: 'IN_DOMAIN' }
                      ])
                    } finally {
                      setChatPending(false)
                    }
                  }}
                  style={{
                    padding: '3px 9px',
                    borderRadius: 999,
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    color: '#64748b',
                    fontSize: 10.5,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  ✨ Tổng kết ngày
                </button>
              </div>
              <div
                data-testid="fox-ai-chat-history"
                style={{
                  maxHeight: 210,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  marginBottom: 8,
                  padding: '6px 4px'
                }}
              >
                {chatLog.map((msg) => (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '92%',
                      background:
                        msg.role === 'user'
                          ? '#f26733'
                          : msg.scope === 'OUT_OF_DOMAIN'
                            ? '#fff7ed'
                            : '#f8f4ee',
                      color: msg.role === 'user' ? '#fff' : '#182640',
                      border:
                        msg.scope === 'OUT_OF_DOMAIN'
                          ? '1px dashed #f59e0b'
                          : msg.role === 'assistant'
                            ? '1px solid #eadfd2'
                            : 'none',
                      borderRadius: 12,
                      padding: '7px 10px',
                      fontSize: 12,
                      lineHeight: 1.42
                    }}
                  >
                    <div>
                      <span>{msg.content}</span>
                    </div>
                    {msg.actions && msg.actions.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                        {msg.actions.map((act) => (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => executeFoxAction(act)}
                            style={{
                              padding: '4px 8px',
                              borderRadius: 8,
                              border: '1px solid rgba(242,103,51,0.4)',
                              background: '#fff',
                              color: '#c2410c',
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            {act.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          <form className={styles.promptForm} onSubmit={handleSubmit}>
            <div className={styles.pillBar}>
              {interactionMode === 'task' && (
                <div className={styles.typeMenuWrap} ref={entityMenuRef}>
                  <button
                    type="button"
                    className={styles.typePill}
                    style={{ background: selectedEntity.bg, color: selectedEntity.color }}
                    onClick={() => setEntityMenuOpen((o) => !o)}
                    data-testid="fox-entity-type-pill"
                    aria-haspopup="listbox"
                    aria-expanded={entityMenuOpen}
                    aria-label={`Loại mục: ${selectedEntity.label} (${selectedEntity.viLabel}) — nhấn để mở danh sách`}
                    title="Chọn loại mục: Task / Habit / Quest"
                  >
                    <span
                      className={styles.typeDot}
                      style={{ background: selectedEntity.dotColor }}
                      aria-hidden="true"
                    />
                    <span>{selectedEntity.label}</span>
                    <ChevronDown size={11} aria-hidden="true" />
                  </button>

                  {entityMenuOpen && (
                    <div
                      className={styles.entityDropdown}
                      role="listbox"
                      aria-label="Chọn loại mục muốn tạo"
                      data-testid="fox-entity-type-menu"
                    >
                      {WORK_ENTITY_OPTIONS.map((opt) => {
                        const active = opt.type === entityType
                        return (
                          <button
                            key={opt.type}
                            type="button"
                            role="option"
                            aria-selected={active}
                            className={`${styles.entityOption} ${
                              active ? styles.entityOptionActive : ''
                            }`.trim()}
                            onClick={() => selectEntityType(opt.type)}
                          >
                            <span
                              className={styles.entityOptionDot}
                              style={{ background: opt.dotColor }}
                              aria-hidden="true"
                            />
                            <span className={styles.entityOptionBody}>
                              <span className={styles.entityOptionTitle}>{opt.label}</span>
                              <span className={styles.entityOptionSub}>{opt.subtitle}</span>
                            </span>
                            {active && (
                              <Check
                                size={15}
                                className={styles.entityOptionCheck}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              <label htmlFor="mascot-quick-prompt" className="sr-only">
                Hôm nay bạn muốn làm gì?
              </label>
              <input
                id="mascot-quick-prompt"
                className={styles.promptInput}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  interactionMode === 'chat' ? 'Nhắn với Fox...' : 'Thêm việc mới...'
                }
                maxLength={200}
              />

              <div className={styles.inlineTools}>
                <button
                  type="button"
                  className={interactionMode === 'task' ? styles.iconToolBtn : 'sr-only'}
                  onClick={() => openSheet('quick-create')}
                  aria-label="Mở chi tiết tạo nhiệm vụ"
                  title="Thêm mô tả & chi tiết"
                >
                  <AlignLeft size={14} aria-hidden="true" />
                </button>
                {interactionMode === 'task' && (
                  <button
                    type="button"
                    className={`${styles.iconToolBtn} ${highPriority ? styles.starred : ''}`.trim()}
                    onClick={() => setHighPriority((v) => !v)}
                    aria-pressed={highPriority}
                    aria-label="Đánh dấu ưu tiên cao"
                  >
                    <Star size={14} fill={highPriority ? '#F6C85F' : 'none'} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  className={styles.micToolBtn}
                  onClick={toggleMicListening}
                  aria-label={isListeningMic ? 'Dừng lắng nghe' : 'Ghi âm tạo nhiệm vụ bằng giọng nói'}
                  title={isListeningMic ? 'Đang nghe... bấm để dừng' : 'Ghi âm nói tiếng Việt'}
                  data-testid="mascot-prompt-mic-btn"
                  style={isListeningMic ? { background: '#ef4444', color: '#fff' } : undefined}
                >
                  {isListeningMic ? (
                    <Square size={13} fill="currentColor" aria-hidden="true" />
                  ) : (
                    <Mic size={14} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className={styles.sendCircleBtn}
              disabled={isSubmitting || chatPending}
              aria-label={interactionMode === 'chat' ? 'Gửi tin nhắn cho Fox AI' : 'Gửi mục mới'}
            >
              <Send size={15} aria-hidden="true" />
            </button>
          </form>

          {speechError && (
            <div style={{ fontSize: 11.5, color: '#ef4444', marginTop: 4, padding: '2px 4px' }}>
              ⚠️ {speechError}
            </div>
          )}

          {interactionMode === 'task' && (
            <div className={styles.chipsRow} role="group" aria-label="Chọn mốc thời gian nhanh">
              {QUICK_CHIPS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  className={`${styles.quickChip} ${horizon === id ? styles.quickChipActive : ''}`.trim()}
                  aria-pressed={horizon === id}
                  onClick={() => setHorizon(id)}
                >
                  <Clock size={11} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
              <button
                type="button"
                className={styles.moreChipBtn}
                onClick={() => openSheet('quick-create')}
                aria-label="Tùy chọn lịch khác"
              >
                <MoreHorizontal size={13} aria-hidden="true" />
              </button>
            </div>
          )}

          {feedback && (
            <div
              className={`${styles.notice} ${
                feedback.kind === 'err'
                  ? styles.noticeErr
                  : feedback.kind === 'ok'
                    ? styles.noticeOk
                    : ''
              }`.trim()}
              role={feedback.kind === 'err' ? 'alert' : 'status'}
              style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
            >
              <span>{feedback.text}</span>
              {!dailyWakeupDone && (
                <button
                  type="button"
                  onClick={() => aiNotificationBus.openAlarmModal()}
                  style={{
                    alignSelf: 'flex-start',
                    padding: '4px 10px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#f26733',
                    color: '#fff',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  ⏰ Đánh thức Cáo
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {aiStudioOpen && <FoxAiStudioSheet open={aiStudioOpen} onClose={() => setAiStudioOpen(false)} />}
      <AiNotificationCenter open={notifCenterOpen} onClose={() => setNotifCenterOpen(false)} />
    </div>
  )
}
