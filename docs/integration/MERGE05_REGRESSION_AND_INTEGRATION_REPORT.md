# MERGE-05 — Consolidated Regression & Integration Report

## 1. Exact Git Ancestry & Merge Integrity
- **`origin/main` (untouched):** `eebb91325ea724f458979db9f6618cbe275d1d2f`
- **`origin/develop` (MERGE-04, PR #37):** `0963fc316ed1442a918bb3b1a8a30e14bb0c3e99` (normal merge)
- **`origin/develop` (INT-01M Frozen Mobile, PR #38):** `a63ff55e586e97f441e23fe0d2554df9e26761d2` (normal merge of `61d6ae1f`, preserving all 49 `LGH206` commits and frozen APK SHA-256 `d3db41994a0478aed9ad0cf95c95d16a18c3e56e7f7a56ed4ae747073ea46fe5`, 0 conflicts, 0 web/backend files touched)
- **`integration/int01k-mascot-runtime`:** `f1ba63fa00ee87d6d9d7a20530895e97425e3333`
- **`integration/int01l-ai-studio`:** `e90d3bd59f6d5faac5893d15507865610290bb2f`
- **`integration/merge05-mascot-ai` (normal `--no-ff` merge):** `36ec74488e8e390e2278ad4d6adf72d80604b9be` -> fix `c99117b` -> docs `1b1d918` (0 conflicts, no `-X ours`, 0 files touched in `mobile/`).

## 2. Canonical Migration State
- **25/25 canonical migrations** preserved byte-identically (`Database schema is up to date!`, `0` drift). Zero unnecessary migrations added for INT-01K or INT-01L.

## 3. Consolidated Regression Evidence (`0` Retries)
| Layer / Suite | Result |
|---|---|
| Backend ESLint (`--max-warnings 0`) & Babel/Prisma Build (`177` files) | **PASS** |
| Backend Standard Integration / Policy / Socket (`16` files, incl. Challenge 18 checks & Group Quest RBAC 28 checks) | **38/38 PASS** |
| Backend INT-01E Transactional Outbox & Notification V2 (`OUTBOX_V2_ENABLED=true`) | **1/1 PASS** |
| Backend INT-01L AI Studio (`int01lAiStudio.test.mjs`) | **4/4 PASS** |
| Real Apache NiFi 2.13.0 `group_quest.*` 6-event E2E (`verify_nifi_group_quest_6events.py`) | **PASS (`OUTBOX_SUMMARY: DELIVERED\|6`)** |
| Primary Apache NiFi 2.13.0 Runtime (`https://127.0.0.1:45580`) | **HEALTHY (`7/7` processors `RUNNING`, `0` DLQ)** |
| Frontend `typecheck` + `lint` (`--max-warnings 0`) + `build` | **PASS** |
| Fox V2 Gate I SHA-256 Asset Integrity (`npm run assets`) | **32/32 VERIFIED** |
| Frontend Vitest (`npx vitest run`) | **41/41 files, 178/178 tests PASS** |
| Playwright Mocked (`npx playwright test --retries=0`) | **47/47 PASS (`27.8s`)** |
| Frozen Mobile Source Integrity (`git diff a63ff55e..HEAD -- mobile/`) | **0 files modified** |
| Disposable QA Containers (`lifequest-codex-qa-postgres-1`, `lifequest-int01e-qa-nifi-1`) | **STOPPED** |

## 4. Technical Limitations (Disclosed Honestly)
1. **AI Provider Key (`CONFIG_REQUIRED`):** No live `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured on Primary `.env.docker.local`; live LLM generation awaits server key configuration (mocked contract tests verify full pipeline).
2. **Mascot Asset Format:** Production Fox V2 uses **Three.js + `@react-three/fiber` 3D GLB** (`58` clips, `32` Gate I assets); zero `.riv` / Rive files exist in repo, and `D:\Development\LifeQuest_Assets\Mascot\LifeQuest_Fox_V2` is not present on disk.
3. **AI Proof Review:** Explicitly **`ADVISORY_DEFERRED`**; deterministic anti-cheat (`SHA-256`, perceptual dHash, `ProofConsumption`) remains authoritative.
