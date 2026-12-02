import { apiRequest } from './httpClient'
import type { UserMe, UserProfile, UserSettings } from '@/types/domain'

export const usersApi = {
  getMe: () => apiRequest<UserMe>('/users/me', { method: 'GET' }),
  getMeWithAccessToken: (accessToken: string) =>
    apiRequest<UserMe>('/users/me', {
      method: 'GET',
      requiresAuth: false,
      headers: { Authorization: `Bearer ${accessToken}` }
    }),

  updateMe: (input: Partial<Pick<UserProfile, 'displayName' | 'bio' | 'title'>>) =>
    apiRequest<UserProfile>('/users/me', {
      method: 'PATCH',
      body: input
    }),

  getMySettings: () => apiRequest<UserSettings>('/users/me/settings', { method: 'GET' }),

  updateMySettings: (
    input: Partial<Pick<UserSettings, 'timezone' | 'language' | 'privacyMode' | 'notificationEnabled'>>
  ) =>
    apiRequest<UserSettings>('/users/me/settings', {
      method: 'PATCH',
      body: input
    }),

  getUserById: (userId: string) =>
    apiRequest<{
      id: string
      username: string
      profile: Pick<UserProfile, 'displayName' | 'bio' | 'title' | 'avatarUrl'> | null
    }>(`/users/${encodeURIComponent(userId)}`, { method: 'GET' })
}
