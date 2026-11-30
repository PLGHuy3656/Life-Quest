import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Pause, Play, RotateCcw, Square } from 'lucide-react'
import { useCompanion } from '@/features/mascot/CompanionProvider'
import { FoxCompanionView } from '@/features/mascot/FoxCompanionView'
import { foxDialogueBus } from '@/features/mascot/dialogue/dialogueBus'
import {
  useExecutionMutations,
  useExecutionFocusSessionsQuery,
  useExecutionsQuery,
  useFocusSessionMutations,
  useWorkQuestByIdQuery
} from '@/hooks/useWorkData'
import { useAuthStore } from '@/stores/authStore'
import type { FocusSessionSummary } from '@/services/api/focusApi'
import { ApiClientError } from '@/types/api'
import {
  computeRemainingMs,
  FOCUS_PRESETS,
  formatTimerMMSS,
  useFocusSessionStore,
  type FocusPresetMinutes
} from '@/stores/focusSessionStore'
import styles from './FocusModePage.module.css'

function getRestoredFocusSession(session: FocusSessionSummary, fallbackMinutes: FocusPresetMinutes) {
  const targetSeconds = session.targetDurationSeconds ?? fallbackMinutes * 60
  const requestedMinutes = Math.round(targetSeconds / 60)
  const minutes = FOCUS_PRESETS.includes(requestedMinutes as FocusPresetMinutes)
    ? (requestedMinutes as FocusPresetMinutes)
    : fallbackMinutes
  const activeElapsedSeconds =
    session.status === 'ACTIVE'
      ? Math.max(0, Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000))
      : 0

  return {
    minutes,
    remainingMs: Math.max(0, targetSeconds - session.durationSeconds - activeElapsedSeconds) * 1000,
    status: session.status === 'ACTIVE' ? ('running' as const) : ('paused' as const)
  }
}

function getFocusSessionErrorMessage(error: unknown) {
  if (error instanceof ApiClientError && error.code === 'ACTIVE_FOCUS_SESSION_EXISTS') {
    return 'Bạn đã có một phiên tập trung đang hoạt động. Hãy tiếp tục phiên đó trước khi tạo phiên mới.'
  }
  return error instanceof Error ? error.message : 'Không thể tạo phiên tập trung.'
}

/**
 * Full-screen Immersive Dark Focus Mode (/work/tasks/:taskId/focus).
 * - Mounted OUTSIDE AppShell so the entire viewport dims into a distraction-free
 *   dark focus room showing ONLY the countdown timer and Fox V2 study animation
 *   (strictly preserving the single-WebGL-canvas invariant).
 * - Backed by the shared timestamp-anchored Zustand useFocusSessionStore.
 * - Countdown stays local; authenticated starts are recorded as backend FocusSessions.
 * - Does not fabricate XP, coins, or task completion.
 */
