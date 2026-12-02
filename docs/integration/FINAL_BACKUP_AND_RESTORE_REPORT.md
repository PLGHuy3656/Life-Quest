# Final Backup & Restore Verification Report

## 1. Backup Artifact Location
`D:\Development\LifeQuest_Backups\FINAL_RELEASE_PRE_CUTOVER\`

| File / Artifact | Size / Count | Verification |
|---|---:|---|
| `lifequest_uat01_final.dump` | `239,539` bytes (`447` TOC lines) | `pg_restore -l` verified |
| `private_media_final.tar.gz` | `3,047,600` bytes | Archived from `lifequest-primary_media_data` |
| `media_sha256_final.txt` | **44 files** | SHA-256 manifest recorded (43 baseline + 1 authorized UAT file) |
| `docker-compose.primary.yml.bak` | `5,335` bytes | Deployment config preserved |
| `nginx.conf.bak` | `704` bytes | Nginx internal route block preserved |
| `frontend_dist_bak/` | Full dist | Previous frontend bundle preserved |
| `image_ids.txt` | `911` bytes | Active Docker image IDs recorded |

## 2. Isolated Disposable Restore Verification
- Restored `lifequest_uat01_final.dump` via `pg_restore --no-owner --no-privileges` into an isolated disposable database (`final_restore_verify`) on `lifequest-codex-qa-postgres-1` (**exit code 0**, never touching Primary).
- Dropped `final_restore_verify` and stopped `lifequest-codex-qa-postgres-1` cleanly after verification.
