# LifeQuest — Current System Status (Post-MERGE-05-R1)

## 1. Git Baseline
- **`origin/main`:** `eebb91325ea724f458979db9f6618cbe275d1d2f` (untouched)
- **`origin/develop`:** `a63ff55e586e97f441e23fe0d2554df9e26761d2` (MERGE-04 PR #37 + INT-01M Frozen Mobile PR #38)
- **Local MERGE-05-R1 Candidate (`integration/merge05-mascot-ai`):** Active in `D:\Development\LifeQuest_Worktrees\Merge05`, deployed on Primary (`D:\Development\LifeQuest_Integration`), **NOT pushed remotely**.

## 2. Primary Runtime (`D:\Development\LifeQuest_Integration`)
- **Web App:** `http://127.0.0.1:45531` (`nginx:alpine`, healthy, Fox AI Studio overlay live, `/api/v1/internal/*` blocked `403`)
- **Backend API:** `http://127.0.0.1:45532` (`lifequest-primary-backend:merge05`, healthy, `NODE_ENV=production`, `ALLOW_TEST_CLOCK` unset)
- **AI Provider Status:** **`READY`** (`GEMINI` / `gemini-3.5-flash-lite`, key stored strictly in gitignored `.env.docker.local`)
- **Database:** PostgreSQL 18 (`lifequest_uat01`, **25/25 canonical migrations**, `0` drift, `43/43` media SHA-256 intact)
- **Event Pipeline:** Apache NiFi 2.13.0 (`https://127.0.0.1:45580`, healthy, **`7/7` processors `RUNNING`**)
- **pgAdmin:** `http://127.0.0.1:45535` (HTTP 200)
