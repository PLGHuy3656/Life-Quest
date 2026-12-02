# Final Academic Evidence (Chapters 5–7)

- **Authoritative Release Revision:** `635f7a9ebccee30c6c7cb8cd4505fb051424ea11` (promoted from `develop` to `main` via normal PR merge).
- **Architecture & Technology Stack:** React 18 + Vite 5 + TypeScript + Zustand + TanStack Query + Three.js (`three@0.170.0`) / `@react-three/fiber` (Desktop Web); Node.js 24 + Express + Prisma 7 (`@prisma/adapter-pg`) + PostgreSQL 18 + Socket.IO (Backend); Apache NiFi 2.13.0 (Transactional Outbox -> Notification V2 event pipeline); Google Gemini `gemini-3.5-flash-lite` (server-side structured AI planning); Capacitor Android prototype (frozen `mobile/`).
- **Complete Verification Evidence (`0` Retries):**
  - Backend: **23/23 files, 58/58 tests PASS** (`0` fail, `0` skip, `0` excluded) on PostgreSQL 18 (`25/25` migrations), covering Auth, Sessions, Tasks, Habits, Quests, Calendar, Proofs/Anti-Cheat, Gamification, Heart Recovery, Social, Messenger (10x concurrency + `4047ms` passive revocation), Social Streak (22 scenarios), Challenge Daily (18 checks), Group Quest RBAC (28 checks), Albums/Moments, Shop/Wardrobe/Achievements, Outbox/Notification V2, and AI Studio.
  - Frontend: `typecheck` + `lint` + `build` PASS; Gate I Mascot **32/32 SHA-256**; Vitest **41/41 files, 178/178 tests PASS**; Playwright Mocked **47/47 PASS (`30.8s`)**.
  - Live E2E: Apache NiFi `group_quest.*` 6-event E2E (`DELIVERED|6`) + Live Gemini 3.5 Flash Lite E2E (`MERGE05_R1_REAL_GEMINI_E2E_ALL_PASS`) + 5 verified UI screenshots in `docs/integration/screenshots/merge05/`.
  - Backup & Restore: `FINAL_RELEASE_PRE_CUTOVER` (`447` TOC lines) restored cleanly into isolated disposable PostgreSQL DB (`0` errors).
