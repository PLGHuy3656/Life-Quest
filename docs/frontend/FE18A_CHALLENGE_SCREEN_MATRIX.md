# LIFEQUEST — FE-18A: CHALLENGE SCREEN & STATE COVERAGE MATRIX

**Date:** 2026-11-28  
**Baseline:** `fix/FE @ ed0ce02` (READ-ONLY Audit)

---

## 1. Duo & Group Challenge UI Coverage Matrix

| Feature Area | Sub-Feature | Status (`fix/FE`) | Existing Source | Backend API (`LifeQuest_Integration`) |
| :--- | :--- | :--- | :--- | :--- |
| **Duo Challenge / Duo Pair** | Start 1v1 Duo / Select friend | **MISSING** | `FriendDialogs.tsx` (FE-18 preview only) | `POST /api/v1/duos` & `POST /api/v1/challenges` (**EXISTS**) |
| **Duo Challenge** | Define objective, duration, criteria | **MISSING** | — | `createChallenge` (`conditionType`, `conditionConfig`, `startAt`, `endAt`) (**EXISTS**) |
| **Duo Challenge** | Send / Receive / Accept / Decline invite | **MISSING** | `NotificationsPage` (`FE18_PENDING` dialog) | `POST /duos/:id/invitations/:memberId/accept\|reject`, `POST /challenges/:id/accept\|decline` (**EXISTS**) |
| **Duo Challenge** | Active 1v1 comparison & progress | **MOCK** (static card) | `ChatTimeline.tsx` (L192–211) | `GET /challenges/:id/progress`, `GET /challenges/:id/leaderboard` (**EXISTS**) |
| **Duo Challenge** | Win / Lose / Draw result, cancel, expire, history | **MISSING** | — | `GET /challenges?status=COMPLETED\|CANCELLED` (**EXISTS**) |
| **Group Challenge** | Create from Group Chat or Friends Hub | **MISSING** | — | `POST /api/v1/challenges` + `POST /:id/members/:userId/invite` (**EXISTS**) |
| **Group Challenge** | Multiple concurrent challenges per chat group | **MISSING** | — | Supported (Challenges are independent of chat rooms) |
| **Group Challenge** | Join / Leave / Organizer permissions | **MISSING** | — | `POST /:id/join`, `POST /:id/leave`, `PATCH/DELETE /:id` (**EXISTS**) |
| **Group Challenge** | Shared progress, individual contributions, leaderboard | **MISSING** | — | `GET /:id/members`, `GET /:id/leaderboard`, `GET /:id/progress` (**EXISTS**) |
| **Group Challenge** | Archive & Group privacy | **MISSING** | — | `GET /challenges?status=COMPLETED` (**EXISTS**) |
| **Group / Duo Streak** | Not started / Active / At risk / Maintained / Broken / Milestone | **MOCK** (text note only) | `ConversationDetailsPanel.tsx` (L122–132) | Personal `streaks` + Duo `duoJobs.js` (**EXISTS**); Group Streak table (**MISSING**) |

---

## 2. Responsive & Accessibility Static Code Audit (`1440×900` → `375×812`)

*(Note: Static code audit only — no live FE-18C UI exists yet to measure dynamically.)*

| Viewport | Target Layout for FE-18B / FE-18C | Accessibility & Performance Guardrails |
| :--- | :--- | :--- |
| `1440×900`, `1280×800` | `/challenges` 2–3 col grid; `/challenges/:id` 2-col (Progress/Leaderboard left, Streak + Fox V2 card right) | Preserve **Single-WebGL-Context** invariant (hide `FoxCompanionRail` on `/challenges/*` if Detail renders live 3D Fox, or reuse `FoxStage` fallback) |
| `1024×768` | 2-col cards; modal dialogs `max-width: 520px` | Keyboard focus trap + `Escape` + focus restoration |
| `834×1112` (Tablet) | 2-col cards; stacked Detail layout | Horizontal scrollable tab/filter pills, 0 overflow |
| `390×844`, `375×812` (Mobile) | 1-col stack; Create/Invite wizard & actions as **Bottom Sheets** (`border-radius: 22px 22px 0 0` + safe-area) | All buttons/chips/pickers `>= 44px` height; `prefers-reduced-motion` disables pulse/confetti and triggers `FoxEventMap` `reducedMotionSteps` |
