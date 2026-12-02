# INT-01L — AI Studio QA Report

## 1. Automated Verification Summary
- **Backend Integration Suite (`backend/tests/integration/int01lAiStudio.test.mjs`) against QA PostgreSQL (25 migrations):**
  - Honest `CONFIG_REQUIRED` status and `503 AI_PROVIDER_NOT_CONFIGURED` when no real key is set (zero fake output): **PASS**.
  - Provider failure contracts (`502 AI_OUTPUT_INVALID` malformed JSON, `422 AI_PLAN_VALIDATION_FAILED` invalid schema, `429 AI_PROVIDER_RATE_LIMITED`, `504 AI_PROVIDER_TIMEOUT`): **PASS**.
  - Generate -> Preview -> Inline Edit -> Cross-user isolation (`404`) -> Atomic Idempotent Apply Plan (`Goal` + `Milestone` + `Quest` + `QuestSchedule` + authoritative `resolveDefaultTaskRewards` stripping forged XP/Coin + `idempotentReplay: true` with 0 duplicates + `409 PLAN_ALREADY_APPLIED` guard): **PASS**.
  - Per-user sliding-window rate limiter (`429 AI_RATE_LIMIT_EXCEEDED`): **PASS**.
- **Frontend Unit Suite (`front-end/src/features/ai-studio/AiStudioPage.test.tsx`):**
  - Honest `CONFIG_REQUIRED` notice rendering: **PASS**.
  - Plan generation preview, explicit Apply confirmation dialog, and Apply API invocation: **PASS**.
- **Frontend Typecheck & Lint:** PASS (0 errors, 0 warnings).

## 2. Separation of Mocked Contract Tests vs Real Provider Status
- Mocked provider contract tests use `setAiProviderExecutorForTests()` strictly inside `node:test` integration tests to validate JSON parsing, schema enforcement, error handling, and atomic Apply Plan.
- Real live LLM generation on Primary requires setting `GEMINI_API_KEY` or `OPENAI_API_KEY` in `D:\Development\LifeQuest_Integration\.env.docker.local` and restarting the backend container.
