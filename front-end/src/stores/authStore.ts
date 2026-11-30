import { create } from 'zustand'
import type { LoginResponse } from '@/types/domain'

const AUTH_SESSION_STORAGE_KEY = 'lifequest.auth.session.v1'
const MOCK_ACCESS_TOKEN = 'mock-local-session-token'

export interface AuthSession {
  accessToken: string
  refreshToken: string | null
  user: LoginResponse['user'] | null
}

interface AuthState extends AuthSession {
  sessionExpiredMessage: string | null
  setSession: (session: AuthSession) => void
  setAccessToken: (accessToken: string) => void
  clearSession: () => void
  expireSession: (message?: string) => void
  clearExpiredMessage: () => void
  isAuthenticated: () => boolean
}

const EMPTY_SESSION: AuthSession = {
  accessToken: '',
  refreshToken: null,
  user: null
}

function readStoredSession(): AuthSession {
  if (typeof window === 'undefined') return EMPTY_SESSION

  try {
    const serialized = window.sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)
    if (!serialized) return EMPTY_SESSION

    const session = JSON.parse(serialized) as Partial<AuthSession>
    if (
      typeof session.accessToken !== 'string' ||
      !session.accessToken.trim() ||
      session.accessToken === MOCK_ACCESS_TOKEN ||
      typeof session.refreshToken !== 'string' ||
      !session.refreshToken.trim() ||
      !session.user
    ) {
      window.sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY)
      return EMPTY_SESSION
    }

    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      user: session.user
    }
  } catch {
    return EMPTY_SESSION
  }
}

function writeStoredSession(session: AuthSession): void {
  if (typeof window === 'undefined') return

  try {
    if (
      !session.accessToken.trim() ||
      session.accessToken === MOCK_ACCESS_TOKEN ||
      !session.refreshToken
    ) {
      window.sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY)
      return
    }

    window.sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // Keep the in-memory login usable if this browser blocks sessionStorage.
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  ...readStoredSession(),
  sessionExpiredMessage: null,
  setSession: (session) => {
    writeStoredSession(session)
    set({ ...session, sessionExpiredMessage: null })
  },
  setAccessToken: (accessToken) => {
    const currentSession = get()
    const session = {
      accessToken,
      refreshToken: currentSession.refreshToken,
      user: currentSession.user
    }
    writeStoredSession(session)
    set({ accessToken })
  },
  clearSession: () => {
    writeStoredSession(EMPTY_SESSION)
    set({ ...EMPTY_SESSION, sessionExpiredMessage: null })
  },
  expireSession: (message = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.') => {
    writeStoredSession(EMPTY_SESSION)
    set({ ...EMPTY_SESSION, sessionExpiredMessage: message })
  },
  clearExpiredMessage: () => set({ sessionExpiredMessage: null }),
  isAuthenticated: () => Boolean(get().accessToken.trim())
}))
