# LifeQuest — Current System Status

**Updated:** 2026-12-02 (Post MERGE-04 + Collaboration Functional Completeness Cutover)

## Git & Branch State
- **`origin/main`:** `eebb91325ea724f458979db9f6618cbe275d1d2f` (unchanged)
- **`origin/develop` (Published MERGE-04A PR #36):** `1969a264c4adaa8a1fa988f251e447cf56c0bb8b`
- **Local `INT-01E` Branch:** `integration/notification-outbox-nifi-v2` (`80abe35b0f58e65773dbb86108abbffc09cecab3`)
- **Local Collaboration Completeness Branch:** `integration/collab-completeness` (normal-merged into `integration/merge04-notification-infrastructure`)
- **Local `MERGE-04` Combined Candidate Branch (Unpublished — Awaiting Owner UAT):** `integration/merge04-notification-infrastructure`

## Primary Runtime (`D:\Development\LifeQuest_Integration`)
- **Web App:** `http://127.0.0.1:45531` (HTTP 200, `frontend` healthy)
- **Backend API:** `http://127.0.0.1:45532` (HTTP 200, `lifequest-primary-backend:merge04-collab` healthy, `NODE_ENV=production`, `OUTBOX_V2_ENABLED=true`, `ALLOW_TEST_CLOCK` unset)
- **Apache NiFi 2.13.0:** `https://127.0.0.1:45580/nifi/` (`lifequest-primary-nifi-1` healthy, 7/7 processors `VALID & RUNNING` including `group_quest.*` routing)
- **Database:** PostgreSQL 18 (`lifequest_uat01`), **25** canonical migrations applied (`0` drift), `34` Users, `43/43` Media SHA-256 preserved, `37` historical V1 Notifications (`10` read) preserved.
- **pgAdmin:** `http://127.0.0.1:45535` (HTTP 200)
- **QA Containers:** Stopped (`lifequest-codex-qa-postgres-1`, `lifequest-int01e-qa-nifi-1`).

## Next Milestone
- **Current Gate:** Combined Owner Manual UAT for `MERGE-04` (Apache NiFi Production Pipeline + Daily Challenge Execution & Proof + Group Quest Assignment & RBAC).
- **Deferred (Not Started):** `INT-01K`, `INT-01L`, Mascot/AI expansion, `main` release.
