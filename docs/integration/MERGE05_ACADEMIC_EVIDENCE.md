# MERGE-05-R1 — Academic & Engineering Evidence (Chapters 5–7)

## Chapter 5 — Companion-First AI & Mascot Architecture
- **Mascot Runtime (INT-01K):** Event-driven Fox V2 3D GLB runtime (`Three.js` + `@react-three/fiber`, `58` clips, `32/32` Gate I SHA-256 verified) with bounded priority scheduling (`queue <= 8`, `seenIds <= 200`, `Asia/Ho_Chi_Minh` phases) and live Wardrobe cosmetic sync.
- **Companion-Integrated AI Studio (INT-01L + MERGE-05-R1):** Mounted directly inside `FoxCompanionRail` via a portal overlay (`FoxAiStudioOverlay`), preserving underlying workspace state and in-flight drafts without creating a duplicate WebGL context or cluttering top-level navigation.
- **Real LLM Provider & ACID Persistence:** Server-side `aiProviderClient.js` connects to Google Gemini (`gemini-3.5-flash-lite`) with `responseMimeType: "application/json"`, strict schema validation (`aiPlanSchema.js`), server-authoritative `resolveDefaultTaskRewards(priority)`, per-user rate limiting, and atomic CAS-guarded `prisma.$transaction` Apply Plan.

## Chapter 6 — Verification & Live E2E Evidence
- **Real Gemini 3.5 Flash Lite E2E (`MERGE05_R1_REAL_GEMINI_E2E_ALL_PASS`):** Live Vietnamese prompt -> real structured plan (`"Tự tin giao tiếp tiếng Anh công sở cơ bản"`, `4` Chặng, `7` Task/Habit, `7` Calendar schedules) -> inline edit -> Escape/reopen draft preservation -> atomic Apply -> reload persistence -> idempotent replay (`idempotentReplay: true`, `0` duplicates).
- **Automated Regression:** `43/43` Backend tests, `178/178` Vitest (including `25/25` targeted AI Studio + Mascot after R1), `47/47` Playwright Mocked, `32/32` Gate I assets, real NiFi 2.13.0 `group_quest.*` 6-event E2E (`DELIVERED|6`), and `43/43` Private Media SHA-256 preservation.
- **Visual Evidence (`docs/integration/screenshots/merge05/`):** `01_fox_companion_with_ai_entry.png`, `02_fox_ai_studio_overlay.png`, `03_gemini_generated_plan.png`, `04_editable_plan_preview.png`, `05_applied_quest_in_work.png`.

## Chapter 7 — Honest Scope Boundaries
- AI Conversation tab (`Trò chuyện`) is honestly marked unavailable until a dedicated authorized chat contract is approved.
- AI semantic proof review remains `ADVISORY_DEFERRED`; deterministic SHA-256 / perceptual dHash / `ProofConsumption` anti-cheat remains authoritative.
- Mobile prototype remains formally frozen (`INT-01M`, PR #38).
