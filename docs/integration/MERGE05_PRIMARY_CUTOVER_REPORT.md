# MERGE-05 — Primary Cutover Report

## 1. Pre-Cutover Verified Backup
- **Directory:** `D:\Development\LifeQuest_Backups\MERGE05_PRIMARY_PRE_CUTOVER`
- **PostgreSQL Custom Dump:** `lifequest_uat01_pre_cutover.dump` (`228,725` bytes, `pg_restore -l`: **447 TOC lines verified**).
- **Media Manifest:** `media_sha256_pre.txt` (**43 files hashed**).
- **Config & Web Backups:** `docker-compose.primary.yml.bak`, `nginx.conf.bak`, `frontend_dist_bak/`.

## 2. Deployment Summary (`D:\Development\LifeQuest_Integration`)
- **Backend Image:** `lifequest-primary-backend:merge05` (built cleanly from `integration/merge05-mascot-ai`).
- **Frontend Bundle:** Synced from `Merge05/front-end/dist` into `D:\Development\LifeQuest_Integration\front-end\dist`.
- **Database Migrations:** `25/25` applied (`Database schema is up to date!`).

## 3. Post-Cutover Runtime Verification (Read-Only)
| Check | Endpoint / Target | Result |
|---|---|---|
| Primary Web UI | `http://127.0.0.1:45531` | **HTTP 200 (healthy)** |
| Nginx Internal Route Block | `http://127.0.0.1:45531/api/v1/internal/health` | **HTTP 403 Forbidden** |
| Primary Backend Health | `http://127.0.0.1:45532/api/v1/health` | **HTTP 200 (`database: connected`)** |
| Internal Service Token Guard | `http://127.0.0.1:45532/api/v1/internal/outbox/health` | **401 without token / 200 with token (`publisher.running: true`)** |
| Production Env Safety | `lifequest-primary-backend-1` | `NODE_ENV=production`, `ALLOW_TEST_CLOCK` **UNSET** |
| Apache NiFi 2.13.0 | `https://127.0.0.1:45580` | **Up (healthy), `7/7` processors `RUNNING`** |
| pgAdmin | `http://127.0.0.1:45535` | **HTTP 200** |
| Media Integrity | `lifequest-primary_media_data` | **`43/43` files, `0` SHA-256 diffs** |
| Real Browser Screenshots | `docs/integration/screenshots/merge05/` | `01_primary_dashboard_mascot.png`, `02_primary_ai_studio.png` captured |
