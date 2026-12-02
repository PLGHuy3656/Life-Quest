# MERGE-04 — Controlled Primary Cutover Report

**Target:** `D:\Development\LifeQuest_Integration` (`http://127.0.0.1:45531`)
**Cutover Image:** `lifequest-primary-backend:merge04` + `apache/nifi:2.13.0@sha256:bc4f695c6ae29c51b68062a16463fb4f6c93ccac8609e774d5097af0be034672`

## 1. Verified Pre-Cutover Backup
Directory: `D:\Development\LifeQuest_Backups\MERGE04_PRIMARY_PRE_CUTOVER`
- `primary_pre_cutover.dump`: `216,045` bytes (`422` TOC lines verified via `pg_restore -l`)
- `media_pre_cutover.tar.gz`: `2,232,511` bytes (`43/43` Media SHA-256 recorded in `media_sha256.txt`)
- `frontend_dist_pre_cutover.tar.gz`: `10,822,667` bytes
- `docker-compose.primary.yml.bak`, `nginx.conf.bak`, `backend_image_ref.txt` (`lifequest-primary-backend:merge04a-uat-r1`)

## 2. Post-Cutover Live Verification
- **Containers (5/5 Active):** `postgres` (`healthy`), `backend` (`healthy`), `frontend` (`healthy`), `nifi` (`healthy`), `pgadmin` (`running`).
- **Apache NiFi Production Flow:** `LifeQuest Notification Production Pipeline` (`pgId: 36f517f5-01a2-1000-6cdd-9b0e96e8e7cb`) — **7/7 processors `VALID` & `RUNNING`** (persisted across container restart).
- **Endpoints:**
  - Web UI `http://127.0.0.1:45531`: **HTTP 200**
  - Nginx internal block `http://127.0.0.1:45531/api/v1/internal/notifications/v2/diagnostics`: **HTTP 403 Forbidden**
  - Backend Health `http://127.0.0.1:45532/api/v1/health`: **HTTP 200** (`database: "connected"`)
  - Internal V2 without token `http://127.0.0.1:45532/api/v1/internal/notifications/v2/diagnostics`: **HTTP 401** (`INVALID_SERVICE_TOKEN`)
  - Internal V2 with service token: **HTTP 200** (`publisher.running: true`, `ingressConfigured: true`, `lastError: null`)
  - pgAdmin `http://127.0.0.1:45535`: **HTTP 200**
  - NiFi Admin UI `https://127.0.0.1:45580/nifi/` (localhost-only HTTPS): **HTTP 200 / Logged-in Screenshot Verified**
- **Production Safety:** `NODE_ENV=production`, `OUTBOX_V2_ENABLED=true`, `OUTBOX_PUBLISHER_ENABLED=true`, `ALLOW_TEST_CLOCK` unset.

## 3. Data & Media Preservation
| Metric | Pre-Cutover | Post-Cutover | Status |
| :--- | :---: | :---: | :---: |
| `_prisma_migrations` | 23 | **24** | Additive Migration #24 |
| `User` | 34 | **34** | Preserved |
| `Quest` | 29 | **29** | Preserved |
| `Media` (DB & Disk SHA-256) | 43 | **43 (`43/43` exact SHA-256)** | Byte-identical |
| `Album` | 1 | **1** | Preserved |
| `RewardItem` | 34 | **34** | Preserved |
| `CoinTransaction` | 21 | **21** | Preserved |
| `HeartAccount` | 3 | **3** | Preserved |
| `Notification` (Total / Read) | 37 / 10 | **37 / 10** | Historical V1 Preserved |
