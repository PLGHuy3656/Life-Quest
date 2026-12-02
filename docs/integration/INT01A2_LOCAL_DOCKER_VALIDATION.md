# INT-01A.2 — Local Docker Setup & Container Validation Report

**Date:** 2026-11-26  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`)  
**Protected Repo:** `D:\Development\LifeQuest_Repo` (`fix/FE — c350227`)  
**Compose Project:** `lifequest-int01a2`  
**Isolated Named Volume:** `lifequest_int01a2_lifequest_int01a2_pgdata`  
**Final Verdict:** **PASS**

---

## 1. Phase 0 — Docker & WSL Preflight

| Check | Observed Result |
| --- | --- |
| `docker desktop status` | `Status: running` |
| `docker version` | Client `29.5.2` (API `1.54`) / Server `Docker Desktop 4.76.0` Engine `29.5.2` (`linux/amd64`) |
| `docker context ls` | `desktop-linux *` (`npipe:////./pipe/dockerDesktopLinuxEngine`) |
| `docker compose version` | `v5.1.4` |
| `docker info` | `ServerVersion=29.5.2 OSType=linux Arch=x86_64 Driver=overlayfs` |
| `wsl --status` / `wsl -l -v` | Default WSL 2, `docker-desktop` `Running` |
| `docker run --rm hello-world` | **PASS** (`Hello from Docker!`) |

---

## 2. Phase 1 & 2 — Local Docker Implementation

### Files Added / Updated (Local Only — Uncommitted)

| File | Action | Purpose |
| --- | --- | --- |
| `backend/package.json` & `backend/package-lock.json` | Modified | Added `dotenv` as a direct production dependency (`npm install dotenv --save`). |
| `backend/.dockerignore` | Created | Excludes `node_modules`, stale `build/`, `.env*`, `src/generated/prisma`, `tests`, agent skill dirs, `yarn.lock`. (12 legacy tracked `backend/build/` files remain tracked in Git as instructed.) |
| `backend/Dockerfile` | Created | Multi-stage `node:24-slim` build: Stage 1 (`builder`) runs `npm ci` + `npm run build` (clean Prisma Client generation + Babel compile with `--copy-files`); Stage 2 (`runtime`) runs `npm ci --omit=dev`, non-root `USER node`, pure Node 24 (`node ./build/src/server.js`, zero `tsx`), startup `npx prisma migrate deploy --config prisma7.config.ts`, built-in `HEALTHCHECK` on `/api/v1/health`. |
| `docker-compose.yml` | Created | Project `lifequest-int01a2` with exactly 2 long-running services: `postgres` (`postgres:18`, volume `/var/lib/postgresql`, `pg_isready` healthcheck) and `backend` (`depends_on: postgres (service_healthy)`, ports `3000:3000`, `5432:5432`). |
| `.env.docker.example` | Created | Local Docker Compose environment template (`POSTGRES_*`, `BACKEND_PORT`, `JWT_*`, `CORS_ORIGINS`). |

---

## 3. Phase 3 — Full Container & Regression Validation Matrix

| Validation Item | Result | Evidence |
| --- | --- | --- |
| **Clean Linux Container Build** | **PASS** | `docker compose -p lifequest-int01a2 up -d --build --wait` built `lifequest-int01a2-backend` cleanly (`node:24-slim`, `linux/amd64`), excluded host `backend/build/`. |
| **Pure Node 24 Runtime (No `tsx`)** | **PASS** | Inside container: `v24.22.3`, `uid=1000(node)`, running `node ./build/src/server.js`. |
| **All 11 Migrations Applied** | **PASS** | Container logs confirmed all 11 migrations (`20261030210412_create_user` -> `20261126093728_init_all_remaining_modules`) applied on fresh volume. |
| **Zero Schema Drift** | **PASS** | `prisma migrate status` -> `Database schema is up to date!`; `prisma migrate diff --exit-code` -> `No difference detected.` (exit `0`). |
| **Auth + Quest–Milestone Regression** | **PASS** | `node --test tests/integration/questMilestoneAndAuth.test.mjs` against `http://127.0.0.1:3000/api/v1`: **4/4 suites passed, 0 failed**. |
| **Admin Authorization (Isolated Fixture)** | **PASS** | Standard user denied `403`; promoted test user (`role='ADMIN'` in container DB only) received `200` on `GET /api/v1/admin/users` (`2` users). |
| **Additional Domain Smoke Tests** | **PASS** | `rewards`, `inventory`, `gamification/me`, `achievements`, `streaks`, `friend-requests` (create + accept), `friends`, `pokes`, `posts`, `feed`, `reactions`, `comments`, `notifications`, `devices` all returned `200`/`201`. |
| **Healthcheck Recovery (`200 → 503 → 200`)** | **PASS** | Initial `GET /api/v1/health` -> `200`; after `stop postgres` -> `503 SERVICE_UNAVAILABLE` (0 secrets leaked); after `start postgres` -> `200`. |
| **Container Restart Persistence** | **PASS** | `docker compose -p lifequest-int01a2 restart` -> login + `GET /api/v1/quests` returned `2` persisted quests. |
| **Container Recreation Persistence** | **PASS** | `docker compose -p lifequest-int01a2 up -d --force-recreate --wait` -> login + `GET /api/v1/quests` (`2` quests) + `GET /api/v1/friends` (`1` friend) preserved in named volume `lifequest_int01a2_lifequest_int01a2_pgdata`. |
| **Host Frontend Connectivity (Vite Proxy)** | **PASS** | Host Vite (`http://localhost:5173`) proxied `/api/v1/health` (`200`), `POST /api/v1/auth/login` (`200`, `ACAO: http://localhost:5173`), `GET /api/v1/users/me` (`200`), `GET /api/v1/quests` (`200`, count `2`) to Dockerized Backend with **0 Frontend code changes**. |
| **Frontend 5 Quality Gates** | **5/5 PASS** | `typecheck` PASS, `lint` PASS, `build` PASS (**32/32 Gate I SHA-256**), `vitest` **22 files / 106/106 PASS**, `playwright` **33/33 PASS (16.9s)**. |

---

## 4. Minor Observations (Non-Blocking)

- Inside `node:24-slim`, `prisma migrate status` / `diff` emits a harmless warning `Prisma failed to detect the libssl/openssl version... Defaulting to "openssl-1.1.x"`. All Prisma CLI commands and runtime queries succeeded cleanly; installing `openssl` in `backend/Dockerfile` (`apt-get install -y --no-install-recommends openssl`) can optionally silence this warning in a future polish pass.

---

## 5. Mandatory Local-Only Restrictions Confirmation

- **No `git commit` executed.**
- **No `git push`, no PRs, no remote branch changes.**
- **12 legacy `backend/build/` files remain tracked in Git (not untracked).**
- **0 changes to `front-end/`, `mascot/`, or `D:\Development\LifeQuest_Repo` (`fix/FE @ c350227`).**
- **No destructive DB operations, no Docker global prune, no additional branch integration.**
