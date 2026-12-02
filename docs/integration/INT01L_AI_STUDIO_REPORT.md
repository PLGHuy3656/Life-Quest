# INT-01L — Consolidated AI Studio Report

## 1. Contributor Source Audit & Reuse Decisions
- **Audited Contributor Branch:** `origin/feature/ai-and-smart-engagement` (`6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764`, PR #29).
- **Reused from `develop` (`a63ff55e`):**
  - `AiPlan` Prisma model & `AiPlanStatus` enum (0 schema migrations required).
  - `backend/src/modules/ai-plans/` route/validation structure, upgraded and hardened.
  - `backend/src/modules/recommendations/` (advisory smart engagement using authorized user data only; never mutates XP, Coin, or Heart).
- **Audited & Intentionally Not Activated:**
  - `front-end/src/services/api/aiLocalFallback.ts`: rejected because client-side fake AI output violates LifeQuest's honesty policy.
  - `ai-pipeline/src/engines/proofVerificationService.ts` & `socialProofReviewEngine.ts`: audited and kept **`ADVISORY_DEFERRED`** to preserve LifeQuest's deterministic anti-cheat pipeline (`SHA-256`, normalized hash, perceptual dHash, `ProofConsumption`) and prevent sending private proof image bytes to external LLM providers.

## 2. Server-Side AI Provider Architecture (`backend/src/modules/ai-plans/aiProviderClient.js`)
- Supports **Gemini** (`GEMINI_API_KEY`, default `gemini-2.0-flash`, `responseMimeType: "application/json"`) and **OpenAI-compatible** (`OPENAI_API_KEY`, default `gpt-4o-mini`, `response_format: { type: "json_object" }`).
- **Reliability & Security:** `AbortController` timeout (`AI_TIMEOUT_MS`, default `25s`, `504 AI_PROVIDER_TIMEOUT`), bounded retry (`<= 1` retry on transient 5xx/network only; zero retry on `429`/`4xx`), per-user sliding-window rate limiter (`aiRateLimiter.js`, `10 req / 60s`, `429 AI_RATE_LIMIT_EXCEEDED`), JWT authentication, strict `plan.userId === req.user.id` ownership (`404 PLAN_NOT_FOUND`), backend-only secret storage (zero keys in frontend/logs/git).
- **Honest Runtime Status (`GET /api/v1/ai-plans/status`):** Currently reports **`CONFIG_REQUIRED`** on Primary (`GEMINI_API_KEY` and `OPENAI_API_KEY` are unset in `D:\Development\LifeQuest_Integration\.env.docker.local`). Calling `POST /api/v1/ai-plans` returns honest **`503 AI_PROVIDER_NOT_CONFIGURED`** with zero fabricated AI responses.

## 3. Plan Validation, Preview & Atomic Idempotent Apply Plan
- **Untrusted Output Validation (`aiPlanSchema.js`):** Strictly validates `goal`, `milestones` (`1..8`), `quests` (`<= 10` per milestone, `<= 40` total), `QuestType`, `ScheduleType`, `priority` (`1..3`), and strips/overrides any AI-supplied or client-forged `xpReward`/`coinReward` using authoritative `resolveDefaultTaskRewards(priority)` (`P1=30/15`, `P2=20/10`, `P3=10/5`).
- **Atomic Apply Transaction (`POST /api/v1/ai-plans/:planId/apply` & `/accept`):**
  - Fixed historical HTTP 500 bugs (missing `Goal.startDate`/`dueDate`, invalid `Goal.priority`, non-canonical statuses).
  - Atomic CAS claim (`updateMany` where `status IN ('DRAFT','ACCEPTED') -> 'APPLIED'`) prevents duplicate persistence on retries or concurrent double-clicks (`idempotentReplay: true`, `0` duplicate Goals/Milestones/Quests).
  - Creates `Goal` (`startDate < dueDate`, `ACTIVE`), `Milestone` (`ACTIVE`), `Quest` (`ACTIVE`, authoritative XP/Coin), and `QuestSchedule` (`RECURRING` daily/weekly habits + `ONE_TIME` tasks, `Asia/Ho_Chi_Minh`) so applied plans appear immediately across **Task, Habit, Quest, Calendar, and Today**.
- **Frontend AI Studio (`front-end/src/features/ai-studio/AiStudioPage.tsx`):** Integrated at `/ai-studio` and top navigation with honest `CONFIG_REQUIRED` notice, Vietnamese loading/error/retry states, plan preview, inline editing, and explicit Apply confirmation.

## 4. Targeted QA Results
- **Backend Integration (`backend/tests/integration/int01lAiStudio.test.mjs`):** **4/4 PASS** (honest `503 CONFIG_REQUIRED`; mocked-provider contract errors `502`/`422`/`429`/`504`; generate -> preview -> edit -> cross-user `404` -> atomic idempotent Apply Plan + authoritative XP/Coin; per-user `429` rate limit).
- **Frontend Unit (`front-end/src/features/ai-studio/AiStudioPage.test.tsx`):** **2/2 PASS** (`CONFIG_REQUIRED` banner; preview -> explicit confirmation -> Apply flow).
- **Separation of Test Categories:** Mocked-provider tests are explicitly marked as mocked contract tests; live LLM generation on Primary awaits server-side API key provisioning.
