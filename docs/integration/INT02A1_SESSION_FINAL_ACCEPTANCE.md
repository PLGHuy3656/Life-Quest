# LIFEQUEST — INT-02A.1: FOCUSED SESSION RELIABILITY PREFLIGHT ACCEPTANCE

**Date:** 2026-11-27  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync @ c350227`, `MERGE_HEAD = c85d8a4`)  
**Verdict:** **PASS** (Ready to proceed to INT-02B)

---

## 1. Audited Components & Contracts
- `front-end/src/stores/authStore.ts` (`accessToken` strictly in RAM; `refreshToken` in tab-scoped `sessionStorage`; monotonic `sessionGeneration` counter)
- `front-end/src/services/api/httpClient.ts` (module-level `inFlightRefresh` single-flight guard; `_isRetry` single-retry cap; `sessionGeneration` staleness check)
- `front-end/src/services/api/authApi.ts` (`POST /auth/login`, `POST /auth/register`, `POST /auth/refresh`, `POST /auth/logout`)
- `front-end/src/app/providers.tsx` (`SessionHydrator` module-level `inFlightRestore` single-flight guard — distinct from `httpClient`'s `inFlightRefresh` for runtime 401s)
- `front-end/src/features/auth/ProtectedRoute.tsx` (waits cleanly while `isRestoringSession === true`, redirects with `validateSafeRedirect`)
- `backend/src/modules/auth/authService.js` (`POST /api/v1/auth/refresh` validates `refreshToken` hash in `Session`, issues new `accessToken` without rotating `refreshToken`; `POST /api/v1/auth/logout` revokes `Session` in DB)

## 2. Narrow Fix Applied During Preflight
- Added `requestGeneration = useAuthStore.getState().sessionGeneration` capture in `apiRequest()` (`front-end/src/services/api/httpClient.ts`). If the user logs out or switches accounts while an authenticated request is in-flight, the late response (200 or 401) is rejected with `STALE_SESSION_RESPONSE` instead of populating User B's TanStack Query cache or expiring User B's session.
- Added isolated unit test in `front-end/src/services/api/httpClient.test.ts`.

## 3. Mandatory 10-Scenario Verification Matrix

| # | Scenario | Status | Evidence |
| :-: | :--- | :---: | :--- |
| 1 | Access token expires during active usage without page reload | **PASS** | `httpClient.ts` intercepts 401 on non-`/auth/*` paths, calls `performSingleFlightRefresh()`, updates RAM `accessToken`, and retries once (`_isRetry: true`). Verified in `httpClient.test.ts`. |
| 2 | Multiple protected requests receive HTTP 401 simultaneously | **PASS** | Concurrent `/goals` + `/quests` 401s share one `inFlightRefresh` promise (`refreshCalls === 1`). Verified in `httpClient.test.ts`. |
| 3 | Single-flight coordination (`SessionHydrator` vs `httpClient`) | **PASS** | `SessionHydrator` uses `inFlightRestore` for reload hydration (StrictMode-safe); `httpClient` uses `inFlightRefresh` for active-session 401s. |
| 4 | Refresh token contract matches Backend | **PASS** | Verified against `backend/src/modules/auth/authService.js:157-191`: returns `{ accessToken }` while keeping active `Session.refreshTokenHash` valid until logout/expiry. |
| 5 | Refresh failure does not cause infinite retries | **PASS** | `_isRetry` caps retry to 1; failed refresh calls `expireSession()` and throws 401. Verified in `httpClient.test.ts`. |
| 6 | Logout during active refresh cannot restore logged-out session | **PASS** | `performSingleFlightRefresh()` checks `sessionGeneration !== genAtStart` after both `fetch()` and `json()`. Verified in `httpClient.test.ts`. |
| 7 | Old responses from User A cannot populate User B's session/cache | **PASS** | Added `requestGeneration` guard in `apiRequest()` + unit test in `httpClient.test.ts`. |
| 8 | Logout clears private state & query caches | **PASS** | `AppShell.tsx` & `SettingsPage.tsx` call `clearSession()`, `queryClient.clear()`, and `useMessengerStore.getState().clearPrivateSession()`. |
| 9 | Temporary Backend outage never produces fake auth success | **PASS** | `httpClient.ts` throws `NETWORK_UNAVAILABLE` (status 0); `SessionHydrator` preserves refresh token on status 0 without setting `accessToken`. |
| 10 | Profile & Settings persist after logout and re-login | **PASS** | Verified in INT-02A live E2E (`auth.live.spec.ts`) and Backend PostgreSQL persistence. |

## 4. Preflight Gate Decision
Zero P0/P1 authentication or account isolation issues remain. **Proceeding to INT-02B Phase 0.**
