# LifeQuest — Current Runtime Status (Pre-MERGE-02 Verified Baseline)

| Component | Identity / URL | Status |
| --- | --- | --- |
| **Primary Web** | `http://127.0.0.1:45531` (`lifequest-primary-frontend-1`, `nginx:alpine`) | Healthy — serving `assets/index-BzJh4dX4.js` & `assets/index-CxdNYIME.css` (Fox Gate I `32/32` SHA-256) |
| **Primary Backend** | `http://127.0.0.1:45532/api/v1/health` & `http://127.0.0.1:45531/api/v1/health` | Healthy — `lifequest-primary-backend:int01d` (`sha256:82af5fbe1798e854832571bd3116f2ee65e126a6285987e5c780f3522968d9cb`), `HEART_DEFAULT_BALANCE=3`, `HEART_MAX_BALANCE=3` |
| **Rollback Backend Image** | `lifequest-primary-backend:int01c` (`sha256:831f9d287a9a3f527b0095d934f00ec56ab8ad0689d1d72666fb8da60433b903`) | Preserved locally for emergency rollback |
| **Primary PostgreSQL** | `lifequest-primary-postgres-1` (`postgres:18`, DB `lifequest_uat01`, vol `lifequest-uat01_uat01_pgdata`) | Healthy — **15 applied migrations, 0 failed, 0 schema drift** |
| **Primary Media Volume** | `lifequest-primary_media_data` -> `/app/storage/media` (`LOCAL_PRIVATE_V1`) | Healthy — 31/31 pre-cutover files bit-for-bit identical before/after backfill |
| **pgAdmin** | `http://127.0.0.1:45535/login` | Healthy |
| **Cutover Recovery Snapshot** | `D:\Development\LifeQuest_Backups\INT01D_CUTOVER_20261201\` | Verified (`pg_restore --list`: 258 entries, Media tar, SHA-256 manifest) |
| **MERGE-02 Pre-Flight Snapshot** | `D:\Development\LifeQuest_Backups\MERGE02_PREFLIGHT_20261201\` | Verified (19 files, Git patches, untracked tar, Merge01 snapshot, SHA-256 manifest) |
| **Primary Smoke Test Account** | `uat02s_8295370` (disposable QA account) | PASS — owner accounts `foxber` & `hello` untouched |
