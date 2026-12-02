# INT-01C.1 — Historical Proof Backfill Report

## 1. Implementation
- Script: `backend/src/scripts/backfillProofIntegrity.js` (`runProofIntegrityBackfill(prisma, { dryRun })`).
- Reads `QuestExecution` (`status = 'COMPLETED'`) joined with `QuestProof` + `Media` in chronological order (`completedAt ASC, createdAt ASC`).
- Reads actual local files via `readStoredPhoto(media, true)` (no fabricated hashes for missing files).
- Preserves original image bytes, `storageKey`, `Media.id`, `QuestExecution`, `XpTransaction`, `CoinTransaction`, and `Streak`.
- First historical occurrence per `(userId, hash)` is indexed with `isHistoricalDuplicate = false` (`uniqueScopeKey` populated) to **block future reuse**. Subsequent historical duplicates are indexed with `isHistoricalDuplicate = true` and `NULL` unique keys so historical data never breaks unique constraints.

## 2. Isolated QA Results (Cloned from `lifequest_uat01` + `lifequest-primary_media_data`)
Tested on isolated PostgreSQL 18 DB `lifequest_upgrade_qa` (restored from `D:\Development\LifeQuest_Backups\INT01C1_20261201\lifequest_uat01_preflight.dump`) + extracted media archive (`lifequest_primary_media_preflight.tar.gz`):

| Metric | Real Run #1 | Idempotent Re-run #2 |
| --- | --- | --- |
| `totalCompletedExecutionsWithProofs` | `12` *(2 older pre-INT-00R.2c completions had no photo and were preserved untouched)* | `12` |
| `alreadyIndexed` | `0` | `12` |
| `indexedActive` (active future-reuse guards) | **`9`** | `0` |
| `indexedHistoricalDuplicates` (preserved) | **`3`** | `0` |
| `missingFiles` | `0` | `0` |
| `errors` | `0` | `0` |

## 3. Primary Execution Gate
**NOT YET EXECUTED ON PRIMARY (`lifequest_uat01`).** Per Section 16, 17, and 28, applying the 14th migration and running `backfillProofIntegrity.js` against persistent Primary requires explicit owner approval at the Migration/Backfill Approval Gate.
