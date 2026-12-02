import { create } from 'zustand'
import type { LoginResponse } from '@/types/domain'

// Security decision (INT-02A):
// Backend returns refreshToken in JSON body (no HttpOnly cookies yet).
// - accessToken is NEVER persisted to browser storage (strictly in-memory Zustand state).
// - refreshToken is stored in tab-scoped sessionStorage ONLY so page reloads can restore
//   the session via POST /api/v1/auth/refresh without persisting credentials across browser sessions.
// - On logout, expiry, or invalidation, sessionStorage and in-memory state are immediately cleared.
export const SESSION_REFRESH_STORAGE_KEY = 'lq_session_refresh_token'

function readStoredRefreshToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(SESSION_REFRESH_STORAGE_KEY)?.trim()
    return raw && raw.length > 0 ? raw : null
  } catch {
    return null
  }
}

function writeStoredRefreshToken(token: string | null): void {
  if (typeof window === 'undefined') return
  try {
    if (token && token.trim()) {
      window.sessionStorage.setItem(SESSION_REFRESH_STORAGE_KEY, token.trim())
    } else {
      window.sessionStorage.removeItem(SESSION_REFRESH_STORAGE_KEY)
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export interface AuthSession {
  accessToken: string
  refreshToken: string | null
  user: LoginResponse['user'] | null
}

interface AuthState extends AuthSession {
  sessionGeneration: number
  isRestoringSession: boolean
  sessionRestoreError: boolean
  sessionExpiredMessage: string | null
  setSession: (session: AuthSession) => void
  setAccessToken: (accessToken: string) => void
  setUser: (user: LoginResponse['user'] | null) => void
  finishSessionRestore: () => void
  failSessionRestore: () => void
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

const initialRefreshToken = readStoredRefreshToken()

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: '',
  refreshToken: initialRefreshToken,
  user: null,
  sessionGeneration: 0,
  isRestoringSession: Boolean(initialRefreshToken),
  sessionRestoreError: false,
  sessionExpiredMessage: null,
  setSession: (session) => {
    writeStoredRefreshToken(session.refreshToken)
    set((s) => ({
      ...session,
      sessionGeneration: s.sessionGeneration + 1,
      isRestoringSession: false,
      sessionRestoreError: false,
      sessionExpiredMessage: null
    }))
  },
  setAccessToken: (accessToken) => set({ accessToken }),
  setUser: (user) => set({ user }),
  finishSessionRestore: () => set({ isRestoringSession: false, sessionRestoreError: false }),
  failSessionRestore: () => set({ accessToken: '', user: null, isRestoringSession: false, sessionRestoreError: true }),
  clearSession: () => {
    writeStoredRefreshToken(null)
    set((s) => ({
      ...EMPTY_SESSION,
      sessionGeneration: s.sessionGeneration + 1,
      isRestoringSession: false,
      sessionRestoreError: false,
      sessionExpiredMessage: null
    }))
  },
  expireSession: (message = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.') => {
    writeStoredRefreshToken(null)
    set((s) => ({
      ...EMPTY_SESSION,
      sessionGeneration: s.sessionGeneration + 1,
      isRestoringSession: false,
      sessionRestoreError: false,
      sessionExpiredMessage: message
    }))
  },
  clearExpiredMessage: () => set({ sessionExpiredMessage: null }),
  isAuthenticated: () => Boolean(get().accessToken.trim())
}))
