import { useAuthStore } from './authStore'
import { create } from 'zustand'

interface AvatarPreview {
  ownerId: string
  generation: number
  src: string
}

export const useAvatarPreviewStore = create<{ preview: AvatarPreview | null }>(() => ({
  preview: null,
}))

useAuthStore.subscribe((current, previous) => {
  if (current.sessionGeneration !== previous.sessionGeneration) {
    useAvatarPreviewStore.setState({ preview: null })
  }
})

export function useOwnAvatarPreview(): string | null {
  const ownerId = useAuthStore((state) => state.user?.id)
  const generation = useAuthStore((state) => state.sessionGeneration)
  return useAvatarPreviewStore((state) => {
    const preview = state.preview
    return preview && preview.ownerId === ownerId && preview.generation === generation
      ? preview.src
      : null
  })
}

export function getAvatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'LQ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}
