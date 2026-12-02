# MERGE-05 — Academic & Engineering Evidence (Chapters 5–7)

## Chapter 5 — System Implementation & Integration Architecture
- **Event-Driven Companion Layer (INT-01K):** `MascotEventAdapter` + `MascotRuntimeCoordinator` decouple domain modules (Gamification, Notification V2, Wardrobe, Today API) from the Three.js 3D Fox V2 rig (`58` verified clips, `32` SHA-256 pinned Gate I assets). Bounded priority scheduling (`queue <= 8`, `seenIds <= 200`, `900ms` cooldown, `Asia/Ho_Chi_Minh` session phases) prevents animation thrashing and guarantees fault isolation via `CanvasErrorBoundary`.
- **Untrusted LLM Containment & ACID Persistence (INT-01L):** Server-side `aiProviderClient.js` isolates external LLM credentials, timeouts, and rate limits (`aiRateLimiter.js`). `aiPlanSchema.js` enforces strict structural bounds and recomputes XP/Coin exclusively via `resolveDefaultTaskRewards(priority)`. `acceptAiPlan` uses a single PostgreSQL transaction with CAS idempotency (`status IN ('DRAFT','ACCEPTED') -> 'APPLIED'`) to materialize `Goal -> Milestone -> Quest -> QuestSchedule` without partial writes or duplicate records.
- **Production Event Pipeline (MERGE-04):** Transactional Outbox + Outbox Publisher + Apache NiFi 2.13.0 (`7/7` processors `RUNNING`) + Notification V2 internal delivery with service-token authentication and Nginx `403` external isolation.

## Chapter 6 — Verification, Regression & Integrity Results
- **Automated Regression (`0` retries):** `43/43` Backend integration/policy/socket tests (PostgreSQL 18, `25/25` migrations), `178/178` Frontend Vitest unit tests, `47/47` Playwright Mocked E2E tests, `32/32` Gate I SHA-256 mascot assets, and real NiFi 2.13.0 6-event `group_quest.*` E2E (`DELIVERED|6`).
- **Deployment & Data Preservation:** Verified pre-cutover backup (`lifequest_uat01_pre_cutover.dump`, `447` TOC lines via `pg_restore -l`) and byte-identical Private Media integrity (`43/43` files, `0` SHA-256 diffs pre vs post cutover).

## Chapter 7 — Honest Scope Boundaries & Limitations
- **Mobile Prototype:** Formally frozen (`INT-01M`, PR #38, `49` preserved `LGH206` commits, APK SHA-256 verified) as a UI prototype while Desktop Web serves as the production platform.
- **AI Credentials & Proof Review:** Live LLM generation honestly reports `CONFIG_REQUIRED` until an operator supplies `GEMINI_API_KEY`/`OPENAI_API_KEY`; AI visual proof review remains `ADVISORY_DEFERRED` so deterministic cryptographic/perceptual anti-cheat controls remain authoritative.
