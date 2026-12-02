# INT-01D — Migration (#14 + #15) & Backup/Restore QA (Isolated)

## 1. Pre-Flight Snapshot
- Directory: `D:\Development\LifeQuest_Backups\INT01D_20261201\` (`SHA256SUMS.txt` verified: `lifequest_uat01_preflight.dump`, `lifequest_primary_media_preflight.tar.gz`, Git diffs).

## 2. Isolated PostgreSQL 18 Verification (`lifequest-int01d-qa-pg`, port `55442`)
1. **Fresh 15-Migration Install (`lifequest_d_fresh`):** Applied all 15 migrations cleanly -> `prisma migrate diff --exit-code` = **`0` (No difference detected)**.
2. **Populated `13 → 14 → 15` Upgrade (`lifequest_d_upgrade`):** Restored `lifequest_uat01_preflight.dump` (13 migrations, 33 users, 31 Media, 14 completed executions, 14 XP/Coin ledgers) -> applied migration #14 (`20261201150000_add_proof_integrity_and_consumption`) & migration #15 (`20261201163000_add_heart_system_and_daily_evaluation`) -> `prisma migrate diff --exit-code` = **`0` (No difference detected)**.
3. **Historical Proof Backfill on Cloned Primary:** `indexedActive: 9`, `indexedHistoricalDuplicates: 3`, `missingFiles: 0`, `errors: 0`.
4. **Coordinated Backup & Restore (`lifequest_d_restore`):** Dumped `lifequest_d_upgrade` (`pg_dump -Fc`) and restored into `lifequest_d_restore`: `users=33`, `hashed_media=12`, `consumptions=12`, `heart_accounts=0` (confirming zero unapproved retroactive Heart initialization!), `xp_tx=14`, `coin_tx=14`.

## 3. Combined Primary Approval Gate (`INT-01C.1` + `INT-01D`)
- **Primary Status:** `lifequest_uat01` remains **100% untouched at 13 migrations**.
- **Proposed Approved Cutover Sequence:**
  1. Take fresh pre-cutover dump of `lifequest_uat01` + `lifequest-primary_media_data`.
  2. Build `lifequest-primary-backend:int01d` image.
  3. Apply migrations #14 & #15 (`npx prisma migrate deploy --config prisma7.config.ts`).
  4. Run `node build/src/scripts/backfillProofIntegrity.js --dry-run` then real run.
  5. Confirm Heart default (`3/3`) and lazy activation-on-access (`activatedAt = now()`, zero retroactive penalty).
  6. Recreate `lifequest-primary-backend-1` and execute Combined Manual UAT.
- **Rollback:** Stop backend, restore `lifequest_uat01_preflight.dump`, restart `lifequest-primary-backend:int01c`.
