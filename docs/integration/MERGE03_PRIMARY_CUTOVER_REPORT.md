# MERGE-03 — Primary Cutover Report

- **Primary Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`)
- **Docker Project:** `lifequest-primary` (`docker-compose.primary.yml` + `.env.docker.local`)
- **Deployed Backend Image:** `lifequest-primary-backend:merge03` (previous `lifequest-primary-backend:int01d` preserved for rollback)
- **Primary UAT Feature Flags Enabled:** `MESSENGER_ENABLED=true`, `REALTIME_ENABLED=true`, `VITE_MESSENGER_LIVE=true`, `CORS_ORIGINS=http://127.0.0.1:45531,http://localhost:45531` (disabled by default in `.env.example`; NiFi remains stopped).
- **Database Verification (`lifequest_uat01` / `lifequest-uat01_uat01_pgdata`):**
  - Applied migrations: **`17 / 17`** (`15` baseline + #16 Social + #17 Messenger), **`PRIMARY_DRIFT_EXIT=0`** (`No difference detected.`).
  - Exact data preservation (pre vs post): `User: 34`, `Goal: 4`, `Quest: 28`, `QuestExecution: 23`, `QuestProof: 17`, `Media: 38`, `HeartAccount: 3`, `UserGamification: 34`, `SUM(totalXp) = 230`, `SUM(coinBalance) = 115`.
- **Media Volume Verification (`lifequest-primary_media_data`):** **`MEDIA_SHA256_DIFF_COUNT=0`** across all `38` files.
- **Verified Owner-Accessible Endpoints:**
  - Web UI: `http://127.0.0.1:45531` (`200 OK`)
  - Same-Origin API Proxy: `http://127.0.0.1:45531/api/v1/health` (`200 OK`)
  - Same-Origin Socket.IO Proxy: `http://127.0.0.1:45531/socket.io/?EIO=4&transport=polling` (`200 OK`)
  - Direct API Health: `http://127.0.0.1:45532/api/v1/health` (`200 OK`)
  - pgAdmin: `http://127.0.0.1:45535/login` (`200 OK`)
- **Primary Runtime Memory Footprint:** `postgres 31.98 MiB`, `backend:merge03 133.7 MiB`, `frontend 14.37 MiB`, `pgadmin 109.3 MiB` (total **~`289.4 MiB`**).
