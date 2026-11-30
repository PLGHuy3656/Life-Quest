import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { usersApi } from '@/services/api/usersApi'
import { useAuthStore } from '@/stores/authStore'

export const settingsKeys = {
  all: (userKey: string) => ['settings', userKey] as const,
  me: (userKey: string) => ['settings', userKey, 'me'] as const,
  settings: (userKey: string) => ['settings', userKey, 'preferences'] as const
}

function useSettingsUserKey(): string {
  return useAuthStore((s) => s.user?.id || (s.accessToken.trim() ? 'auth-pending' : 'guest'))
}

export function useProfileQuery() {
  const userKey = useSettingsUserKey()
  return useQuery({
    queryKey: settingsKeys.me(userKey),
    queryFn: () => usersApi.getMe(),
    retry: false
  })
}

export function useUserSettingsQuery() {
  const userKey = useSettingsUserKey()
  return useQuery({
    queryKey: settingsKeys.settings(userKey),
    queryFn: () => usersApi.getMySettings(),
    retry: false
  })
}

export function useSettingsMutations() {
  const qc = useQueryClient()
  const userKey = useSettingsUserKey()
  return {
    updateProfile: useMutation({
      mutationFn: usersApi.updateMe,
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: settingsKeys.me(userKey) })
        qc.invalidateQueries({ queryKey: ['dashboard', 'userMe'] })
      }
    }),
    updateSettings: useMutation({
      mutationFn: usersApi.updateMySettings,
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: settingsKeys.settings(userKey) })
        qc.invalidateQueries({ queryKey: ['notifications', userKey] })
        qc.invalidateQueries({ queryKey: ['calendar', 'today'] })
        qc.invalidateQueries({ queryKey: ['dashboard', 'today'] })
      }
    })
  }
}
