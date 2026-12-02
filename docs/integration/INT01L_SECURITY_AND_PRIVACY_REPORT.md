# INT-01L — Security & Privacy Report

## 1. Authentication, Ownership & Cross-User Isolation
- Every `/api/v1/ai-plans*` endpoint requires JWT authentication (`authenticate` middleware).
- All plan reads, edits, regenerations, applies, and rejections verify `plan.userId === req.user.id`; unauthorized access returns `404 PLAN_NOT_FOUND` (no existence oracle).

## 2. Rate Limiting & Abuse Protection
- `aiRateLimiter` (`backend/src/modules/ai-plans/aiRateLimiter.js`) enforces a per-user sliding window (`10 requests / 60s` default) on `POST /api/v1/ai-plans` and `POST /api/v1/ai-plans/:planId/regenerate`, returning `429 AI_RATE_LIMIT_EXCEEDED`.
- Input prompts are length-bounded (`3..2000` chars) and feedback is bounded (`<= 1000` chars) via Joi validation.

## 3. Secret Hygiene & Data Privacy
- API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`) live strictly in server-side environment variables and are never serialized into responses, logs, or frontend bundles.
- **Private Media Boundary:** Private user proof photos, album media, and binary files are **never** accepted by or transmitted through `ai-plans` endpoints to any external LLM provider.
