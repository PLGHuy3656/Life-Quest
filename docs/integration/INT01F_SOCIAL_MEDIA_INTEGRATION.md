# INT-01F — Shared Media & Explicit Proof-Sharing Integration

- **Storage Architecture Preserved:** `LOCAL_PRIVATE_V1` on `/app/storage/media` (Docker Named Volume). Zero Cloud Storage, zero MinIO, zero S3, zero `backend/uploads/` raw disk folders.
- **Social Photo Upload (`POST /api/v1/media/social`):**
  - Validates JPEG/PNG/WebP up to 8 MB, normalizes via `sharp` (strips EXIF, max 2400×2400 JPEG), stores under `social/<userId>/<uuid>.jpg`.
  - **Exempt from `ProofConsumption` Duplicate Guard:** Uploading a photo previously used as a Task/Habit proof succeeds normally for Social posts.
  - Direct `/api/v1/media/:id` access is owner-only (for composer preview); viewers fetch via `/api/v1/posts/:postId/media/:mediaId/content` under post authorization.
- **Explicit User-Authorized Proof Sharing:**
  - `POST /api/v1/posts` with `sourceType: 'EXECUTION_PROOF'` and `sourceId: executionId` verifies the user owns that `COMPLETED` execution and links its existing proof `mediaId` in `SocialPostMedia`.
  - **No physical byte duplication**, **no execution status change**, **0 extra XP/Coin**, and **instant revocation** if the post is deleted or friendship/block changes.
