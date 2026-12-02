# Final Primary Deployment Report

- **Primary Directory:** `D:\Development\LifeQuest_Integration`
- **Deployed Code Baseline:** `origin/develop` @ `635f7a9ebccee30c6c7cb8cd4505fb051424ea11` (MERGE-05 + MERGE-05-R1 + minor tab polish)
- **Active Services & Verification:**
  - `lifequest-primary-frontend-1` (`nginx:alpine`, `http://127.0.0.1:45531`): **Up (healthy)**, HTTP `200`, `/api/v1/internal/*` blocked (`403 Forbidden`).
  - `lifequest-primary-backend-1` (`lifequest-primary-backend:merge05`, `http://127.0.0.1:45532`): **Up (healthy)**, `/api/v1/health` HTTP `200` (`database: connected`), `NODE_ENV=production`, `ALLOW_TEST_CLOCK` unset, `OUTBOX_V2_ENABLED=true`, `OUTBOX_PUBLISHER_ENABLED=true`.
  - `lifequest-primary-postgres-1` (`postgres:18`): **Up (healthy)**, `25/25` canonical migrations (`0` drift).
  - `lifequest-primary-nifi-1` (`apache/nifi:2.13.0`, `https://127.0.0.1:45580/nifi/`): **Up (healthy)**, **`7/7` processors `RUNNING`**, `0` DLQ.
  - `lifequest-primary-pgadmin-1` (`http://127.0.0.1:45535/login`): **Up**, HTTP `200`.
- **AI Provider Live Status:** `GEMINI` (`gemini-3.5-flash-lite`), `status: READY`, key stored strictly in gitignored `.env.docker.local`.
- **Private Media & Backup:** `44` media files verified in `D:\Development\LifeQuest_Backups\FINAL_RELEASE_PRE_CUTOVER\media_sha256_final.txt`; named volumes untouched; disposable QA containers stopped cleanly.
