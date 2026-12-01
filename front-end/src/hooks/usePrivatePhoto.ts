import { useEffect, useState } from 'react'
import { privatePhotoUrl } from '@/services/api/mediaApi'
import { useAuthStore } from '@/stores/authStore'

export function usePrivatePhoto(pointer: string | null | undefined) {
  const token = useAuthStore((state) => state.accessToken)
  const generation = useAuthStore((state) => state.sessionGeneration)
  const endpoint = privatePhotoUrl(pointer)
  const [photo, setPhoto] = useState<{ endpoint: string; token: string; generation: number; url: string } | null>(null)
  useEffect(() => {
    if (!endpoint || !token || token === 'mock-local-session-token') return
    const abort = new AbortController()
    let url: string | undefined
    void (async () => {
      try {
        const response = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
          signal: abort.signal, cache: 'no-store', redirect: 'error',
        })
        if (!response.ok || response.headers.get('Content-Type') !== 'image/jpeg') return
        const bytes = await response.blob()
        if (abort.signal.aborted || useAuthStore.getState().sessionGeneration !== generation) return
        url = URL.createObjectURL(bytes)
        setPhoto({ endpoint, token, generation, url })
      } catch {
        // Private photo failures use the existing initials/empty state.
      }
    })()
    return () => {
      abort.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [endpoint, token, generation])

  return token && photo?.endpoint === endpoint && photo.generation === generation && photo.token === token ? photo.url : null
}
