# INT-01F — Friends API & Lifecycle Reconciliation Report

## 1. Completed End-to-End Friends Lifecycle
All endpoints are authenticated (`authenticate`) and enforce server-side pair advisory locking (`pg_advisory_xact_lock`) and active-user validation:

| Capability | Endpoint | Authorization & Guard |
| --- | --- | --- |
| Search users | `GET /api/v1/friends/search?q=` | Hides self & bidirectionally blocked users; masks avatar if non-friend and `privacyMode !== PUBLIC` |
| List accepted friends | `GET /api/v1/friends` | Returns `ACCEPTED` friends with authorized profile & level |
| Send friend request | `POST /api/v1/friend-requests` | Blocks self-request (`400`), active-user check (`404`), duplicate pending/accepted (`400`), bidirectional block (`403`), pair-locked against simultaneous 2-way requests |
| List incoming/outgoing | `GET /api/v1/friend-requests?type=incoming\|outgoing` | Scoped to authenticated user |
| Accept / Reject | `POST /api/v1/friend-requests/:requestId/accept\|reject` | Receiver-only (`404` otherwise), atomic status transition |
| **Cancel outgoing request** | `DELETE /api/v1/friend-requests/:requestId` | Requester-only (`404` otherwise), pair-locked atomic delete |
| Remove friend | `DELETE /api/v1/friends/:friendId` | Accepted friendship only |
| Block user | `POST /api/v1/friends/:friendId/block` | Blocks self-block (`400`), revokes friendship & Social/Profile/Media visibility immediately |
| **List blocked users** | `GET /api/v1/friends/blocked` | Returns users blocked by current user (`requesterId = userId, status = BLOCKED`) |
| **Unblock user** | `POST /api/v1/friends/:friendId/unblock` & `DELETE /api/v1/friends/:friendId/block` | Blocker-only (`404` otherwise); transitions to `DECLINED` without auto-restoring friendship |
| **Friend Profile** | `GET /api/v1/friends/:friendId/profile` | Strict SRS allowlist; `403` when blocked |
| Poke | `POST /api/v1/pokes` | Accepted friends only, 60-minute cooldown |
