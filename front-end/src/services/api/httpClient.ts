import { API_CONFIG } from './config'
import { useAuthStore } from '@/stores/authStore'
import { ApiClientError, type ApiErrorEnvelope, type ApiSuccessEnvelope } from '@/types/api'

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  rawBody?: Blob
  requiresAuth?: boolean
  query?: Record<string, string | number | boolean | undefined | null>
  /** Internal guard: prevents infinite 401 refresh loops */
  _isRetry?: boolean
}

// Single-flight refresh promise shared across concurrent 401 responses
const SESSION_REJECTED = Symbol('sessionRejected')
let inFlightRefresh: Promise<string | typeof SESSION_REJECTED | null> | null = null

export function resetRefreshGuardForTests(): void {
  inFlightRefresh = null
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const base = `${API_CONFIG.baseUrl}${normalizedPath}`

  if (!query) return base
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value))
    }
  }
  const qs = params.toString()
  return qs ? `${base}?${qs}` : base
}

async function performSingleFlightRefresh(): Promise<string | typeof SESSION_REJECTED | null> {
  if (inFlightRefresh) {
    return inFlightRefresh
  }

  const { refreshToken, sessionGeneration: genAtStart } = useAuthStore.getState()
  if (!refreshToken) {
    return null
  }

  inFlightRefresh = (async () => {
    try {
      const response = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      })

      // Abort if user logged out or switched accounts while refresh was in-flight
      if (useAuthStore.getState().sessionGeneration !== genAtStart) {
        return null
      }

      if (!response.ok) {
        return [400, 401, 403].includes(response.status) ? SESSION_REJECTED : null
      }

      const payload = (await response.json()) as Partial<ApiSuccessEnvelope<{ accessToken: string }>>
      if (useAuthStore.getState().sessionGeneration !== genAtStart) {
        return null
      }

      const nextAccessToken = payload?.data?.accessToken
      if (!payload?.success || !nextAccessToken) {
        return null
      }

      useAuthStore.getState().setAccessToken(nextAccessToken)
      return nextAccessToken
    } catch {
      return null
    } finally {
      inFlightRefresh = null
    }
  })()

  return inFlightRefresh
}

export async function apiRequestEnvelope<TEnvelope extends { success: true }>(
  path: string,
  options: RequestOptions = {}
): Promise<TEnvelope> {
  const { body, rawBody, requiresAuth = true, query, headers: customHeaders, _isRetry = false, ...rest } = options
  const headers = new Headers(customHeaders)
  const requestGeneration = useAuthStore.getState().sessionGeneration

  if (body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (requiresAuth) {
    const token = useAuthStore.getState().accessToken.trim()
    if (!token) {
      throw new ApiClientError({
        status: 401,
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Chưa có phiên đăng nhập để gọi API trực tiếp.'
      })
    }
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      ...rest,
      headers,
      body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined)
    })
  } catch {
    throw new ApiClientError({
      status: 0,
      code: 'NETWORK_UNAVAILABLE',
      message: 'Không thể kết nối máy chủ LifeQuest Backend.',
      isNetworkError: true
    })
  }

  // Discard stale authenticated responses if user logged out or switched accounts mid-flight
  if (requiresAuth && useAuthStore.getState().sessionGeneration !== requestGeneration) {
    throw new ApiClientError({
      status: 499,
      code: 'STALE_SESSION_RESPONSE',
      message: 'Phiên đăng nhập đã thay đổi trong lúc tải dữ liệu.'
    })
  }

  let shouldExpireSession = false
  // Single-flight refresh on 401 (only once per request, never on /auth/* endpoints)
  if (
    response.status === 401 &&
    requiresAuth &&
    !_isRetry &&
    !path.startsWith('/auth/')
  ) {
    const hasRefreshToken = Boolean(useAuthStore.getState().refreshToken)
    if (hasRefreshToken) {
      const refreshedToken = await performSingleFlightRefresh()
      if (typeof refreshedToken === 'string' && useAuthStore.getState().sessionGeneration === requestGeneration) {
        return apiRequestEnvelope<TEnvelope>(path, { ...options, _isRetry: true })
      }
      shouldExpireSession = refreshedToken === SESSION_REJECTED
    } else {
      shouldExpireSession = useAuthStore.getState().accessToken !== 'mock-local-session-token'
    }
  } else if (response.status === 401 && requiresAuth && _isRetry) {
    shouldExpireSession = true
  }

  let payload: unknown = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
  }

  if (requiresAuth && useAuthStore.getState().sessionGeneration !== requestGeneration) {
    throw new ApiClientError({
      status: 499,
      code: 'STALE_SESSION_RESPONSE',
      message: 'Phiên đăng nhập đã thay đổi trong lúc tải dữ liệu.'
    })
  }

  if (shouldExpireSession) useAuthStore.getState().expireSession()

  if (!response.ok) {
    const errEnvelope = payload as Partial<ApiErrorEnvelope> | null
    const code = errEnvelope?.error?.code || `HTTP_${response.status}`
    const message = errEnvelope?.error?.message || `Yêu cầu thất bại (${response.status}).`
    throw new ApiClientError({
      status: response.status,
      code,
      message,
      details: errEnvelope?.error?.details
    })
  }

  const okEnvelope = payload as Partial<TEnvelope> | null
  if (!okEnvelope || okEnvelope.success !== true) {
    throw new ApiClientError({
      status: response.status,
      code: 'INVALID_RESPONSE_ENVELOPE',
      message: 'Phản hồi từ Backend không đúng định dạng chuẩn.'
    })
  }

  return okEnvelope as TEnvelope
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const envelope = await apiRequestEnvelope<ApiSuccessEnvelope<T>>(path, options)
  if (!('data' in envelope)) {
    throw new ApiClientError({
      status: 200,
      code: 'INVALID_RESPONSE_ENVELOPE',
      message: 'Phản hồi từ Backend không đúng định dạng chuẩn.'
    })
  }
  return envelope.data
}
