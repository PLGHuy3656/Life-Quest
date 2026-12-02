# INT-01C.1 — Contributor Proof & Media Source Audit

## 1. Audited Remote Branches & Verified SHAs
| Branch | Verified Remote SHA | Author / Key Files | Findings | Integration Decision |
| --- | --- | --- | --- | --- |
| `origin/be_api_social` | `632a0343ae570e856f6fe8c60bb050a5c829e630` | `VKhamNguyen` (`ebf137bb65fd8883a53e392f5a04ce0ac323f022`, `7cdcc43512e417b2e5a262852233359d76f67534`) | `ai-pipeline/src/engines/proofVerificationService.ts` implements an **in-memory** `Map<userId, Map<sha256, questId>>` (`computeImageSha256`, `checkDuplicateHash`, `rememberVerifiedHash`) over base64 strings; `socialProofReviewEngine.ts` implements community peer-review XP/streak penalties; `backend/src/modules/media/*` has local/cloud storage without hash/duplicate fields. | **Concept reused with attribution** in `proofIntegrityService.js` (upgraded to persistent PostgreSQL `ProofConsumption`, raw + normalized SHA-256, DCT-64 pHash, and transactional locks). `socialProofReviewEngine.ts` and Gemini AI verification **deferred** to AI/Social checkpoint. |
| `origin/feat/duo-social-audio` | `35f0210aabdbdbec1d8a2a1deb5de128ee1fa8b6` | `VKhamNguyen` (`ebf137bb...`) | Same `proofVerificationService.ts` & `socialProofReviewEngine.ts`, plus Duo Coin Wager and Audio. | **NOT merged.** Duo Coin Wager and Audio remain outside approved non-wagering scope. |
| `origin/feature/ai-and-smart-engagement` | `6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764` | `VKhamNguyen` (`ebf137bb...`) | Same `proofVerificationService.ts` & `socialProofReviewEngine.ts`. | **Concept reused with attribution**; AI/Gemini features not activated. |
| `origin/api_fe_be` | `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` | `Huynh Van Kha` | `backend/src/modules/proofs/*` & `20261130120000_add_social_post_media`. No checksum, hash, or duplicate logic. | Reference only; not merged. |
| `origin/feature/streaks-duos-challenges` | `2f783858e5f59b12017f45d94e1c57e13cc6753f` | Contributor branch | No media/proof hashing logic. | Reference only. |

## 2. Distinction of Code Provenance
- **Original contributor code:** Retained intact on remote branches (no rewrite/squash/rebase).
- **Adapted contributor pattern:** Per-user SHA-256 anti-duplicate concept from `VKhamNguyen` (`ebf137bb65fd8883a53e392f5a04ce0ac323f022`), building on `LOCAL_PRIVATE_V1` adapter adapted from `7cdcc43512e417b2e5a262852233359d76f67534`.
- **Newly implemented integration code:** `ProofConsumption` Prisma model + canonical migration `20261201150000_add_proof_integrity_and_consumption`, `proofIntegrityService.js` (`SHA-256` + `PHASH_DCT_64_V1`), `backfillProofIntegrity.js`, completion-boundary guards, and Frontend warning/error UI in `ProofPhotoForm.tsx` / `TaskDetailPage.tsx` / `HabitsPage.tsx`.
- **Git ancestry note:** Source-level reuse/adaptation is **not** merged Git ancestry; original contributor branches remain preserved for future `MERGE-02`.
