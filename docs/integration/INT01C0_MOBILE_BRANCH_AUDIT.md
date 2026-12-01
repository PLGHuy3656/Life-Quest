# INT-01C.0 — Mobile Branch Read-Only Audit & Integration Strategy

**Date:** 2026-11-26  
**Audited Branch:** `origin/feature/mobile-ui`  
**Verified HEAD SHA:** `d4e2f137befc291abf947bbcd6944fb4a347b745` (`2026-11-26 09:45:29 +0700`, author `LGH206`)  
**Merge-base with `origin/main`:** `eebb913` (`0` behind `main`, `1` commit ahead of `main`; `12` behind / `24` ahead of `origin/develop`; `7` behind / `2` ahead of `origin/fix/FE`).  
**Verdict:** **DO NOT INTEGRATE YET — KEEP INDEPENDENT (Recommend Strategy B: Prioritize Frontend Live API Integration First)**

---

## 1. Executive Summary

- `origin/feature/mobile-ui` (`d4e2f13`) is **NOT a native React Native / Expo / Flutter app** — it is a standalone **React 18 + Vite 5 + TypeScript Mobile-Viewport Web Prototype** (`mobile/`, running on Vite port `3001` with a simulated iPhone frame & Dynamic Island UI).
- It contains **24 files** (`23` under `mobile/` + `1` root `.gitignore`), **zero** Backend/Frontend/Mascot/Prisma changes, **zero** HTTP/API calls (`fetch`/`axios`), **zero** Auth/Notifications/Devices/Social/Messenger integration, and **zero** automated tests or lint scripts.
- Because the Mobile branch is an early UI-only prototype with 100% hardcoded in-memory mock data (`mobile/src/store/questStore.tsx`), integrating it now provides no end-to-end product value and introduces a root `.gitignore` conflict plus duplicate React/Vite maintenance. **Strategy B** (stabilize & wire Frontend Live API integration first while keeping Mobile independent until its real native/API architecture is decided) is strongly recommended.

---

## 2. Commit Inventory & File Scope

| SHA | Date | Author | Subject | Files |
| --- | --- | --- | --- | --- |
| `d4e2f13` | 2026-11-26 | LGH206 | `feat(mobile): implement gamified mobile UI for LifeQuest` | `23` files under `mobile/` + `1` root `.gitignore` |

- **Mobile-only changes:** 23 files under `mobile/` (`package.json`, `vite.config.ts`, `index.html`, `src/App.tsx`, 5 screens, 5 components, `questStore.tsx`, CSS, types).
- **Shared Backend / Prisma / Frontend / Mascot changes:** **0 files**.
- **Conflicting file if merged into `integration/full-stack-sync`:** **Root `.gitignore`** (added independently on both `origin/fix/FE` and `origin/feature/mobile-ui`).

---

## 3. Technical Stack & Compatibility Matrix

| Dimension | Actual Finding on `origin/feature/mobile-ui` | Backend / Integration Compatibility |
| --- | --- | --- |
| **Framework & Runtime** | React `18.3.1`, Vite `5.4.11`, TypeScript `5.6.3`, `lucide-react`, `canvas-confetti` (Web browser app, NOT React Native/Expo/Flutter). | Runs in browser on `http://localhost:3001` (`server.host: true`). |
| **Screens Implemented (5)** | `HomeScreen`, `QuestsScreen`, `FocusScreen`, `WardrobeScreen`, `ProfileScreen` + `NewQuestModal`. | Local React state tab switcher (`currentTab`), no router. |
| **Authentication** | **NONE** (hardcoded `INITIAL_PLAYER` `'adventurer'`). | **Not connected** to `/api/v1/auth/*`. |
| **API Client / Env Config** | **NONE** (zero `fetch`/`axios`, zero `.env.example`, no Vite `/api` proxy). | **0% Backend integration**. |
| **Mock vs Live Data** | **100% MOCK ONLY** (`mobile/src/store/questStore.tsx` in-memory context). | Types (`Difficulty`, `QuestCategory`, RPG `str/int/dis/cha` stats) do **not** match Backend `schema.prisma` (`QuestType`, `Goal/Milestone/Quest`). |
| **Fox V2 Mascot** | **NOT USED** — `FoxCompanionCard.tsx` uses emoji/styled CSS card (`avatar: '🦊'`, `Kitsu`), zero Three.js / Gate I GLB assets. | Divergent from approved Fox V2 3D Gate I assets. |
| **Notifications & Devices** | **NOT IMPLEMENTED**. | Not connected to `/api/v1/notifications` or `/api/v1/devices`. |
| **Social & Messenger** | **NOT IMPLEMENTED**. | Not connected to `/api/v1/friends`, `/feed`, `/posts`. |
| **Build & Test Config** | `scripts`: `dev`, `build`, `preview` only — **no `lint`, no `test`, no `typecheck`**. | Fails team quality gate standards until tooling is added. |

