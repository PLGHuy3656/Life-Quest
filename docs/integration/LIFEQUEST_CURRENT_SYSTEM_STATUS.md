# LifeQuest — Current System Status (Post-MERGE-05 Primary Cutover)

## 1. Git Baseline
- **`origin/main`:** `eebb91325ea724f458979db9f6618cbe275d1d2f` (untouched)
- **`origin/develop`:** `a63ff55e586e97f441e23fe0d2554df9e26761d2` (includes MERGE-04 PR #37 + INT-01M Frozen Mobile PR #38)
- **Local MERGE-05 UAT Candidate (`integration/merge05-mascot-ai`):** Active in `D:\Development\LifeQuest_Worktrees\Merge05`, deployed on Primary (`D:\Development\LifeQuest_Integration`), **NOT pushed remotely**.

## 2. Primary Runtime (`D:\Development\LifeQuest_Integration`)
- **Web App:** `http://127.0.0.1:45531` (`nginx:alpine`, healthy, `/api/v1/internal/` blocked with `403`)
- **Backend API:** `http://127.0.0.1:45532` (`lifequest-primary-backend:merge05`, healthy, `NODE_ENV=production`, `ALLOW_TEST_CLOCK` unset)
- **Database:** PostgreSQL 18 (`lifequest_uat01`, **25/25 canonical migrations**, `0` drift, `34` users, `43` media files with `0` SHA-256 diffs)
- **Event Pipeline:** Apache NiFi 2.13.0 (`https://127.0.0.1:45580`, healthy, **`7/7` processors `RUNNING`**, `0` DLQ)
- **pgAdmin:** `http://127.0.0.1:45535` (HTTP 200)
- **AI Studio Provider Status:** `CONFIG_REQUIRED` (honest; set `GEMINI_API_KEY` or `OPENAI_API_KEY` in `.env.docker.local` to enable live LLM generation).
