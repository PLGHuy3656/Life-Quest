import React, { useEffect, useRef, useState } from 'react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Download, RefreshCw, Sparkles, X } from 'lucide-react'

interface LiveUpdaterNative {
  getCurrentVersion(): Promise<{ version: string; buildNumber: number }>
  checkUpdate(options: { url: string }): Promise<{ raw: string }>
  showUpdateNotification(options: { title: string; body: string }): Promise<{ shown: boolean }>
  downloadAndApply(options: {
    url: string
    version: string
    buildNumber: number
  }): Promise<{ applied: boolean; version: string; buildNumber: number }>
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (data: { percent: number; stage: string }) => void
  ): Promise<{ remove: () => Promise<void> }>
}

const LiveUpdater = registerPlugin<LiveUpdaterNative>('LiveUpdater')

const VERSION_JSON_URL =
  'https://github.com/PLGHuy3656/Life-Quest/releases/download/ui-mobile-demo-apk/version.json'

const BUILTIN_BUILD_NUMBER = Number(import.meta.env.VITE_BUILD_NUMBER || '0') || 0

interface RemoteVersionInfo {
  version: string
  buildNumber: number
  url: string
  notes?: string
}

export const UpdateBanner: React.FC = () => {
  const [availableUpdate, setAvailableUpdate] = useState<RemoteVersionInfo | null>(null)
  const [dismissedBuild, setDismissedBuild] = useState<number>(0)
  const [isUpdating, setIsUpdating] = useState(false)
  const [progress, setProgress] = useState(0)
  const [stageText, setStageText] = useState('')
  const [errorText, setErrorText] = useState<string | null>(null)
  const notifiedBuildRef = useRef<number>(0)
  const checkingRef = useRef(false)

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    let listenerHandle: { remove: () => Promise<void> } | null = null

    LiveUpdater.addListener('downloadProgress', (data) => {
      setProgress(data.percent)
      setStageText(data.stage)
    })
      .then((handle) => {
        listenerHandle = handle
      })
      .catch(() => {})

    const checkNow = async () => {
      if (checkingRef.current) return
      checkingRef.current = true
      try {
        const localInfo = await LiveUpdater.getCurrentVersion()
        const currentBuild = Math.max(BUILTIN_BUILD_NUMBER, localInfo.buildNumber || 0)

        const { raw } = await LiveUpdater.checkUpdate({
          url: `${VERSION_JSON_URL}?t=${Date.now()}`
        })
        const remote = JSON.parse(raw) as RemoteVersionInfo

        if (
          remote &&
          typeof remote.buildNumber === 'number' &&
          remote.buildNumber > currentBuild &&
          remote.url
        ) {
          setAvailableUpdate(remote)

          // Fire native Android status-bar notification once per new build
          if (notifiedBuildRef.current !== remote.buildNumber) {
            notifiedBuildRef.current = remote.buildNumber
            LiveUpdater.showUpdateNotification({
              title: `LifeQuest có bản cập nhật mới (${remote.version})`,
              body: 'Nhấn vào để Cập Nhật ngay — tự động khởi động lại app!'
            }).catch(() => {})
          }
        }
      } catch {
        // Offline or release still building — silently ignore
      } finally {
        checkingRef.current = false
      }
    }

    // Check shortly after launch, on app resume, and every 3 minutes
    const initialTimer = window.setTimeout(checkNow, 1200)
    const intervalId = window.setInterval(checkNow, 3 * 60 * 1000)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkNow()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      listenerHandle?.remove().catch(() => {})
    }
  }, [])

  const handleApplyUpdate = async () => {
    if (!availableUpdate || isUpdating) return
    setIsUpdating(true)
    setErrorText(null)
    setProgress(8)
    setStageText('Đang tải bản cập nhật...')

    try {
      await LiveUpdater.downloadAndApply({
        url: `${availableUpdate.url}?t=${Date.now()}`,
        version: availableUpdate.version,
        buildNumber: availableUpdate.buildNumber
      })
      // Native bridge.setServerBasePath reloads the app automatically right after this
      setProgress(100)
      setStageText('Đang khởi động lại ứng dụng...')
    } catch (err) {
      setIsUpdating(false)
      setErrorText(
        err instanceof Error ? err.message : 'Không thể cập nhật lúc này, thử lại nhé!'
      )
    }
  }

  if (!availableUpdate || dismissedBuild === availableUpdate.buildNumber) {
    return null
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 'calc(10px + env(safe-area-inset-top, 0px))',
        left: 12,
        right: 12,
        zIndex: 9999,
        background: 'linear-gradient(180deg, #FFFFFF 0%, #FFF9F3 100%)',
        border: '1.5px solid #F29C6B',
        borderRadius: 20,
        padding: '12px 14px',
        boxShadow: '0 12px 32px rgba(22, 50, 74, 0.22)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            background: 'linear-gradient(145deg, #FF8E53 0%, #F26B3A 100%)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 4px 12px rgba(242, 107, 58, 0.32)'
          }}
        >
          {isUpdating ? (
            <RefreshCw size={18} className="animate-spin" />
          ) : (
            <Sparkles size={18} />
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 13.5,
              fontWeight: 800,
              color: '#16324A',
              lineHeight: 1.2
            }}
          >
            Có bản cập nhật mới ({availableUpdate.version})
          </div>
          <div
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: '#586D80',
              marginTop: 2,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {isUpdating
              ? `${stageText} ${progress}%`
              : availableUpdate.notes || 'Bấm Cập Nhật để tải giao diện mới & tự khởi động lại'}
          </div>
        </div>

        {!isUpdating && (
          <button
            type="button"
            onClick={handleApplyUpdate}
            style={{
              height: 36,
              padding: '0 14px',
              borderRadius: 999,
              background: 'linear-gradient(145deg, #FF8E53 0%, #F26B3A 100%)',
              color: '#FFFFFF',
              border: 'none',
              fontSize: 12.5,
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(242, 107, 58, 0.35)'
            }}
          >
            <Download size={14} strokeWidth={2.5} />
            <span>Cập Nhật</span>
          </button>
        )}

        {!isUpdating && (
          <button
            type="button"
            onClick={() => setDismissedBuild(availableUpdate.buildNumber)}
            aria-label="Để sau"
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              background: '#F4EDE4',
              color: '#6C7D8D',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {isUpdating && (
        <div
          style={{
            width: '100%',
            height: 7,
            borderRadius: 999,
            background: '#F2E7DA',
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              width: `${Math.max(8, Math.min(100, progress))}%`,
              height: '100%',
              borderRadius: 999,
              background: 'linear-gradient(90deg, #FF8E53 0%, #F26B3A 100%)',
              transition: 'width 0.25s ease'
            }}
          />
        </div>
      )}

      {errorText && (
        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#D9381E' }}>
          {errorText}
        </div>
      )}
    </div>
  )
}
