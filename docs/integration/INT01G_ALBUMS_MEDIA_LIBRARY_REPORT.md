# INT-01G Albums & Private Media Library Report

**Checkpoint:** `INT-01G`  
**Branch:** `integration/albums-moments-memories`

## 1. Personal Media Library & Proof Photo Library

- **`GET /api/v1/media/library`** (`albumsService.listPersonalMediaLibrary`):
  - Returns only `READY`, non-deleted `Media` rows owned by `req.user.id` (completion proofs, social uploads, album/moment uploads).
  - Explicitly excludes `avatars/*`, `messages/*`, `MessageAttachment` records, and other users' `SavedPost` media.
  - Supports source filtering (`ALL`, `PROOF`, `SOCIAL`, `MOMENT`, `ALBUM`) and pagination.
- **`GET /api/v1/media/proofs/history`** (`albumsService.listProofPhotoLibrary`):
  - Returns the owner's real completion proof history joined with `QuestExecution` and `Quest` (`activityTitle`, `questId`, `classification`, `completedAt`, `proofUrl`).
  - Completely independent of album membership: removing a proof from an album or deleting an album never deletes or hides the proof in `Proof Photo Library`.

## 2. Albums Domain (`backend/src/modules/albums/*`)

- **Schema (`Album`, `AlbumItem`):**
  - `Album.visibility` defaults conservatively to `PRIVATE` (`Visibility` enum: `PRIVATE` | `FRIENDS`).
  - `AlbumItem` enforces `@@unique([albumId, mediaId])` to prevent duplicate entries (`409 ALBUM_ITEM_DUPLICATE`) and `onDelete: Restrict` on `Media` so album deletion can never cascade-delete underlying `Media` or `QuestProof` bytes.
- **Endpoints:**
  - `GET /api/v1/albums` — list owner's albums with cover URL and item count.
  - `POST /api/v1/albums` — create album (defaults to `PRIVATE`).
  - `GET /api/v1/albums/user/:userId` — list a friend's `FRIENDS`-visible albums (strictly excludes `PRIVATE`; rejects non-friends/blocked users with `403`).
  - `GET /api/v1/albums/:albumId` — album detail with authorized items; strips private `ownerProofMeta` (`questId`/`executionId`) when viewed by a friend.
  - `PATCH /api/v1/albums/:albumId` — rename, edit description, set `coverMediaId` (validated against album items), or toggle `PRIVATE` ↔ `FRIENDS` (emits `ALBUM_SHARED` Notification V1 on `PRIVATE -> FRIENDS`).
  - `DELETE /api/v1/albums/:albumId` — deletes only `Album` and `AlbumItem` rows inside a transaction; underlying `Media`, `QuestProof`, and `ProofConsumption` remain untouched.
  - `POST /api/v1/albums/:albumId/items` — attaches eligible owned `mediaId` without duplicating bytes; rejects avatars, Messenger attachments, and foreign media.
  - `DELETE /api/v1/albums/:albumId/items/:itemId` — removes only the `AlbumItem` association and promotes the next item if the removed photo was the cover.
  - `POST /api/v1/albums/:albumId/upload` — uploads a new image via `LOCAL_PRIVATE_V1` and attaches it to the album.

## 3. Frontend Integration

- **`LiveOwnerAlbumsPanel.tsx`** wired into Owner Profile **Album** tab (`ProfileBoundaryPage.tsx`) and `/album` (`AlbumPage.tsx`) when authenticated:
  - Unified 4-subtab hub: **Album**, **Thư viện ảnh**, **Ảnh minh chứng**, **Kỷ niệm**.
  - Full Album CRUD, `PRIVATE` default + explicit `FRIENDS` opt-in, cover photo selection (`★ Ảnh bìa`), Library/Proof picker with duplicate protection (`✓ Đã có`), direct upload, safe item removal, safe album delete, and full-size authenticated Lightbox (`MediaLightboxModal`).
- **`LiveFriendMediaPanel.tsx`** wired into `LiveFriendProfileView.tsx` **Album** tab:
  - Displays only authorized `FRIENDS` albums with cover, detail grid, and Lightbox; zero owner edit/delete/upload controls; never leaks `PRIVATE` albums or proof metadata.
