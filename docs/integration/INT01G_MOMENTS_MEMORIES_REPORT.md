# INT-01G Moments & Memories Report

**Checkpoint:** `INT-01G`  
**Branch:** `integration/albums-moments-memories`

## 1. Moments (Locket-Inspired Close-Friend Photo Sharing)

- **Retention Policy:** Moments are persisted in PostgreSQL (`Moment` table with soft-delete `deletedAt`) until explicitly deleted by the author — no invented destructive auto-expiry or background deletion cron.
- **Endpoints:**
  - `POST /api/v1/moments` — creates a Moment from an uploaded or existing eligible owned `mediaId` (zero byte duplication), optional caption, and `FRIENDS` / `PRIVATE` visibility. Emits `MOMENT_SHARED` (`moment.shared`) Notification V1 to accepted friends when `visibility === 'FRIENDS'`.
  - `GET /api/v1/moments` — owner's complete Moment history (both `FRIENDS` and `PRIVATE`).
  - `GET /api/v1/moments/feed` — chronological feed of active `FRIENDS` Moments from accepted friends (plus own Moments), respecting unfriend/block revocations immediately.
  - `GET /api/v1/moments/user/:userId` — authorized `FRIENDS` Moments for a specific friend's profile (`403` for non-friends/blocked).
  - `DELETE /api/v1/moments/:momentId` — soft-deletes the Moment (`deletedAt = now()`) while preserving the underlying `Media` bytes (`onDelete: Restrict`).
  - `GET /api/v1/media/moments/:momentId` — resource-specific binary ACL endpoint returning `Cache-Control: private, no-store` JPEG bytes only to the owner or an accepted friend when `visibility === 'FRIENDS'` and `deletedAt IS NULL`.
- **Frontend Surfaces:**
  - Owner Profile **Moments** tab (`LiveOwnerMomentsPanel.tsx`): upload new photo or pick from Personal Media Library, caption, `FRIENDS` / `PRIVATE` selector, Friends' Moments feed, Own Moments history, delete own Moment, and Lightbox.
  - Friend Profile **Moments** tab (`LiveFriendMediaPanel.tsx`): authorized `FRIENDS` Moments with Lightbox and zero owner controls.
  - Dashboard (`DashboardMomentsStrip.tsx`): compact live Friends' Moments strip rendered only when real friend Moments exist (zero fabricated activity).

## 2. Memories (Real Retrospective Chronological Timeline)

- **Endpoint:** `GET /api/v1/memories` (`albumsService.getMemories`)
- **Real PostgreSQL Sources:**
  - Completed Tasks & Habits (`QuestExecution` with `status = 'COMPLETED'`, linked proof thumbnail if present, deep-link route `/work/tasks/:questId`).
  - Own non-deleted Moments (`Moment`).
  - Own Social Posts (`SocialPost`).
  - Unlocked Achievements (`UserAchievement`).
- **Summary Counts:** Authoritative counts of completed activities, proofs, moments, albums, and achievements — zero fake milestones and zero unnecessary background cron jobs.
- **Frontend Surface:** **Kỷ niệm** sub-tab inside `LiveOwnerAlbumsPanel.tsx` (Owner Profile **Album** tab and `/album/timeline`), with real summary cards, chronological timeline cards, Lightbox image preview, and direct navigation (`Xem chi tiết →`) to historical `/work/tasks/:questId` pages.
