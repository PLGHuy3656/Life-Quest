# INT-01L — Proof Review Scope Report

## 1. Honest Scope Decision (`ADVISORY_DEFERRED`)
- **Automated AI Vision Proof Review is explicitly DEFERRED (`proofReviewMode: "ADVISORY_DEFERRED"`).**
- **Preserved Authoritative Anti-Cheat Pipeline:** LifeQuest's production proof verification remains strictly deterministic and server-authoritative:
  1. Exact binary **SHA-256** duplicate detection.
  2. Normalized image hash & **perceptual dHash** near-duplicate detection (`Hamming distance <= 5`).
  3. **`ProofConsumption`** ledger preventing cross-task/cross-day/cross-challenge proof reuse.
- **No Unverified AI Vision Claims:** No private proof image bytes are sent to external AI APIs, and AI never overrides deterministic proof rejection rules. Both `/api/v1/ai-plans/status` and `AiStudioPage` clearly disclose this scope to users.
