import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { CompanionProvider } from '@/features/mascot/CompanionProvider'
import { authApi } from '@/services/api/authApi'
import { usersApi } from '@/services/api/usersApi'
import { useAuthStore } from '@/stores/authStore'
import { useMessengerStore } from '@/stores/messengerStore'

import { ApiClientError } from '@/types/api'

// Single-flight module-level restore promise: immune to React 18 StrictMode double-mount cleanup
let inFlightRestore: Promise<void> | null = null

function SessionHydrator({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const restoreError = useAuthStore((state) => state.sessionRestoreError)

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
          for (let attempt = 0; attempt < 3; attempt++) {
            if (useAuthStore.getState().sessionGeneration !== genAtStart) return
            try {
              const refreshed = await authApi.refresh(refreshToken)
              if (useAuthStore.getState().sessionGeneration !== genAtStart) return
              if (!refreshed.accessToken?.trim()) throw new Error('Missing refreshed access token')
              const me = await usersApi.getMeWithAccessToken(refreshed.accessToken)
              if (useAuthStore.getState().sessionGeneration !== genAtStart) return
              useAuthStore.getState().setAccessToken(refreshed.accessToken)
              useAuthStore.getState().setUser({
                id: me.id, email: me.email, username: me.username, status: me.status
              })
              useAuthStore.getState().finishSessionRestore()
              return
            } catch (err) {
              if (useAuthStore.getState().sessionGeneration !== genAtStart) return
              if (err instanceof ApiClientError && [400, 401, 403].includes(err.status)) {
                useAuthStore.getState().expireSession('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
                queryClient.clear()
                useMessengerStore.getState().clearPrivateSession()
                return
              }
              if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)))
            }
          }
          if (useAuthStore.getState().sessionGeneration === genAtStart) {
            useAuthStore.getState().failSessionRestore()
          }
        } finally {
          inFlightRestore = null
        }
      })()
    }
  }, [queryClient])

  if (restoreError) {
    return (
      <div role="alert" style={{ padding: 32 }}>
        <p>Chưa thể kết nối để khôi phục phiên. Phiên của bạn vẫn được giữ.</p>
        <button type="button" onClick={() => window.location.reload()}>Thử lại</button>
      </div>
    )
  }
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
      </SessionHydrator>
    </QueryClientProvider>
  )
}
