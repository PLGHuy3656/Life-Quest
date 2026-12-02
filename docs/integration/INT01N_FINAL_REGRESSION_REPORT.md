# INT-01N — Final Regression Report

**Verified Revision:** `origin/develop` @ `635f7a9ebccee30c6c7cb8cd4505fb051424ea11` (`0` retries)

## 1. Complete Backend Regression (100% Test-File Coverage)
Executed sequentially against fresh disposable PostgreSQL 18 databases (`25/25` canonical migrations):
| Category | Files | Tests Passed | Failed / Skipped / Excluded |
|---|---:|---:|---:|
| Standard Integration (`tests/integration/*.test.mjs`, excl. INT-01E & INT-01L) + Realtime Policy/Validation/Socket (`3` files) | 19 | 42/42 | 0 / 0 / 0 |
| `tests/integration/int01eOutboxNotificationV2.test.mjs` (`OUTBOX_V2_ENABLED=true`) | 1 | 1/1 | 0 / 0 / 0 |
| `tests/integration/int01lAiStudio.test.mjs` | 1 | 4/4 | 0 / 0 / 0 |
| `tests/realtime/int01iAcceptance.test.mjs` (`INT01I_QA=true`, 22 Social Streak + Collab + Challenge + Group Quest + Test-Clock) | 1 | 4/4 | 0 / 0 / 0 |
| `tests/realtime/int01jAcceptance.test.mjs` (`INT01J_QA=true`, Messenger + 10x concurrency + Media ACL + INT-00R.2d revocation `4047ms` + UAT-R1) | 1 | 7/7 | 0 / 0 / 0 |
| **TOTAL BACKEND** | **23/23** | **58/58 PASS** | **0 / 0 / 0** |

- **Backend ESLint (`--max-warnings 0`) & Babel/Prisma Build (`177` files):** PASS.
- **Collaboration Acceptance Closed:** Challenge daily execution (`18` checks) & Group Quest assignment/RBAC (`28` checks) PASS inside `collabCompletenessChallengeAndGroupQuest.test.mjs`.

## 2. Complete Frontend Verification (`0` Retries)
| Gate | Result |
|---|---|
| `npm run typecheck` (`tsc -b --noEmit`) | **PASS (0 errors)** |
| `npm run lint` (`eslint src --max-warnings 0`) | **PASS (0 errors, 0 warnings)** |
| Gate I Mascot Integrity (`npm run assets`) | **32/32 SHA-256 VERIFIED** |
| Production Build (`npm run build`) | **PASS (`2047` modules)** |
| Full Vitest (`npx vitest run`) | **41/41 files, 178/178 tests PASS** |
| Full Playwright Mocked (`npx playwright test --retries=0`) | **47/47 PASS (`30.8s`)** |
| Real Live Gemini E2E (`MERGE05_R1_REAL_GEMINI_E2E_ALL_PASS` on `c1bd980f`, AI code unchanged on `635f7a9e`) | **PASS** (real Vietnamese plan -> edit -> Escape/reopen -> Apply -> reload persistence -> idempotent replay) |
- **Disposable QA Containers:** `lifequest-codex-qa-postgres-1` & `lifequest-int01e-qa-nifi-1` STOPPED cleanly.
