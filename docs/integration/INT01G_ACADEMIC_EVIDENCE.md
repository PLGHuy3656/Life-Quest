# INT-01G Academic Evidence

**Project:** LifeQuest  
**Checkpoint:** `INT-01G` — Albums, Moments, Memories & Private Media Library  
**Implementation Branch:** `integration/albums-moments-memories`

## 1. Engineering Decisions & Architectural Evidence

1. **Zero-Duplication Private Media Architecture (`LOCAL_PRIVATE_V1`):**
   - Rather than copying image bytes when organizing photos into Albums or sharing Moments, `AlbumItem` and `Moment` store foreign-key references (`mediaId`) to the canonical `Media` table with `ON DELETE RESTRICT`.
   - This guarantees zero storage amplification on `/app/storage/media` and prevents accidental cascade deletion of `QuestProof` or `ProofConsumption` audit records.
2. **Resource-Specific Access Control (Least Privilege):**
   - Base media retrieval (`GET /api/v1/media/:mediaId`) remains strictly owner-only.
   - Shared friend access is mediated exclusively through scoped ACL endpoints (`GET /api/v1/media/albums/:albumId/media/:mediaId` and `GET /api/v1/media/moments/:momentId`) that dynamically verify both resource visibility (`FRIENDS`), active membership/non-deletion, and current `ACCEPTED` friendship status on every request, returning `Cache-Control: private, no-store`.
3. **Real Server-Derived Retrospective Timeline:**
   - `GET /api/v1/memories` aggregates real persisted `QuestExecution`, `QuestProof`, `Moment`, `SocialPost`, and `UserAchievement` rows in PostgreSQL rather than fabricating client-side milestones or requiring scheduled summary batch jobs.

## 2. Automated Test & Visual Evidence

- **Backend 20-Scenario Acceptance Suite:** `backend/tests/integration/int01gAlbumsMomentsMemories.test.mjs` — **PASS** (verified inside full `34/34` integration run).
- **Browser Live E2E Suite:** `front-end/e2e-live/int01g-albums-moments-memories.live.spec.ts` — **PASS** (verified inside single uninterrupted `30/30` Playwright Live run, `0` retries).
- **Captured Live Screenshots (Visually Inspected):**
  - `docs/integration/screenshots/int01g/01-owner-album-detail-desktop.png` (Owner Album detail, Library picker, Cover badge, `PRIVATE` default)
  - `docs/integration/screenshots/int01g/02-owner-moments-desktop.png` (Owner Moments composer, notice & history)
  - `docs/integration/screenshots/int01g/03-owner-memories-desktop.png` (Real Memories summary cards & chronological timeline)
  - `docs/integration/screenshots/int01g/04-friend-album-detail-desktop.png` (Friend Profile authorized `FRIENDS` album detail, zero owner controls, `PRIVATE` album hidden)
  - `docs/integration/screenshots/int01g/05-friend-moments-narrow.png` (Friend Profile Moments on narrower `900x760` viewport)
