# MERGE-04A Primary Cutover Report

**Primary Workspace:** `D:\Development\LifeQuest_Integration`  
**Database:** `lifequest_uat01` (`postgres:18`, user `uat01`)  
**Runtime URLs:** Web `http://127.0.0.1:45531` · API `http://127.0.0.1:45532/api/v1/health` · pgAdmin `http://127.0.0.1:45535/login`

## 1. Pre-Cutover Backup (`D:\Development\LifeQuest_Backups\MERGE04A_PRIMARY_PRE_CUTOVER`)

| Artifact | Verification |
| :--- | :--- |
| `lifequest_uat01_pre_merge04a.dump` | `198,660` bytes; `pg_restore -l` verified `397` TOC lines |
| `media_pre_merge04a.tar.gz` + `media_sha256_pre_merge04a.txt` | `43/43` Media files archived & SHA-256 checksummed |
| `frontend_dist_pre_merge04a/` | Complete prior Frontend `dist` snapshot preserved |
| `docker-compose.primary.yml` + `previous_backend_image.txt` | Recorded prior image `lifequest-primary-backend:merge03b-uat-r2` (`sha256:15cbee...`) |
| `pre_cutover_counts.txt` | `34` Users, `43` Media, `29` Quests, `3` HeartAccounts, `125` Coins, `21` CoinTransactions, `0` HeartLedgers, `20` Migrations |

## 2. Deployment & Post-Cutover Verification

- Built `lifequest-primary-backend:merge04a` (`167` Babel files, Prisma `7.10.1`) and live Frontend `dist` (`VITE_DATA_MODE=live`, `VITE_MESSENGER_LIVE=true`, `32/32` Gate I verified).
- Recreated ONLY `backend` and `frontend` (`--no-deps`), preserving `postgres` and Docker volumes untouched.
- Applied migrations `20 -> 23` via `prisma migrate deploy`; confirmed `prisma migrate diff --exit-code` = `0` (`No difference detected`).
- **100% Data & Media Preservation:**
  - `Users`: `34 -> 34` · `Media`: `43 -> 43` · `Quests`: `29 -> 29` · `HeartAccounts`: `3 -> 3` · `Total Coins`: `125 -> 125` · `CoinTransactions`: `21 -> 21` · `HeartLedgers`: `0 -> 0` · `Migrations`: `20 -> 23`.
  - `MEDIA_SHA256_IDENTICAL=True` across all `43/43` files.
- **Health & Security:** `API_HEALTH=200`, `WEB_HEALTH=200`, `PGADMIN_HEALTH=200`; `NODE_ENV=production`, `ALLOW_TEST_CLOCK=` (disabled); QA Postgres & NiFi stopped.

## 3. Rollback Plan
If needed, revert `docker-compose.primary.yml` to `lifequest-primary-backend:merge03b-uat-r2`, restore `frontend_dist_pre_merge04a/`, and restore `lifequest_uat01_pre_merge04a.dump` via `pg_restore` (without touching `media_data` volume).
