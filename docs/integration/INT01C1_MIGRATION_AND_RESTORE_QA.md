# INT-01C.1 — Migration, Backfill & Restore QA (Isolated Verification)

## 1. Pre-Flight Recovery Snapshot (Primary Untouched)
- Directory: `D:\Development\LifeQuest_Backups\INT01C1_20261201\`
- Contents (all SHA-256 verified in `SHA256SUMS.txt`):
  - `lifequest_uat01_preflight.dump` (binary `pg_dump -Fc` via `docker cp`)
  - `lifequest_primary_media_preflight.tar.gz` (282,480 bytes)
  - `git_head.txt`, `git_status.txt`, `git_diff_staged.patch`, `git_diff_unstaged.patch`

## 2. Isolated PostgreSQL 18 Migration & Drift QA
Tested on disposable container `lifequest-int01c1-qa-pg` (`postgres:18`, port `55441`):
1. **Fresh Install (`lifequest_fresh_qa`):** Applied all **14 migrations** (`20261030210412_create_user` .. `20261201150000_add_proof_integrity_and_consumption`). `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` -> **`No difference detected` (exit `0`, schema drift = `0`)**.
2. **Populated 13 -> 14 Upgrade (`lifequest_upgrade_qa`):** Restored `lifequest_uat01_preflight.dump` (33 users, 31 Media, 12 QuestProof, 14 completed executions, 14 XP/Coin ledgers), applied ONLY the 14th migration (`20261201150000_add_proof_integrity_and_consumption`), verified drift -> **`No difference detected` (exit `0`)**.
3. **Historical Backfill on Cloned Primary Data:**
   - Run #1: `totalCompletedExecutionsWithProofs: 12`, `indexedActive: 9`, `indexedHistoricalDuplicates: 3`, `missingFiles: 0`, `errors: 0`.
   - Run #2 (Idempotency): `alreadyIndexed: 12`, `indexedActive: 0`, `indexedHistoricalDuplicates: 0`, `errors: 0`.
4. **Coordinated Backup & Restore (`lifequest_restore_qa`):** Dumped `lifequest_upgrade_qa` (`pg_dump -Fc`), restored into fresh `lifequest_restore_qa`, verified exact row preservation: `users=33`, `media=31`, `media_hashed=12`, `completed_execs=14`, `consumptions=12` (`9` active guards + `3` historical duplicates), `xp_tx=14`, `coin_tx=14`.

## 3. Primary Migration & Backfill Approval Gate
- **Status:** **HOLDING AT APPROVAL GATE** (per Sections 16, 17, 28).
- Primary (`lifequest_uat01` on `lifequest-primary`) still runs the unmodified 13-migration baseline (`lifequest-primary-backend:int01c`).
- **Proposed Approved Cutover Sequence:**
  1. Take fresh pre-cutover `pg_dump -Fc` + `lifequest-primary_media_data` tar snapshot.
  2. Build `lifequest-primary-backend:int01c1` image.
  3. Apply 14th migration (`npx prisma migrate deploy --config prisma7.config.ts`) to `lifequest_uat01`.
  4. Run `node build/src/scripts/backfillProofIntegrity.js --dry-run` then real run inside container.
  5. Recreate `lifequest-primary-backend-1` with new image; verify health, drift = 0, and manual UAT.
- **Rollback Procedure:** Stop `lifequest-primary-backend-1`, restore `lifequest_uat01_preflight.dump` into `lifequest_uat01`, restore `lifequest_primary_media_preflight.tar.gz` if needed, and restart `lifequest-primary-backend:int01c`.
