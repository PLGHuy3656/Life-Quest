# INT-02A — Live Browser E2E, PostgreSQL Persistence & Regression Results

**Date:** 2026-11-26  
**Live E2E Suite:** `front-end/e2e-live/auth-profile-settings.live.spec.ts` (`npm run test:e2e:live`)  
**Target:** Real Chromium -> Vite Proxy (`127.0.0.1:5175`) -> Docker Backend (`127.0.0.1:3000`) -> PostgreSQL 18 (`lifequest-int01a2`)

---

## 1. Live Browser E2E Results (`1/1 Suite — 11/11 Flows PASS in 36.3s`)

| Step | Scenario | Result |
| --- | --- | --- |
| 1 | Register User A via `/register` wizard -> redirect to `/login` with `login-registered-alert` | **PASS** |
| 2 | Duplicate email registration -> Backend `409`, UI shows `register-submit-error` | **PASS** |
| 3 | Invalid password on `/login` -> Backend `401`, UI shows `login-submit-error` | **PASS** |
| 4 | Valid login as User A -> navigates to `/work/tasks`; Dashboard `/` renders User A identity | **PASS** |
| 5 | Edit Profile (`displayName`, `title`, `bio`) in `/settings` -> saved via `PATCH /api/v1/users/me` | **PASS** |
| 6 | Edit Settings (`language=en`, `timezone=Asia/Tokyo`) in `/settings` -> saved via `PATCH /api/v1/users/me/settings` | **PASS** |
| 7 | `/profile` displays real saved `displayName`, `bio`, and Fox greeting updates to `displayName` | **PASS** |
| 8 | Full browser `page.reload()` on `/profile` & `/settings` -> session restored via `POST /auth/refresh` + `GET /users/me`, values persisted | **PASS** |
| 9 | Logout via `/settings` -> clears `sessionStorage`, redirects to `/login`, `/settings?authGuard=strict` redirects to `/login?redirect=%2Fsettings` | **PASS** |
| 10 | Multi-account isolation: Register & login User B in same browser -> `/profile` & `/settings` show User B (`vi`, `UTC`) with **0** User A data | **PASS** |
| 11 | Invalid/revoked refresh token in `sessionStorage` + reload -> `SessionHydrator` expires session cleanly and displays `login-expired-alert` | **PASS** |

---

## 2. Direct PostgreSQL Persistence Evidence (`psql`)

Verified directly inside `lifequest-int01a2-postgres-1`:

```text
     username     |    displayName     |        title         |                   bio                    | language |  timezone  | revoked_sessions 
------------------+--------------------+----------------------+------------------------------------------+----------+------------+------------------
 int02a_b_2779832 | int02a_b_2779832   |                      |                                          | vi       | UTC        |                0
 int02a_a_2779832 | Explorer A 2779832 | Master Quest Builder | Live PostgreSQL bio for User A (2779832) | en       | Asia/Tokyo |                1
```

---

## 3. Visual Regression Screenshots (`1280x900`)

Captured under `docs/integration/screenshots/int02a/`:
- `01-login.png` (`137 KB`) — Split Login page with real registration alert intact.
- `02-register.png` (`121 KB`) — Register wizard intact.
- `03-dashboard.png` (`295 KB`) — Social-First Dashboard + Fox Companion rail with real authenticated identity.
- `04-profile.png` (`265 KB`) — Profile displaying real saved `displayName`, `title`, and `bio`.
- `05-settings.png` (`225 KB`) — Settings displaying live persisted `en` + `Asia/Tokyo`.

No layout, typography, palette, navigation, or Fox V2 visual regressions introduced.

---

## 4. Existing Regression Quality Gates (100% PASS)

| Gate | Command | Result |
| --- | --- | --- |
| Frontend Typecheck | `npm run typecheck` | **PASS** |
| Frontend Lint | `npm run lint` | **PASS** (0 errors, 0 warnings) |
| Frontend Build + Fox Gate I | `npm run build` | **PASS** (**32/32** Gate I SHA-256 verified) |
| Existing Vitest Suite | `npm run test` | **PASS** (`22` files / **106/106** tests) |
| Existing Mocked Playwright Suite | `npm run test:e2e` | **PASS** (**33/33** tests in `15.7s`) |
| New Live Playwright Suite | `npm run test:e2e:live` | **PASS** (**1/1** full 11-step live flow in `36.3s`) |
| Docker Backend & PostgreSQL | `docker compose -p lifequest-int01a2 ps` | **PASS** (`127.0.0.1:3000`, PG internal-only, both `healthy`) |
