# MERGE-05 — Migration & Regression Results

## 1. Canonical Migration State
- **Total Canonical Migrations:** **25** (zero new migrations required for INT-01K or INT-01L; `AiPlan` model already existed in schema).
- **Primary Schema Status (`npx prisma migrate status`):** `Database schema is up to date!` (`0` drift).

## 2. Combined Regression Results (`0` Retries)
| Suite | Scope | Result |
|---|---|---|
| Backend ESLint (`npm run lint`) | `backend/src` (`--max-warnings 0`) | **PASS (0 errors, 0 warnings)** |
| Backend Babel Build (`npm run build`) | Prisma generate + 177 files compiled | **PASS** |
| Backend Standard Integration/Policy/Socket (`16` files) | Auth, Tasks, Habits, Quests, Calendar, Proofs, Hearts, Social, Messenger, Collab Completeness, Albums, Shop, Wardrobe, Achievements | **38/38 PASS (0 failures)** |
| Backend INT-01E Outbox & Notification V2 | `int01eOutboxNotificationV2.test.mjs` (`OUTBOX_V2_ENABLED=true`) | **1/1 PASS** |
| Backend INT-01L AI Studio (`int01lAiStudio.test.mjs`) | Honest `CONFIG_REQUIRED` (503), provider errors (502/422/429/504), schema validation, cross-user isolation, atomic idempotent Apply Plan + authoritative XP/Coin, rate limiter | **4/4 PASS** |
| **Total Backend Automated Tests** | All suites on disposable QA PostgreSQL (25 migrations) | **43/43 PASS (0 failures)** |
| Frontend Typecheck (`npm run typecheck`) | `tsc -b --noEmit` | **PASS (0 errors)** |
| Frontend ESLint (`npm run lint`) | `eslint src --max-warnings 0` | **PASS (0 errors, 0 warnings)** |
| Gate I Mascot Asset Integrity (`npm run assets`) | `GATE_I_FINAL_SHA256SUMS.txt` | **32/32 SHA-256 VERIFIED** |
| Frontend Production Build (`npm run build`) | Vite bundle | **PASS** |
| Frontend Vitest (`npx vitest run`) | All 41 test files (including `mascotRuntimeCoordinator.test.ts` + `AiStudioPage.test.tsx`) | **41/41 files, 178/178 tests PASS** |
| Playwright Mocked E2E (`npx playwright test --retries=0`) | All E2E specs + responsive matrix | **47/47 PASS (27.8s, 0 retries)** |
| QA Containers Cleanup | `lifequest-codex-qa-postgres-1`, `lifequest-int01e-qa-nifi-1` | **STOPPED** |
