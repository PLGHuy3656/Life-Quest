# MERGE-02 — Local Integration Commit Manifest

**Integration Branch:** `integration/full-stack-sync`  
**Publication Candidate Branch:** `integration/merge02-proof-habit-heart`  
**Develop Base:** `origin/develop @ 36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`  
**Author Identity:** `Foxber3656 <phamlehuy3656@gmail.com>` (actual integration author; no fake contributor authorship)

| Order | Commit SHA | Subject | Scope |
| --- | --- | --- | --- |
| Base | `6c80b532a48311a1c8bf40ad4d7782dbcd64bba3` | `Synchronize MERGE-01 develop into primary integration` | Normal merge bringing `origin/develop` (`36117e8a57`) into `integration/full-stack-sync` |
| 1 | `d5586a6` | `feat(backend): integrate private media, proof integrity, habit streak & heart system` | Canonical migrations `#14` & `#15`, `schema.prisma`, `LOCAL_PRIVATE_V1` Media, SHA-256/normalized SHA-256/`PHASH_DCT_64_V1`, `ProofConsumption`, idempotent backfill, per-habit streak, Heart system (`firstEligibleDate = activationDate + 1`, `MAX_RECONCILE_DAYS=14`), 32 backend integration tests |
| 2 | `8123034` | `feat(frontend): integrate private avatar, proof warnings, habit calendar/streak, heart rail & calendar sync` | V-01..V-06 defect fixes, `PrivateAvatar`, `ProofPhotoForm` warnings & lightbox, Habit 4-week calendar/streak (`V-07`), Journey Calendar historical proofs & synced right panel with `Quá hạn`/`Sắp hết hạn` (48h) badges, live Heart rail, mocked & live Playwright E2E suites |
| 3 | `a2a2468` | `chore(docker): add reproducible Docker Compose, Nginx same-origin proxy, Media volume & env templates` | `docker-compose.yml`, `docker-compose.primary.yml`, `backend/Dockerfile`, `local-runtime/nginx.conf`, `.env.docker.example`, `backend/.env.example`, `.gitignore` |
| 4 | `fd893ed` | `docs(integration): add INT-01B..INT-01D reports, Heart Recovery approved design & MERGE-02 governance` | Checkpoint reports, Heart Recovery approved backlog (`INT01H1_HEART_RECOVERY_APPROVED_REQUIREMENTS.md`), contributor inventories & parallel agent ownership plan |
| 5 | `d0d5334` | `fix(calendar): include selected-day summary counts inside calendar-selected-day-list container` | Preserves `1 Thói quen` / `Task` summary counts alongside live desktop event list inside `calendar-selected-day-list` for Playwright Live 24/24 |
| 6 | *(next)* | `docs(merge02): record MERGE-02 QA evidence, Docker reproducibility & candidate manifest` | Final pre-PR QA verification reports |

**Excluded from Commits (Hygiene Gate):** `backend/build/` (compiled artifacts), `docs/frontend/screenshots/` (regenerated FE-13..FE-18 mocked PNGs), `docs/integration/screenshots/` (local UAT screenshots containing owner test data), `.env*` secrets, database dumps, and Media archives.
