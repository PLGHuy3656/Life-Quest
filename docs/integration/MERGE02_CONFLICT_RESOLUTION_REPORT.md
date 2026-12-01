# MERGE-02 — Conflict Resolution Report

**Reference Target:** `origin/develop @ 36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`  
**Candidate Base:** `integration/full-stack-sync @ 6c80b532a48311a1c8bf40ad4d7782dbcd64bba3` (which already contains `origin/develop` as an ancestor via normal merge `6c80b532`).

## 1. Git Merge Conflicts vs `origin/develop`
- Because `origin/develop` did **not** advance since MERGE-01 (`36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`) and is already an ancestor of `integration/full-stack-sync`, merging MERGE-02 into `origin/develop` has **0 Git text/tree conflicts**.

## 2. Logical / Architectural Reconciliations Performed Within MERGE-02 Scope

| Area / File | Competing Source / Behavior | Final Resolution | Verification |
| --- | --- | --- | --- |
| `backend/prisma/migrations/` | `api_fe_be` / `be_api_social` omit `20261125054500_add_auth_user_schedule_today` and add unapproved Social/Messenger/Duo migrations | Retained canonical 13-migration baseline unchanged + appended canonical #14 (`add_proof_integrity_and_consumption`) and #15 (`add_heart_system_and_daily_evaluation`) | 15/15 migrations apply cleanly on fresh DB, 13->15 upgrade, and match Primary with 0 drift |
| `backend/src/modules/media/` | `be_api_social` (`7cdcc435`) used public/mixed uploads; `api_fe_be` (`d21f7b1`) used raw upload path | Retained authoritative `LOCAL_PRIVATE_V1` private authenticated Media architecture (`/api/v1/media/:id/content`, owner-scoped authorization, Docker Named Volume `/app/storage/media`) | Media security & cross-account isolation tests PASS |
| `backend/src/modules/gamification/heartService.js` | Partial activation day penalty risk during cutover | Refined `firstEligibleDate = shiftDay(activationDate, 1)` so activation day is never penalized; `MAX_RECONCILE_DAYS = 14` bounded chronological reconciliation | Backend regression `32/32` PASS |
| `docker-compose.yml` & `docker-compose.primary.yml` | Cutover required manual `docker network connect --alias backend` because backend was recreated via `docker run`; `docker-compose.yml` lacked `media_data` volume and Heart env defaults | Added explicit `aliases: [backend]` + `healthcheck` in `docker-compose.primary.yml`; added `media_data` named volume, `MEDIA_STORAGE_ROOT`, Heart env vars, and optional `frontend` (`web` profile) in `docker-compose.yml`; added `mkdir -p /app/storage/media` in `backend/Dockerfile` | Isolated Docker Compose reproducibility QA PASS |
| `front-end/src/features/calendar/` | Live calendar still showed demo Moments and flooded future month cells with daily habit pills; right-hand detail panel lacked desktop event list and due-soon badges | Guarded demo Moments with `!isAuthenticated`; kept future month cells clean; synced `CalendarDailyAgendaPanel` with selected day's real items and added `Quá hạn` / `Sắp hết hạn` (48h) badges | Calendar Vitest `10/10` PASS + Playwright Live PASS |
