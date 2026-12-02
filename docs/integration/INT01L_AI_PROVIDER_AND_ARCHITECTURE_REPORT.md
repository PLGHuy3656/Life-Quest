# INT-01L — AI Provider & Architecture Report

## 1. Server-Side Provider Adapter (`backend/src/modules/ai-plans/aiProviderClient.js`)
- **Supported Providers:**
  - `GEMINI` (default): Google Gemini REST API (`generateContent` with `responseMimeType: "application/json"`, `x-goog-api-key` header). Default model: `gemini-2.0-flash`.
  - `OPENAI`: OpenAI-compatible `/v1/chat/completions` (`response_format: { type: "json_object" }`, `Authorization: Bearer` header). Default model: `gpt-4o-mini`.
- **Server-Side Environment Configuration:**
  - `AI_PROVIDER` (`GEMINI` | `OPENAI`)
  - `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) / `OPENAI_API_KEY`
  - `AI_MODEL`, `AI_TIMEOUT_MS` (clamped `3000..60000ms`, default `25000ms`), `AI_RATE_LIMIT_MAX` (default `10`), `AI_RATE_LIMIT_WINDOW_MS` (default `60000ms`).
- **Reliability Controls:**
  - `AbortController` timeout -> `504 AI_PROVIDER_TIMEOUT`.
  - Bounded retry: max 1 retry on transient 5xx/network failure; zero retry on `429` or `4xx`.
  - Strict JSON parsing & validation -> `502 AI_OUTPUT_INVALID` on malformed JSON, `422 AI_PLAN_VALIDATION_FAILED` on invalid plan structure.

## 2. Honest Runtime Readiness Disclosure
- `GET /api/v1/ai-plans/status` reports `{ configured, provider, model, status: "READY" | "CONFIG_REQUIRED", proofReviewMode: "ADVISORY_DEFERRED", rateLimit }` without exposing any key material.
- **Current Environment Status:** Neither Primary (`D:\Development\LifeQuest_Integration\.env.docker.local`) nor the host machine has `GEMINI_API_KEY` or `OPENAI_API_KEY` configured.
- Therefore, Primary runtime honestly reports `CONFIG_REQUIRED`, and `POST /api/v1/ai-plans` returns `503 AI_PROVIDER_NOT_CONFIGURED` instead of fabricated AI output. Mocked provider contract tests verify full end-to-end generation, validation, error handling, and atomic Apply Plan behavior.
