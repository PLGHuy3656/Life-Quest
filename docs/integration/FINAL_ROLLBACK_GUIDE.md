# Final Rollback Guide (Primary Environment)

## 1. Rollback Source
Verified pre-cutover snapshot: `D:\Development\LifeQuest_Backups\FINAL_RELEASE_PRE_CUTOVER\`

## 2. Frontend Rollback
```powershell
robocopy "D:\Development\LifeQuest_Backups\FINAL_RELEASE_PRE_CUTOVER\frontend_dist_bak" "D:\Development\LifeQuest_Integration\front-end\dist" /MIR
```

## 3. Backend & Compose Config Rollback
```powershell
Copy-Item -Force "D:\Development\LifeQuest_Backups\FINAL_RELEASE_PRE_CUTOVER\docker-compose.primary.yml.bak" "D:\Development\LifeQuest_Integration\docker-compose.primary.yml"
cd D:\Development\LifeQuest_Integration
docker compose -f docker-compose.primary.yml --env-file .env.docker.local up -d --no-deps backend
```

## 4. Database Rollback (Emergency Only)
1. Stop `backend`: `docker compose -f docker-compose.primary.yml stop backend`
2. Restore `lifequest_uat01_final.dump` via `pg_restore --clean --if-exists -U uat01 -d lifequest_uat01`.
3. Restart `backend` and verify `GET http://127.0.0.1:45532/api/v1/health`.

## 5. Private Media Rollback (Emergency Only)
Extract `private_media_final.tar.gz` into Docker volume `lifequest-primary_media_data` and verify SHA-256 against `media_sha256_final.txt`.
