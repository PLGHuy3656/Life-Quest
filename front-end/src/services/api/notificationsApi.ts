import { apiRequest, apiRequestEnvelope } from './httpClient'

export interface NotificationRecord {
  id: string
  userId: string
  type: string
  title: string
  body: string
  data: Record<string, unknown> | null
  readAt: string | null
  createdAt: string
}

export interface NotificationPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface NotificationsListResponse {
  notifications: NotificationRecord[]
  unreadCount: number
  pagination: NotificationPagination
}

export interface NotificationSettingsRecord {
  notificationEnabled: boolean
}

export interface NotificationsListParams {
  page?: number
  limit?: number
  unreadOnly?: boolean
}

interface RawNotificationsEnvelope {
  success: true
  data: NotificationRecord[]
  unreadCount: number
  pagination: NotificationPagination
}

export const notificationsApi = {
  async list(params: NotificationsListParams = {}): Promise<NotificationsListResponse> {
    const envelope = await apiRequestEnvelope<RawNotificationsEnvelope>('/notifications', {
      method: 'GET',
      query: {
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        unreadOnly: params.unreadOnly ? true : undefined
      }
    })
    return {
      notifications: Array.isArray(envelope.data) ? envelope.data : [],
      unreadCount: Math.max(0, Number(envelope.unreadCount) || 0),
      pagination: envelope.pagination ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        total: Array.isArray(envelope.data) ? envelope.data.length : 0,
        totalPages: 1
      }
    }
  },

  async markRead(notificationId: string): Promise<NotificationRecord> {
    return apiRequest<NotificationRecord>(`/notifications/${notificationId}/read`, {
      method: 'POST'
    })
  },

  async markAllRead(): Promise<{ success: boolean; message: string }> {
    return apiRequest<{ success: boolean; message: string }>('/notifications/read-all', {
      method: 'POST'
    })
  },

  async getSettings(): Promise<NotificationSettingsRecord> {
    return apiRequest<NotificationSettingsRecord>('/notifications/settings', {
      method: 'GET'
    })
  },

  async updateSettings(notificationEnabled: boolean): Promise<NotificationSettingsRecord> {
    return apiRequest<NotificationSettingsRecord>('/notifications/settings', {
      method: 'PATCH',
      body: { notificationEnabled }
    })
  }
}
