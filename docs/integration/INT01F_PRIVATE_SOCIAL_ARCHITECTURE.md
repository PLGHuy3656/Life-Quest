# INT-01F — Private Social Architecture

LifeQuest Social operates as a **private, friend-centric social network** (Facebook/Locket model) anchored in PostgreSQL (`SocialPost`, `SocialPostMedia`, `SavedPost`, `PostReaction`, `PostComment`) and `LOCAL_PRIVATE_V1` Media storage.

## Core Endpoints
- `GET /api/v1/feed` — Authorized feed (`PUBLIC` + own posts + accepted friends' `FRIENDS` posts; excludes all bidirectionally blocked users; sanitizes embedded `sharedPost` per viewer).
- `GET /api/v1/feed/saved` — Saved posts dynamically filtered by current live visibility & block rules.
- `POST /api/v1/posts` — Creates text-only, image-only, mixed text+image, or explicit proof-sharing posts (`sourceType: 'EXECUTION_PROOF'`); rejects empty posts (`400 POST_EMPTY`).
- `GET /api/v1/posts/:postId` / `PATCH` / `DELETE` — Authorized detail, owner-only edit, owner-only soft-delete.
- `GET /api/v1/posts/:postId/media/:mediaId/content` — Authorized private image streaming via `readStoredPhoto(media, true)` with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
- `POST /api/v1/posts/:postId/reactions` / `DELETE` — Toggle/remove reactions with `@@unique([postId, userId, reactionType])`.
- `GET /api/v1/posts/:postId/comments` / `POST` / `DELETE /api/v1/comments/:commentId` — Soft-deleted comment counts accurately excluded.
- `POST /api/v1/posts/:postId/save` / `DELETE` — Toggle/remove saved post with `@@unique([userId, postId])`.
- `POST /api/v1/posts/:postId/share` — Creates a `SHARED` post referencing `sharedPostId` without ever escalating original privacy.