---

## 4. Mobile Connectivity Assessment (Against `127.0.0.1:3000` Docker Backend)

Because `mobile/` is currently a **Vite web app** (`port: 3001`) and Backend is safely bound to **`127.0.0.1:3000`** (no LAN exposure, no PostgreSQL exposure, no Windows Firewall openings):

1. **Desktop browser preview (current stack):** Add a Vite dev proxy (`/api -> http://127.0.0.1:3000`) in `mobile/vite.config.ts` — identical to `front-end/vite.config.ts` (zero Docker or CORS changes required!).
2. **Android Emulator (if opened in emulator browser or future React Native/Capacitor wrapper):**
   - Preferred safe method (keeps `127.0.0.1:3000` untouched): `adb reverse tcp:3000 tcp:3000` (and `adb reverse tcp:3001 tcp:3001`) so the emulator accesses `http://127.0.0.1:3000` cleanly over ADB loopback!
   - Note: `10.0.2.2:3000` only works when host binds to `0.0.0.0` or gateway interface; `adb reverse` works cleanly **without** weakening `127.0.0.1` binding!
3. **Physical Android device (USB):** `adb reverse tcp:3000 tcp:3000` over USB debugging — zero firewall changes, zero LAN exposure!
4. **iOS Simulator (macOS):** Shares host `127.0.0.1:3000` loopback directly.
5. **Physical iOS device:** Use an authenticated local tunnel or dedicated dev staging URL only when needed — never expose local PostgreSQL or open unauthenticated Windows firewall ports.

---

## 5. Recommended Next Integration Order

| Option | Assessment |
| --- | --- |
| **A. Integrate Mobile before FE Live API** | **Not recommended:** Mobile is a 100% mock web prototype with incompatible types, no auth, no tests, and a `.gitignore` conflict. |
| **B. Frontend Live API Integration First, Keep Mobile Independent (RECOMMENDED)** | **Best fit:** Web Frontend (`front-end/`) already has `httpClient.ts`, `authApi.ts`, `goalsApi.ts`, `milestonesApi.ts`, `questsApi.ts`, `schedulesApi.ts`, `todayApi.ts`, `usersApi.ts`, Vite proxy, 106 Vitest tests, 33 Playwright E2E tests, and approved Fox V2 Gate I. Connecting `front-end/` live to the Dockerized Backend unlocks full-stack value immediately without touching Mobile team's branch. |
| **C. Parallel Shared Contract + Both Clients** | Premature until Mobile team confirms whether `mobile/` stays a PWA/Capacitor web app or migrates to React Native/Expo. |

---

## 6. Proposed Next Checkpoint (`INT-02A` — Pending Project-Owner Approval)

1. **Optional Git Hygiene Gate:** Approve a local checkpoint commit on `integration/full-stack-sync` (freezing verified INT-01A through INT-01B.2) before starting live FE-to-BE feature wiring.
2. **INT-02A Scope (Web Frontend ↔ Dockerized Backend Live Integration):**
   - Run live E2E verification of existing wired FE flows against `lifequest-int01a2` Docker Backend (`Auth`, `Profile/Settings`, `Goals/Milestones/Quests`, `Calendar/Today`).
   - Incrementally wire newly available Backend modules into FE (`Notifications` inbox + `/devices`, `Friends` & `Social Feed`, `Rewards/Inventory` for Wardrobe) without breaking approved UI/Fox V2.
- **Acceptance Criteria:** Real browser login/register/refresh/logout against Docker Backend; live CRUD persistence across reload; zero Fox V2 Gate I checksum regressions; 5/5 FE quality gates passing.
- **Stop Conditions:** Any unapproved UI layout regression, Fox V2 Gate I checksum failure, Auth/CORS failure, or unauthorized Git publication.

---

## 7. Local-Only Compliance Confirmation

- **No commit, no push, no PR, no new merge, no Mobile dependencies installed, no Mobile code ported, no Docker/FE/Mascot/original-repo modifications.**
