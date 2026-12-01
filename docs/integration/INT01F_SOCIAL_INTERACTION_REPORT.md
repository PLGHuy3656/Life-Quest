# INT-01F — Social Interaction Report

- **Reactions (Like / Unlike):** Toggle via `POST /api/v1/posts/:postId/reactions`, duplicate prevention via `@@unique([postId, userId, reactionType])` + `P2002` idempotency guard, live counter `_count.reactions`.
- **Comments:** `GET / POST /api/v1/posts/:postId/comments` and `DELETE /api/v1/comments/:commentId` (soft-delete excluded from `_count.comments`).
- **Save / Unsave & Saved Feed:** `POST / DELETE /api/v1/posts/:postId/save` (`@@unique([userId, postId])`) + `GET /api/v1/feed/saved` wired to the `"Bảng tin" / "Đã lưu"` tab in `LiveSocialFeedPanel.tsx`.
- **Authorized Post Sharing:** `POST /api/v1/posts/:postId/share` wired to the `"Chia sẻ"` button in `LiveSocialFeedPanel.tsx` with embedded `sharedPost` card and privacy-safe `sharedPostUnavailable` fallback.
- **Messenger-Dependent Share Actions:** Explicitly deferred to `INT-01J` (Codex Messenger / Socket.IO track).
