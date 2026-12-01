# INT-02F — Media, Task Proof, Moments & Album Integration Readiness Assessment

**Prepared During:** `INT-02E` (Audit & Planning Only — **NO binary storage implemented in INT-02E**)

---

## 1. Current State Audit (What Exists vs What Is Missing)

### Existing Backend Models & Contracts
- `SocialPost`: `id`, `userId`, `postType` (`MANUAL | QUEST_COMPLETED | ACHIEVEMENT_UNLOCKED | STREAK_MILESTONE`), `visibility` (`PUBLIC | FRIENDS | PRIVATE`), `sourceType`, `sourceId`, `caption`, `deletedAt`. **Has NO `mediaUrls` or `MediaAsset` relation yet.**
- `Proof` (`backend/src/modules/proofs/`): Stores execution proof records (`fileUrl`, `proofType`), currently accepting URL/metadata strings without a dedicated binary upload / signed-URL storage pipeline.
- `Album` / `Moment` / `SavedPost`: **No dedicated `Album`, `AlbumItem`, `Moment`, or `MediaAsset` database tables exist in `backend/prisma/schema.prisma` yet.**

### Existing Frontend UI Ready for `INT-02F`
- `front-end/src/features/dashboard/media/{mediaValidation,SocialMediaGrid,SocialMediaLightbox,SocialImagePreview}.tsx` — Already implements client-side MIME/size validation, multi-image adaptive grid (`+N` overflow), lightbox keyboard navigation, and `URL.revokeObjectURL` memory safety.
- `front-end/src/features/calendar/CalendarDailyAgendaPanel.tsx` — Already renders honest empty Moment strip (`Chưa có ảnh khoảnh khắc — chờ Backend Media API`).
- `front-end/src/features/work/QuestMomentsGallery.tsx` — Ready to consume real authorized proof/moment media items.

---

## 2. Architectural Requirements for `INT-02F`

1. **Private Binary Object Storage (No Public Buckets):**
   - Local Docker-compatible object storage (e.g., MinIO / S3-compatible or authenticated local media service) with **private ACL by default**.
   - Time-limited signed URLs or authenticated streaming proxy (`GET /api/v1/media/:id`) enforcing the exact same ownership + `Friendship` + `BLOCKED` authorization checks as `SocialPost` and `QuestExecution`.
2. **Schema Migration Scope (Requires PO Approval in `INT-02F`):**
   - `MediaAsset` (`id`, `ownerId`, `storageKey`, `mimeType`, `sizeBytes`, `width`, `height`, `thumbnailKey`, `visibility`, `createdAt`, `deletedAt`).
   - Join/reference columns for `SocialPostMedia` (Moments & photo posts), `ExecutionProof` attachment linking, and `Album` / `AlbumItem` (private vs friend-shared albums).
3. **Strict Privacy Separation:**
   - **Task Proof photos remain strictly private to the owner by default** and must NEVER be auto-published to the Social Feed without explicit user action.
   - Deleting a post or unfriending/blocking must immediately revoke access to associated private/friends-only media.
4. **Thumbnail & Validation Pipeline:**
   - Server-side MIME sniffing (magic bytes), size limits, EXIF metadata stripping (GPS/camera privacy), and thumbnail generation.

---

## 3. Readiness Verdict for `INT-02F`
- **Ready to plan and scope in `INT-02F`:** All Social authorization foundations (`Friendship`, `BLOCKED`, `ensureCanViewPost`, `SocialPost` CRUD, Notification routing) are now live and verified in `INT-02E`.
- **No premature implementation leaked into `INT-02E`:** Zero binary storage containers, zero fabricated image URLs, and zero unauthorized schema migrations were introduced.
