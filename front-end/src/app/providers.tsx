import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { CompanionProvider } from '@/features/mascot/CompanionProvider'
import { GlobalAlarmHost } from '@/features/ai/GlobalAlarmHost'
import { DuoResultOverlayModal } from '@/features/challenges/DuoResultOverlayModal'
import { soundEffectService } from '@/services/audio/soundEffectService'
import { authApi } from '@/services/api/authApi'
import { usersApi } from '@/services/api/usersApi'
import { useAuthStore } from '@/stores/authStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { socketClient } from '@/services/socketClient'

import { ApiClientError } from '@/types/api'

// Single-flight module-level restore promise: immune to React 18 StrictMode double-mount cleanup
let inFlightRestore: Promise<void> | null = null

function SessionHydrator({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const accessToken = useAuthStore((s) => s.accessToken)

  useEffect(() => {
    const trimmed = accessToken.trim()
    if (trimmed) {
      socketClient.connect(trimmed)
      const currentUserId = useAuthStore.getState().user?.id
      const unsubNotif = socketClient.subscribeNotifications((notif) => {
        void queryClient.invalidateQueries({ queryKey: ['notifications'] })
        if (notif.type === 'PROOF_DUE_SOON' || notif.type === 'streak.at_risk') {
          soundEffectService.playDeadlineAlert()
        } else {
          soundEffectService.playNotificationPing()
        }
      })
      const unsubMessageNew = socketClient.on<{ message?: { senderId?: string }; conversationId?: string }>(
        'message:new',
        (payload) => {
          const senderId = payload?.message?.senderId
          const activeConvId = useMessengerStore.getState().activeFloatingConvId
          if (senderId && senderId !== currentUserId && payload?.conversationId !== activeConvId) {
            soundEffectService.playNotificationPing()
          }
        }
      )
      const unsubGamification = socketClient.on('gamification:updated', () => {
        void queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] })
        void queryClient.invalidateQueries({ queryKey: ['gamification'] })
        void queryClient.invalidateQueries({ queryKey: ['today'] })
        void queryClient.invalidateQueries({ queryKey: ['streaks'] })
        void queryClient.invalidateQueries({ queryKey: ['dashboard', 'userMe'] })
      })
      const unsubSocial = socketClient.on('social:post_updated', () => {
        void queryClient.invalidateQueries({ queryKey: ['social'] })
      })
      const unsubDuo = socketClient.on('duo:updated', () => {
        void queryClient.invalidateQueries({ queryKey: ['duos'] })
      })
      const unsubConvNew = socketClient.on('conversation:new', () => {
        void queryClient.invalidateQueries({ queryKey: ['conversations'] })
      })
      const unsubConvDeleted = socketClient.on('conversation:deleted', (payload: { conversationId?: string }) => {
        if (payload?.conversationId) {
          useMessengerStore.getState().removeLiveConversation(payload.conversationId)
        }
        void queryClient.invalidateQueries({ queryKey: ['conversations'] })
      })
      return () => {
        unsubNotif()
        unsubMessageNew()
        unsubGamification()
        unsubSocial()
        unsubDuo()
        unsubConvNew()
        unsubConvDeleted()
      }
    }
    socketClient.disconnect()
    return undefined
  }, [accessToken, queryClient])

  useEffect(() => {
    const { isRestoringSession, refreshToken, accessToken, sessionGeneration: genAtStart } =
      useAuthStore.getState()
    if (!isRestoringSession) return

    if (accessToken.trim() || !refreshToken) {
      useAuthStore.getState().finishSessionRestore()
      return
    }

    if (!inFlightRestore) {
      inFlightRestore = (async () => {
        try {
          const refreshed = await authApi.refresh(refreshToken)
          if (useAuthStore.getState().sessionGeneration !== genAtStart) return
          useAuthStore.getState().setAccessToken(refreshed.accessToken)
          const me = await usersApi.getMe()
          if (useAuthStore.getState().sessionGeneration !== genAtStart) return
          useAuthStore.getState().setUser({
            id: me.id,
            email: me.email,
            username: me.username,
            status: me.status
          })
          useAuthStore.getState().finishSessionRestore()
        } catch (err) {
          if (useAuthStore.getState().sessionGeneration !== genAtStart) return
          // Preserve stored refresh token on transient network outage; expire only on auth failure
          if (err instanceof ApiClientError && (err.isNetworkError || err.status === 0)) {
            useAuthStore.getState().finishSessionRestore()
            return
          }
          useAuthStore.getState().expireSession('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
          queryClient.clear()
          useMessengerStore.getState().clearPrivateSession()
        } finally {
          inFlightRestore = null
        }
      })()
    }
  }, [queryClient])

  return <>{children}</>
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: false
          }
        }
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      <SessionHydrator>
        <CompanionProvider>{children}</CompanionProvider>
        <GlobalAlarmHost />
        <DuoResultOverlayModal />
      </SessionHydrator>
    </QueryClientProvider>
  )
}
