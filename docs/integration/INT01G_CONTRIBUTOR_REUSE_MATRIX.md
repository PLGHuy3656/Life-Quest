# INT-01G Contributor Reuse Matrix

**Checkpoint:** `INT-01G` — Albums, Moments, Memories & Private Media Library  
**Implementation Branch:** `integration/albums-moments-memories` (from published `origin/develop` `f42ba99db280cdc03bdd7d63eb8f95c4c606c917`)  
**Migration Baseline -> Target:** `20 -> 21` (`20261202150000_int01g_albums_moments_media_library`)

## 1. Contributor Source Audit

| Source Branch / Module | Owner / Contributor | Inspected Assets | Reuse Decision | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| `origin/develop` (`f42ba99d`) — `backend/src/modules/media/*` | TV1 (Huynh Van Kha) & TV4 (Foxber3656) | `mediaStorageAdapter.js`, `mediaService.js`, `mediaRoute.js`, `LOCAL_PRIVATE_V1` | **Reused Directly** | Frozen private local storage architecture (`/app/storage/media` + PostgreSQL `Media` metadata, zero byte duplication, zero Cloudinary/S3/MinIO). Extended strictly with resource-specific ACL routes (`/media/albums/:albumId/media/:mediaId`, `/media/moments/:momentId`) and owner library endpoints (`/media/library`, `/media/proofs/history`). |
| `origin/develop` (`f42ba99d`) — `backend/src/common/events/*` | TV1 (Huynh Van Kha) | `eventTypes.js`, `registerNotificationListeners.js` | **Reused & Extended** | Reused Notification V1 EventBus pipeline for `MOMENT_SHARED` (`moment.shared`) and `ALBUM_SHARED` (`album.shared`) events. |
| `origin/develop` (`f42ba99d`) — `front-end/src/features/profile/*` & `front-end/src/features/album/*` | TV4 (Foxber3656 / Phạm Lê Gia Huy) | `ProfileBoundaryPage.tsx`, `LiveFriendProfileView.tsx`, `AlbumPage.tsx`, `usePrivatePhoto.ts`, `PrivateAvatar.tsx` | **Reused & Wired Live** | Preserved Warm Companion visual design and unauthenticated mock preview paths (so all 172 Vitest + 47 Playwright Mocked tests remain green) while replacing authenticated Owner Album/Moments tabs, `/album`, and Friend Profile Album/Moments tabs with real PostgreSQL-backed components. |
| `origin/be_api_social` (`632a0343`) | TV3 (VKhamNguyen) | Social posts, reactions, comments, saved posts | **Preserved & Isolated** | No PostgreSQL `Album` or `Moment` module existed on `be_api_social`. Preserved `SavedPost` private reference isolation (`GET /api/v1/feed/saved`) and ensured saved foreign posts never enter the owner's `Media` library. |
| `origin/feat/duo-social-audio` (`57a72e35`) | TV3 (VKhamNguyen) | `MemoriesCinemaCard.tsx` | **Not Reused (Stub)** | Audited and confirmed `MemoriesCinemaCard.tsx` is a client-side AI collage UI stub without real PostgreSQL backing. Replaced with real server-derived retrospective timeline (`GET /api/v1/memories`). |

## 2. Architecture Boundaries Preserved

- **Storage:** Strictly `LOCAL_PRIVATE_V1` — zero Cloudinary, S3, MinIO, or public static uploads.
- **Byte Deduplication:** Albums and Moments reference existing `Media.id` rows (`onDelete: Restrict`); adding a completion proof to an album or sharing a photo as a Moment never duplicates image bytes on disk.
- **Rewards & Gamification:** Albums, Moments, and Memories award `0 XP` and `0 Coins`; removing album items or deleting albums/moments never alters `QuestProof`, `ProofConsumption`, XP, or Coins.
