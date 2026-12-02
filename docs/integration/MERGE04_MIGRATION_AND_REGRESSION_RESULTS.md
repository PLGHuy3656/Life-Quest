# MERGE-04 — Migration & Full Combined Regression Results

## Canonical Migration Status
- **Baseline:** 23 canonical migrations (`origin/develop` `1969a264c4adaa8a1fa988f251e447cf56c0bb8b`)
- **Added Migration #24:** `backend/prisma/migrations/20261202200000_int01e_transactional_outbox_notification_v2/migration.sql` (strictly additive; `0` prior migrations edited; `0` schema drift)
- **Primary `prisma migrate status`:** `24 migrations found in prisma/migrations — Database schema is up to date!`

## Automated QA Suite Results (0 Retries)
| Suite | Scope | Result | Retries |
| :--- | :--- | :---: | :---: |
| Backend Lint (`npm run lint`) | Full backend | **PASS (0 warnings)** | 0 |
| Backend Build (`npm run build`) | 172 files | **PASS** | 0 |
| Backend Policy & Socket | 4/4 tests | **PASS** | 0 |
| Backend INT-01I Collaboration/Streak | 4/4 tests | **PASS** | 0 |
| Backend INT-01J Live Feed | 7/7 tests | **PASS** | 0 |
| Backend Integration Suite | 36/36 tests | **PASS** | 0 |
| Backend INT-01E Outbox & V2 (`int01eOutboxNotificationV2.test.mjs`) | 1/1 comprehensive suite | **PASS** | 0 |
| **Total Backend Tests** | **52/52** | **PASS** | **0** |
| Real Apache NiFi 2.13.0 E2E (`infra/nifi/verify_runtime_e2e.py`) | 7/7 processors, live E2E, DLQ (2 files), replay (0 dup), outage stop/start | **`NIFI_RUNTIME_E2E_PASS`** | **0** |
| Frontend Typecheck + Lint + Build | TypeScript, ESLint (0 warnings), Vite prod bundle | **PASS** | 0 |
| Fox Gate I | 32/32 tests | **PASS** | 0 |
| Frontend Vitest Unit/Component | 172/172 tests | **PASS** | 0 |
| Playwright Mocked E2E | 47/47 tests | **PASS** | 0 |
| Playwright Live E2E (`VITE_MESSENGER_LIVE=true`, single clean run) | 31/31 tests (`9.5m`) | **PASS** | 0 |