export function FocusModePage() {
  const { taskId = '' } = useParams<{ taskId: string }>()
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const questQuery = useWorkQuestByIdQuery(taskId)
  const executionsQuery = useExecutionsQuery({ questId: taskId }, Boolean(taskId))
  const focusExecution =
    executionsQuery.data?.find((execution) => execution.status === 'IN_PROGRESS') ??
    executionsQuery.data?.find((execution) => execution.status === 'PLANNED')
  const focusSessionsQuery = useExecutionFocusSessionsQuery(focusExecution?.id ?? null)
  const executionMut = useExecutionMutations()
  const focusSessionMut = useFocusSessionMutations()
  const taskTitle = questQuery.data?.title ?? 'Phiên tập trung'
  const { publish } = useCompanion()

  const activeTaskId = useFocusSessionStore((s) => s.taskId)
  const activeTaskTitle = useFocusSessionStore((s) => s.taskTitle)
  const focusSessionId = useFocusSessionStore((s) => s.focusSessionId)
  const currentServerFocusSessionId =
    focusSessionId ??
    focusSessionsQuery.data?.find(
      (session) => session.status === 'ACTIVE' || session.status === 'PAUSED'
    )?.id ??
    null
  const status = useFocusSessionStore((s) => s.status)
  const presetMinutes = useFocusSessionStore((s) => s.presetMinutes)
  const totalMs = useFocusSessionStore((s) => s.totalMs)
  const remainingAtAnchorMs = useFocusSessionStore((s) => s.remainingAtAnchorMs)
  const startedAtMs = useFocusSessionStore((s) => s.startedAtMs)
  const restoreFocusSession = useFocusSessionStore((s) => s.restore)
  const setFocusSessionId = useFocusSessionStore((s) => s.setFocusSessionId)
  const start = useFocusSessionStore((s) => s.start)
  const pause = useFocusSessionStore((s) => s.pause)
  const resume = useFocusSessionStore((s) => s.resume)
  const reset = useFocusSessionStore((s) => s.reset)
  const end = useFocusSessionStore((s) => s.end)
  const setPreset = useFocusSessionStore((s) => s.setPreset)
  const syncTick = useFocusSessionStore((s) => s.syncTick)

  const [nowMs, setNowMs] = useState(() => Date.now())
  const [pendingAction, setPendingAction] = useState<'reset' | 'end' | 'switch' | null>(null)
  const [startingFocusSession, setStartingFocusSession] = useState(false)
  const [focusActionPending, setFocusActionPending] = useState(false)
  const [focusSessionError, setFocusSessionError] = useState<string | null>(null)
  const completedFocusSessionRef = useRef<string | null>(null)

  const isThisTask = activeTaskId === taskId
  const isOtherTaskActive =
    activeTaskId !== null && activeTaskId !== taskId && (status === 'running' || status === 'paused')

  const effectiveStatus = isThisTask ? status : 'idle'

  useEffect(() => {
    if (!isAuthenticated || !focusExecution || !focusSessionsQuery.data) return

    const serverSession = focusSessionsQuery.data.find(
      (session) => session.status === 'ACTIVE' || session.status === 'PAUSED'
    )
    if (!serverSession) return
    if (useFocusSessionStore.getState().focusSessionId === serverSession.id) return

    const restoredSession = getRestoredFocusSession(serverSession, presetMinutes)
    setFocusSessionError(null)

    restoreFocusSession(
      taskId,
      taskTitle,
      restoredSession.minutes,
      serverSession.id,
      restoredSession.remainingMs,
      restoredSession.status
    )
  }, [
    focusExecution,
    focusSessionsQuery.data,
    isAuthenticated,
    presetMinutes,
    restoreFocusSession,
    taskId,
    taskTitle
  ])

  useEffect(() => {
    if (status !== 'running') return
    const sync = () => {
      const now = Date.now()
      setNowMs(now)
      syncTick(now)
    }
    sync()
    const id = window.setInterval(sync, 1000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [status, syncTick])

  // Drive Fox V2 Gate G2 study animation in sync with focus timer state
  useEffect(() => {
    if (effectiveStatus === 'running') {
      publish('STUDY_STARTED', { taskId })
    } else if (effectiveStatus === 'ended') {
      publish('STUDY_COMPLETED', { taskId, minutes: presetMinutes })
    }
  }, [effectiveStatus, presetMinutes, publish, taskId])

  const remainingMs = isThisTask
    ? computeRemainingMs(
        { status, remainingAtAnchorMs, startedAtMs },
        status === 'running' ? nowMs : Date.now()
      )
    : presetMinutes * 60 * 1000

  const progressPct =
    isThisTask && totalMs > 0
      ? Math.min(100, Math.max(0, Math.round(((totalMs - remainingMs) / totalMs) * 100)))
      : 0

  const startFocusTimer = async (confirmSwitch = false) => {
    if (isOtherTaskActive && !confirmSwitch) {
      setPendingAction('switch')
      return
    }

    setFocusSessionError(null)
    setStartingFocusSession(true)
    try {
      let createdFocusSessionId: string | null = null
      if (isAuthenticated) {
        if (confirmSwitch) {
          const previousFocusSessionId = useFocusSessionStore.getState().focusSessionId
          if (previousFocusSessionId) {
            await focusSessionMut.abandonFocusSession.mutateAsync(previousFocusSessionId)
          }
        }

        const execution =
          executionsQuery.data?.find((item) => item.status === 'IN_PROGRESS') ??
          executionsQuery.data?.find((item) => item.status === 'PLANNED')

        if (!execution) {
          throw new Error('Chưa có lượt thực hiện đang mở cho nhiệm vụ này.')
        }

        if (execution.status === 'PLANNED') {
          await executionMut.startExecution.mutateAsync(execution.id)
        }

        const existingFocusSession = focusSessionsQuery.data?.find(
          (session) => session.status === 'ACTIVE' || session.status === 'PAUSED'
        )
        if (existingFocusSession) {
          const restoredSession = getRestoredFocusSession(
            existingFocusSession,
            presetMinutes
          )
          restoreFocusSession(
            taskId,
            taskTitle,
            restoredSession.minutes,
            existingFocusSession.id,
            restoredSession.remainingMs,
            restoredSession.status
          )
          setPendingAction(null)
          return
        }

        const focusSession = await focusSessionMut.createFocusSession.mutateAsync({
          executionId: execution.id,
          input: { targetDurationSeconds: presetMinutes * 60 }
        })
        createdFocusSessionId = focusSession.id
      }

      start(taskId, taskTitle, presetMinutes)
      if (createdFocusSessionId) setFocusSessionId(createdFocusSessionId)
      setNowMs(Date.now())
      setPendingAction(null)
      foxDialogueBus.emit({ event: 'FOCUS_STARTED' })
    } catch (err) {
      setFocusSessionError(getFocusSessionErrorMessage(err))
    } finally {
      setStartingFocusSession(false)
    }
  }

  const handleStart = () => {
    void startFocusTimer()
  }

  const handlePause = async () => {
    setFocusSessionError(null)
    setFocusActionPending(true)
    try {
      if (isAuthenticated && currentServerFocusSessionId) {
        const session = await focusSessionMut.pauseFocusSession.mutateAsync(
          currentServerFocusSessionId
        )
        const restoredSession = getRestoredFocusSession(session, presetMinutes)
        restoreFocusSession(
          taskId,
          taskTitle,
          restoredSession.minutes,
          session.id,
          restoredSession.remainingMs,
          'paused'
        )
      } else {
        pause()
      }
      setNowMs(Date.now())
      foxDialogueBus.emit({ event: 'FOCUS_PAUSED' })
    } catch (err) {
      setFocusSessionError(getFocusSessionErrorMessage(err))
    } finally {
      setFocusActionPending(false)
    }
  }

  const handleResume = async () => {
    setFocusSessionError(null)
    setFocusActionPending(true)
    try {
      if (isAuthenticated && currentServerFocusSessionId) {
        const session = await focusSessionMut.resumeFocusSession.mutateAsync(
          currentServerFocusSessionId
        )
        const restoredSession = getRestoredFocusSession(session, presetMinutes)
        restoreFocusSession(
          taskId,
          taskTitle,
          restoredSession.minutes,
          session.id,
          restoredSession.remainingMs,
          'running'
        )
      } else {
        resume()
      }
      setNowMs(Date.now())
      foxDialogueBus.emit({ event: 'FOCUS_STARTED' })
    } catch (err) {
      setFocusSessionError(getFocusSessionErrorMessage(err))
    } finally {
      setFocusActionPending(false)
    }
  }

  const handleInterrupt = async () => {
    if (!currentServerFocusSessionId) return
    setFocusSessionError(null)
    setFocusActionPending(true)
    try {
      const session = await focusSessionMut.interruptFocusSession.mutateAsync({
        focusSessionId: currentServerFocusSessionId,
        input: {
          reason: 'Người dùng ghi nhận gián đoạn',
          source: 'USER'
        }
      })
      const restoredSession = getRestoredFocusSession(session, presetMinutes)
      restoreFocusSession(
        taskId,
        taskTitle,
        restoredSession.minutes,
        session.id,
        restoredSession.remainingMs,
        'paused'
      )
      setNowMs(Date.now())
    } catch (err) {
      setFocusSessionError(getFocusSessionErrorMessage(err))
    } finally {
      setFocusActionPending(false)
    }
  }

  const handleResetFocusSession = async () => {
    setFocusSessionError(null)
    setFocusActionPending(true)
    try {
      if (isAuthenticated && currentServerFocusSessionId) {
        await focusSessionMut.abandonFocusSession.mutateAsync(currentServerFocusSessionId)
      }
      reset(presetMinutes)
      setNowMs(Date.now())
    } catch (err) {
      setFocusSessionError(getFocusSessionErrorMessage(err))
    } finally {
      setFocusActionPending(false)
    }
  }

  const handleCompleteFocusSession = async (sessionId = currentServerFocusSessionId) => {
    setFocusSessionError(null)
    setFocusActionPending(true)
    try {
      if (isAuthenticated && sessionId) {
        await focusSessionMut.completeFocusSession.mutateAsync(sessionId)
      }
      end()
      setNowMs(Date.now())
      foxDialogueBus.emit({ event: 'FOCUS_PAUSED' })
    } catch (err) {
      setFocusSessionError(getFocusSessionErrorMessage(err))
    } finally {
      setFocusActionPending(false)
    }
  }

  const handleConfirmPending = () => {
    if (pendingAction === 'switch') {
      void startFocusTimer(true)
    } else if (pendingAction === 'reset') {
      void handleResetFocusSession()
    } else if (pendingAction === 'end') {
      void handleCompleteFocusSession()
    }
    setPendingAction(null)
  }

  useEffect(() => {
    if (
      !isAuthenticated ||
      status !== 'ended' ||
      !focusSessionId ||
      completedFocusSessionRef.current === focusSessionId
    ) {
      return
    }

    completedFocusSessionRef.current = focusSessionId
    setFocusActionPending(true)
    void focusSessionMut.completeFocusSession
      .mutateAsync(focusSessionId)
      .then(() => {
        setFocusSessionId(null)
        completedFocusSessionRef.current = null
      })
      .catch((err: unknown) => {
        completedFocusSessionRef.current = null
        setFocusSessionError(getFocusSessionErrorMessage(err))
      })
      .finally(() => {
        setFocusActionPending(false)
      })
  }, [focusSessionId, focusSessionMut.completeFocusSession, isAuthenticated, setFocusSessionId, status])

  const handlePresetClick = (min: FocusPresetMinutes) => {
    if (isThisTask && (status === 'running' || status === 'paused')) return
    setPreset(min)
  }

  return (
    <main
      className={styles.page}
      data-testid="focus-mode-page"
      data-status={effectiveStatus}
      aria-label="Chế độ tập trung"
    >
      <header className={styles.topBar}>
        <Link
          to={taskId ? `/work/tasks/${taskId}` : '/work/tasks'}
          className={styles.backBtn}
          data-testid="focus-exit-btn"
        >
          <ArrowLeft size={15} aria-hidden="true" /> Quay lại chi tiết
        </Link>

        <div className={styles.topTitleWrap}>
          <span className={styles.taskName} title={taskTitle}>
            {taskTitle}
          </span>
          <span className={styles.localPill}>{focusSessionId ? 'Đã lưu' : 'Cục bộ'}</span>
        </div>
      </header>

      <section className={styles.centerStage}>
        {/* Fox 3D Study Animation Stage (single WebGL canvas while on Focus Mode route) */}
        <div className={styles.foxStageWrap}>
          <div
            className={`${styles.foxHalo} ${effectiveStatus === 'running' ? styles.foxHaloRunning : ''}`}
            aria-hidden="true"
          />
          <FoxCompanionView
            presentation="full"
            label="Fox đồng hành trong phiên tập trung"
            className={styles.foxCanvas}
          />
        </div>

        {/* Countdown Clock & Progress */}
        <div className={styles.timerBlock}>
          <span
            className={styles.clock}
            role="timer"
            aria-live="off"
            data-testid="focus-timer-display"
          >
            {formatTimerMMSS(remainingMs)}
          </span>
          <span className={styles.statusLabel}>
            {effectiveStatus === 'running'
              ? 'Fox đang tập trung cùng bạn...'
              : effectiveStatus === 'paused'
                ? 'Đang tạm dừng phiên tập trung'
                : effectiveStatus === 'ended'
                  ? focusSessionId
                    ? 'Đã hết thời gian tập trung. Đang lưu phiên...'
                    : 'Đã hết thời gian tập trung'
                  : 'Chọn thời lượng và bấm Bắt đầu để tập trung'}
          </span>

          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            aria-label="Tiến độ phiên tập trung"
          >
            <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        {focusSessionError && (
          <div className={styles.errorBox} role="alert">
            {focusSessionError}
          </div>
        )}

        {isAuthenticated && focusSessionsQuery.isError && (
          <div className={styles.errorBox} role="alert">
            <span>Không thể kiểm tra phiên đang hoạt động.</span>
            <button
              type="button"
              className={styles.ghostBtn}
              onClick={() => void focusSessionsQuery.refetch()}
            >
              Tải lại
            </button>
          </div>
        )}

        {/* Duration Presets */}
        <div className={styles.presetRow} role="group" aria-label="Chọn thời lượng tập trung">
          {FOCUS_PRESETS.map((min) => (
            <button
              key={min}
              type="button"
              className={`${styles.presetBtn} ${presetMinutes === min ? styles.presetBtnActive : ''}`}
              aria-pressed={presetMinutes === min}
              disabled={isThisTask && (status === 'running' || status === 'paused')}
              onClick={() => handlePresetClick(min)}
              data-testid={`focus-preset-${min}`}
            >
              {min}p
            </button>
          ))}
        </div>

        {/* Active-Session Guard or Confirmation */}
        {isOtherTaskActive && pendingAction !== 'switch' && (
          <div className={styles.confirmBox} role="status">
            <span>
              Đang có phiên tập trung hoạt động cho{' '}
              <strong>{activeTaskTitle ?? 'nhiệm vụ khác'}</strong>.
            </span>
          </div>
        )}

        {pendingAction && (
          <div className={styles.confirmBox} role="alertdialog" aria-label="Xác nhận phiên tập trung">
            <span>
              {pendingAction === 'switch'
                ? `Hủy phiên đang chạy của "${activeTaskTitle ?? 'nhiệm vụ khác'}" để tập trung vào nhiệm vụ này?`
                : pendingAction === 'reset'
                  ? 'Đặt lại sẽ đóng phiên hiện tại. Bạn có thể chọn thời lượng mới sau đó.'
                  : 'Kết thúc phiên hiện tại và lưu thời lượng đã tập trung?'}
            </span>
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => setPendingAction(null)}
              >
                Giữ lại
              </button>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={handleConfirmPending}
                disabled={focusActionPending || startingFocusSession}
                data-testid="focus-confirm-action"
              >
                {focusActionPending || startingFocusSession ? 'Đang lưu...' : 'Xác nhận'}
              </button>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className={styles.controlsRow}>
          {effectiveStatus === 'ended' && focusSessionId ? (
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => void handleCompleteFocusSession(focusSessionId)}
              disabled={focusActionPending}
              data-testid="focus-primary-btn"
            >
              <Square size={16} aria-hidden="true" />
              {focusActionPending ? 'Đang lưu phiên...' : 'Lưu phiên hoàn tất'}
            </button>
          ) : effectiveStatus === 'idle' || effectiveStatus === 'ended' ? (
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={handleStart}
              disabled={
                startingFocusSession ||
                (isAuthenticated &&
                  (executionsQuery.isLoading ||
                    focusSessionsQuery.isLoading ||
                    focusSessionsQuery.isError))
              }
              data-testid="focus-primary-btn"
            >
              <Play size={16} aria-hidden="true" />{' '}
              {startingFocusSession
                ? 'Đang tạo phiên...'
                : effectiveStatus === 'ended'
                  ? 'Bắt đầu phiên mới'
                  : 'Bắt đầu tập trung'}
            </button>
          ) : effectiveStatus === 'running' ? (
            <>
              <button
                type="button"
                className={styles.pauseBtn}
                onClick={() => void handlePause()}
                disabled={focusActionPending}
                data-testid="focus-primary-btn"
              >
                <Pause size={16} aria-hidden="true" />
                {focusActionPending ? 'Đang tạm dừng...' : 'Tạm dừng'}
              </button>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => setPendingAction('reset')}
                disabled={focusActionPending}
              >
                <RotateCcw size={14} aria-hidden="true" /> Đặt lại
              </button>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => void handleInterrupt()}
                disabled={focusActionPending || !currentServerFocusSessionId}
              >
                <AlertTriangle size={14} aria-hidden="true" /> Ghi nhận gián đoạn
              </button>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => setPendingAction('end')}
                disabled={focusActionPending}
              >
                <Square size={14} aria-hidden="true" /> Kết thúc
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => void handleResume()}
                disabled={focusActionPending}
                data-testid="focus-primary-btn"
              >
                <Play size={16} aria-hidden="true" />
                {focusActionPending ? 'Đang tiếp tục...' : 'Tiếp tục'}
              </button>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => setPendingAction('reset')}
                disabled={focusActionPending}
              >
                <RotateCcw size={14} aria-hidden="true" /> Đặt lại
              </button>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => setPendingAction('end')}
                disabled={focusActionPending}
              >
                <Square size={14} aria-hidden="true" /> Kết thúc
              </button>
            </>
          )}
        </div>
      </section>

      <p className={styles.footerNote}>
        {isAuthenticated
          ? 'Phiên tập trung được lưu vào tài khoản. Tải lại trang sẽ khôi phục phiên đang hoạt động.'
          : 'Phiên tập trung chỉ lưu trên thiết bị này; đăng nhập để đồng bộ phiên qua máy chủ.'}
      </p>
    </main>
  )
}
