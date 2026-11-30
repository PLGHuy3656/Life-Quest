import { apiRequest } from './httpClient'
import type { BackendNotificationDto } from '@/stores/notificationsStore'

export const notificationsApi = {
  list: (query?: { page?: number; limit?: number; unreadOnly?: boolean }) =>
    apiRequest<BackendNotificationDto[]>('/notifications', {
      query: { page: query?.page ?? 1, limit: query?.limit ?? 50, unreadOnly: query?.unreadOnly }
    }),

  markRead: (notificationId: string) =>
    apiRequest<unknown>(`/notifications/${notificationId}/read`, { method: 'POST' }),

  markAllRead: () => apiRequest<unknown>('/notifications/read-all', { method: 'POST' })
}
