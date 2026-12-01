# MERGE-03 — Primary Rollback Plan

## Backup Assets (`D:\Development\LifeQuest_Backups\MERGE03_PRIMARY_CUTOVER_20261201\`)
- PostgreSQL dump (pre-cutover 15 migrations): `lifequest_uat01_pre_merge03.sql` (`372,706` bytes)
- Media archive (38 files): `media_data_pre_merge03.tar.gz` (`495,827` bytes) + `media_sha256_pre.txt`
- Previous Frontend build: `frontend_dist_pre_merge03\`
- Previous Primary Compose: `docker-compose.primary.pre.yml`
- Preserved Docker image: `lifequest-primary-backend:int01d` (`sha256:82af5fbe1798e854832571bd3116f2ee65e126a6285987e5c780f3522968d9cb`)

## Safe Rollback Procedure (If Owner Rejects Cutover)
1. Stop Primary app containers (keep `postgres` running):
   `docker compose --env-file .env.docker.local -f docker-compose.primary.yml stop backend frontend`
2. Restore `docker-compose.primary.pre.yml` -> `docker-compose.primary.yml` (points back to `lifequest-primary-backend:int01d` with Messenger flags off) and restore `frontend_dist_pre_merge03\` -> `front-end\dist\`.
3. If database schema rollback to 15 migrations is required: drop & recreate `lifequest_uat01` on `lifequest-primary-postgres-1` and restore `lifequest_uat01_pre_merge03.sql` via `psql -U uat01 -d lifequest_uat01`.
4. If Media rollback is required: restore `media_data_pre_merge03.tar.gz` into `lifequest-primary_media_data` and verify `media_sha256_pre.txt`.
5. Restart Primary (`docker compose --env-file .env.docker.local -f docker-compose.primary.yml up -d`) and verify `45531` / `45532` health.
- **Rollback Limitation:** Any new Social posts or Messenger messages created *after* cutover will not exist in the pre-cutover `pg_dump` if full DB restore is executed.
