# INT-01C.1 — Photo Proof Integrity Architecture

## 1. Scope & Objective
Enforce authoritative server-side duplicate photo proof protection across:
- Standalone Tasks (`Quest`)
- Quest / Epic (Chặng) child Tasks (`Goal -> Milestone -> Quest`)
- Recurring Habit occurrences (`Quest` + `QuestSchedule(RECURRING)`)

while preserving the approved LifeQuest Warm Companion UI (INT-01C.V.1), existing Docker Named Volume storage (`lifequest-primary_media_data:/app/storage/media`), and non-proof media workflows (Avatars, future Social, Messenger, Albums).

## 2. Architecture Summary
- **Storage (Unchanged per Owner Decision):**
  - Primary Docker project: `lifequest-primary`
  - PostgreSQL 18 volume: `lifequest-uat01_uat01_pgdata` (`lifequest_uat01`)
  - Media volume: `lifequest-primary_media_data` mounted at `/app/storage/media` (`LOCAL_PRIVATE_V1`)
  - Zero new containers, zero external cloud/Redis/MinIO dependencies.
- **Hashing & Similarity (`backend/src/modules/media/proofIntegrityService.js`):**
  - **Exact Duplicate:** Server-side `SHA-256` (`node:crypto`) over validated raw upload bytes (`contentSha256`) AND normalized JPEG bytes (`normalizedSha256`).
  - **Perceptual Similarity:** Deterministic 64-bit 2D DCT perceptual hash (`PHASH_DCT_64_V1`) computed with existing `sharp@0.35.6` on EXIF-auto-oriented, flattened `32×32` grayscale luminance pixels, compared via 64-bit Hamming distance (`<= 10` default threshold, bounded scan of latest 500 user consumptions).
- **Authoritative Consumption Boundary (`ProofConsumption` table):**
  - Uploading a photo provides early exact-duplicate rejection (`409 PROOF_DUPLICATE_EXACT`) and advisory similarity feedback (`SIMILAR_PROOF`), but does **not** consume the proof.
  - Proof consumption is atomically committed **only** at `POST /api/v1/executions/:executionId/complete` inside the same PostgreSQL transaction as `completeExecutionAtomically`, `Quest.completedAt`, `XpTransaction`, `CoinTransaction`, `UserGamification`, and `Streak`.
  - Concurrency protected by deterministic advisory locks (`proof_user:<userId>` -> `quest_exec:<questId>`) AND database-level `UNIQUE (userId, uniqueScopeKey)` / `UNIQUE (userId, normalizedUniqueKey)` constraints on `ProofConsumption`.

## 3. Lifecycle Separation
1. Browser file selection -> client-only preview (non-authoritative).
2. `PUT /api/v1/media/executions/:executionId/proof` -> byte validation -> `SHA-256` + `PHASH_DCT_64_V1` -> early exact-duplicate block (`409`) or persist `Media` + `QuestProof` (`PRIVATE`) with `integrity` payload (`VALID_PROOF` or `SIMILAR_PROOF`).
3. Unconsumed proof on `IN_PROGRESS` execution can be replaced (previous `QuestProof` soft-deleted) or abandoned without blocking future use.
4. `POST /api/v1/executions/:executionId/complete` -> authoritative duplicate check -> `SIMILAR_PROOF` requires explicit `acknowledgeSimilarProof: true` (never bypasses `EXACT_DUPLICATE`) -> atomic completion + `ProofConsumption` + rewards + streak.
5. Soft-deleting/archiving a completed `Quest` retains `ProofConsumption` (`ON DELETE RESTRICT`), preventing reward-farming by deleting old tasks.
