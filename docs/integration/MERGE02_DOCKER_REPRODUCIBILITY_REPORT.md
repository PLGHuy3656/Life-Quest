# MERGE-02 — Docker Reproducibility Report

## 1. Cutover DNS Alias Finding & Permanent Fix
- During the Combined Primary Cutover, `lifequest-primary-backend-1` was recreated via `docker run`, which required a manual `docker network connect --alias backend` so `local-runtime/nginx.conf` (`proxy_pass http://backend:3000`) could resolve `backend`.
- **Canonical Fix Committed (`a2a2468`):**
  - `docker-compose.primary.yml`: Explicitly declares `networks: { web: { aliases: [backend] }, database: {} }` and `healthcheck` on `backend`.
  - `docker-compose.yml`: Declares `MEDIA_STORAGE_ROOT=/app/storage/media`, `HEART_DEFAULT_BALANCE=3`, `HEART_MAX_BALANCE=3`, named volume `lifequest_int01a2_media:/app/storage/media`, and optional `frontend` (`profiles: ["web"]`) using `nginx:alpine` + `./local-runtime/nginx.conf`.
  - `backend/Dockerfile`: Adds `RUN mkdir -p /app/storage/media && chown -R node:node /app` so non-root `USER node` (`uid=1000`) can write to the mounted named volume cleanly.

## 2. Isolated Reproducibility Verification (`lifequest-merge02-qa`)
- Executed from clean candidate `D:\Development\LifeQuest_Merge01`:
  `docker compose -p lifequest-merge02-qa -f docker-compose.yml --profile web up -d --build` (`BACKEND_PORT=45832`, `FRONTEND_PORT=45831`, isolated volumes).
- **Results:**
  - `postgres:18`: Healthy (`pg_isready` pass).
  - `backend`: Built from clean source (`145` files Babel), auto-deployed `15/15` migrations, Healthy (`http://127.0.0.1:45832/api/v1/health` -> `200 OK`, `database: connected`).
  - `frontend` (`nginx:alpine`): Same-origin proxy `http://127.0.0.1:45831/api/v1/health` -> **`200 OK`** with **zero manual networking commands**.
  - Media Named Volume writability as `uid=1000(node)`: **PASS** (`touch /app/storage/media/.qa_probe && rm ...`).
  - Clean teardown: `docker compose -p lifequest-merge02-qa -f docker-compose.yml --profile web down -v` completed cleanly; Primary runtime (`lifequest-primary`) remained untouched.
