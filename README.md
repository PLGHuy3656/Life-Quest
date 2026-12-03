# LifeQuest

**LifeQuest** is a gamified habit, task, and goal-planning platform that turns daily execution into a structured progression loop. It combines a 3D Fox companion, private social sharing, realtime messaging and group collaboration, and Gemini-powered AI goal planning backed by a modular Node.js monolith and PostgreSQL.

![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.18.0-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.3-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=000000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7.10-2D3748?logo=prisma&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-010101?logo=socketdotio&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.170-000000?logo=threedotjs&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Apache NiFi](https://img.shields.io/badge/Apache%20NiFi-2.13.0-728E9B?logo=apachenifi&logoColor=white)

---

## Core Features

- **Tasks, Habits, Goals & Milestones:** Full lifecycle tracking (`SIMPLE`, `QUANTITY`, `DURATION`, `PROGRESS`, `FOCUS`) with `LOCAL_PRIVATE_V1` proof storage and SHA-256 + `PHASH_DCT_64_V1` perceptual-hash anti-cheat verification.
- **Gamification & 3D Mascot:** Server-authoritative priority rewards (XP & coins), Heart balance and recovery mechanics, and an in-app Shop & Wardrobe synced live with the Three.js 3D Fox companion.
- **Private Social & Albums:** Visibility-scoped posts (`PRIVATE`, `FRIENDS`, `PUBLIC`) supporting up to 8 ACL-protected images per post, Saved Posts, Albums, and Moments.
- **Realtime Messenger & Collaboration:** Socket.IO 1-on-1 and group chat with `clientTempId` idempotency, non-wagering Challenges, Duo partnerships, and Group Quest role-based access control (RBAC).
- **Fox AI Studio:** Server-side Gemini (`gemini-3.5-flash-lite`) structured plan generation with human-in-the-loop draft editing and atomic Compare-And-Set (`CAS`) plan application.
- **Reliable Async Notifications:** Transactional Outbox V2 paired with Apache NiFi (`2.13.0`) event routing, retry/dead-letter queue (DLQ) handling, and Socket.IO push delivery.

---

## Architecture & Tech Stack

```mermaid
flowchart LR
    Client["Web Client<br/>React 18 + Three.js"] -->|"HTTP / WebSocket"| Nginx["Frontend Nginx<br/>(:45531)"]
    Nginx -->|"/api/* & /socket.io/*"| Backend["Backend Modular Monolith<br/>Express 5 + Socket.IO (:3000)"]
    Backend -->|"Prisma 7"| DB[("PostgreSQL 18")]
    Backend -->|"ACL-Protected I/O"| Media[("Private Media Storage")]
    Backend -->|"Server-Side HTTPS"| Gemini["Gemini API<br/>(gemini-3.5-flash-lite)"]
    Backend <-->|"Transactional Outbox V2<br/>& Delivery / DLQ"| NiFi["Apache NiFi 2.13.0<br/>(:45880 / :45890)"]
```

### Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React `18.3.1`, TypeScript `5.6.3`, Vite `5.4`, Zustand `5`, TanStack Query `5`, Three.js `0.170` (`@react-three/fiber`), Socket.IO Client `4.8` |
| **Backend** | Node.js `>=22.18.0`, Express `5.3.0`, Prisma `7.10.1` (`@prisma/adapter-pg`), Socket.IO `4.8.3`, Sharp `0.35`, Joi `18`, JWT + bcrypt |
| **Data & Infra** | PostgreSQL `18`, Nginx (`nginx:alpine`), Docker Compose, Apache NiFi `2.13.0` |
| **AI Integration** | Google Gemini API (`gemini-3.5-flash-lite` default) via server-side `ai-plans` module |

### Repository Layout

```text
.
├── front-end/          # React + TypeScript + Three.js web application
├── backend/            # Express 5 modular monolith, Socket.IO gateway, Prisma 7 schema & migrations
├── infra/nifi/         # Apache NiFi 2.13.0 flow definition, QA compose & verification scripts
├── mobile/             # Standalone mobile UI prototype (React + Vite)
├── docs/               # Architecture specs, API matrices & integration guides
├── docker-compose.yml  # Local container stack (PostgreSQL 18, Backend, optional Nginx web profile)
└── docker-compose.primary.yml  # Multi-network production-like compose with pgAdmin
```

---

## Quick Start

### Prerequisites

- **Docker & Docker Compose** (for containerized setup)
- **Node.js `>=22.18.0`** (required by `backend/package.json`; frontend requires `>=18.18.0`)

### Option A — Docker Compose

1. Copy the Docker environment template and adjust ports or secrets if needed:

   ```bash
   cp .env.docker.example .env.docker
   ```

2. Build and start PostgreSQL 18 and the Backend API (`http://127.0.0.1:3000`):

   ```bash
   docker compose --env-file .env.docker up -d --build
   ```

3. To also serve the built web frontend via Nginx (`http://127.0.0.1:45531`), build `front-end/dist` first and enable the `web` profile:

   ```bash
   cd front-end && npm ci && npm run build && cd ..
   docker compose --env-file .env.docker --profile web up -d --build
   ```

4. Verify backend health:

   ```bash
   curl http://127.0.0.1:3000/api/v1/health
   ```

### Option B — Local Development

Ensure a PostgreSQL 18 instance is running and reachable via `DATABASE_URL`.

**1. Backend (`http://localhost:3000`)**

```bash
cd backend
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:migrate:deploy
npm run dev
```

**2. Frontend (`http://localhost:5173`)**

```bash
cd front-end
cp .env.example .env
npm install
npm run dev
```

> The Vite dev server proxies `/api` and `/socket.io` requests to `http://localhost:3000` by default.

### Essential Environment Variables

| Variable | Scope | Default / Example | Purpose |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Backend | `postgresql://postgres:postgres@localhost:5432/lifequest?schema=public` | PostgreSQL connection string for Prisma 7 |
| `JWT_ACCESS_SECRET` | Backend | `change_me_access_secret_in_production` | Signing secret for short-lived access tokens (`15m`) |
| `JWT_REFRESH_SECRET` | Backend | `change_me_refresh_secret_in_production` | Signing secret for refresh tokens (`7d`) |
| `CORS_ORIGINS` | Backend | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins (no wildcard in production) |
| `MEDIA_STORAGE_ROOT` | Backend | `./storage/media` (`/app/storage/media` in Docker) | Root directory for `LOCAL_PRIVATE_V1` proof & post media |
| `REALTIME_ENABLED` | Backend | `false` | Set `true` to enable the Socket.IO realtime server |
| `MESSENGER_ENABLED` | Backend | `false` | Set `true` to enable realtime Messenger events |
| `GEMINI_API_KEY` | Backend | *(unset)* | Server-side API key for Fox AI Studio (`gemini-3.5-flash-lite`); **returns HTTP `503` when unconfigured** |
| `VITE_API_BASE_URL` | Frontend | `/api/v1` | Base API path used by the frontend HTTP client |
| `VITE_DATA_MODE` | Frontend | `hybrid` | `live` for strict API mode; `hybrid` for live + preview fallback |
| `VITE_MESSENGER_LIVE` | Frontend | `false` | Set `true` to enable live Messenger UI when backend flags are active |

### Further Documentation

- [Docker Compose Stack](./docker-compose.yml) & [Docker Environment Template](./.env.docker.example)
- [Backend Environment Template](./backend/.env.example) & [Prisma Schema](./backend/prisma/schema.prisma)
- [Frontend Environment Template](./front-end/.env.example)
- [Apache NiFi QA Compose](./infra/nifi/compose.qa.yml) & [NiFi Flow Definition](./infra/nifi/flow.json)
- [Mobile UI Prototype Guide](./mobile/README.md)

---

## Roadmap

- **AI Chat** — *In Development* (conversational companion mode alongside Fox AI Studio).
- **Voice Assistant** — Planned hands-free voice interaction for quest check-ins and focus sessions.
- **AI Semantic Proof Review** (`ADVISORY_DEFERRED`) — Optional semantic evaluation of submitted proof media beyond cryptographic and perceptual-hash checks.
- **Mobile Live Backend Sync** — Connecting the `mobile/` prototype directly to the production REST and Socket.IO APIs.
