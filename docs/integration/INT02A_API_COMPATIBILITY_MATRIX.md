# INT-02A — Frontend ↔ Backend API Compatibility Matrix

**Date:** 2026-11-26  
**Backend Base URL:** `/api/v1` (Vite dev proxy -> `http://127.0.0.1:3000`, Docker Compose `lifequest-int01a2`)

| Frontend Operation | Actual Backend Endpoint | Request Payload | Response Envelope (`success: true`) | INT-02A Status | Notes |
| --- | --- | --- | --- | --- | --- |
| Register (`RegisterPage.tsx`) | `POST /api/v1/auth/register` | `{ email, username, password }` | `201` `{ id, email, username, status, createdAt }` | **LIVE VERIFIED** | Does not issue tokens; redirects to `/login` with confirmation alert. Duplicate email returns `409`. |
| Login (`LoginPage.tsx`) | `POST /api/v1/auth/login` | `{ email, password }` | `200` `{ accessToken, refreshToken, user }` | **LIVE VERIFIED** | Clears previous `QueryClient` & Messenger state before `setSession`. Invalid creds return `401`. |
| Refresh (`httpClient.ts`, `providers.tsx`) | `POST /api/v1/auth/refresh` | `{ refreshToken }` | `200` `{ accessToken }` | **LIVE VERIFIED** | Single-flight refresh on reload & 401; invalid/revoked returns `401 SESSION_INVALID` and expires session. |
| Logout (`SettingsPage.tsx`) | `POST /api/v1/auth/logout` | `{ refreshToken }` + `Bearer` | `200` `{ message }` | **LIVE VERIFIED** | Revokes DB `Session.revokedAt`, clears `sessionStorage`, Zustand, and `QueryClient`. |
| Forgot / Reset Password | `POST /api/v1/auth/forgot-password`, `/reset-password` | N/A | Backend `TODO` stub | **UNSUPPORTED** | FE returns explicit `501 FEATURE_UNAVAILABLE`; no fake success. |
| Current User & Profile (`ProfileBoundaryPage.tsx`, `SettingsPage.tsx`) | `GET /api/v1/users/me` | `Bearer` | `200` `{ id, email, username, status, profile: { displayName, bio, title } }` | **LIVE VERIFIED** | Hydrates `Profile`, `Settings`, `Dashboard`, and Fox greeting. |
| Update Profile (`SettingsPage.tsx`) | `PATCH /api/v1/users/me` | `{ displayName?, title?, bio? }` | `200` updated `UserProfile` | **LIVE VERIFIED** | `title` & `bio` allow `""`; invalidates `settings/me` & `dashboard/userMe`. |
| Get Settings (`SettingsPage.tsx`) | `GET /api/v1/users/me/settings` | `Bearer` | `200` `{ timezone, language, privacyMode, notificationEnabled }` | **LIVE VERIFIED** | Loaded per-user from PostgreSQL. |
| Update Settings (`SettingsPage.tsx`) | `PATCH /api/v1/users/me/settings` | `{ timezone?, language?, privacyMode?, notificationEnabled? }` | `200` updated `UserSettings` | **LIVE VERIFIED** | Persisted per-user independently across accounts. |
| Avatar Upload | None | N/A | N/A | **UNSUPPORTED** | Visual Fox poster preserved; no DB column added. |
| XP / Level / Coin (Read-Only) | `GET /api/v1/today` / `GET /api/v1/gamification/me` | `Bearer` | `200` `{ totalXp, level, coinBalance }` | **LIVE READ-ONLY** | Displayed read-only on Profile/Dashboard; no spending/inventory logic in INT-02A. |
