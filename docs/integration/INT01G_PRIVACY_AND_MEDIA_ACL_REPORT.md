# INT-01G Privacy & Media ACL Report

**Checkpoint:** `INT-01G`  
**Branch:** `integration/albums-moments-memories`

## 1. Resource-Specific Private Media ACL Matrix

| Endpoint | Owner | Accepted Friend | Unfriended / Non-Friend | Blocked User | Unauthenticated |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `GET /api/v1/media/:mediaId` | `200` | `404` (owner-only preserved) | `404` | `404` | `401` |
| `GET /api/v1/media/library` | `200` (own eligible only) | N/A (scoped to `req.user.id`) | N/A | N/A | `401` |
| `GET /api/v1/media/proofs/history` | `200` (own proofs only) | N/A (scoped to `req.user.id`) | N/A | N/A | `401` |
| `GET /api/v1/media/albums/:albumId/media/:mediaId` (`PRIVATE`) | `200` | `404` | `404` | `404` | `401` |
| `GET /api/v1/media/albums/:albumId/media/:mediaId` (`FRIENDS`) | `200` | `200` | `404` | `404` | `401` |
| `GET /api/v1/media/moments/:momentId` (`PRIVATE`) | `200` | `404` | `404` | `404` | `401` |
| `GET /api/v1/media/moments/:momentId` (`FRIENDS`) | `200` | `200` | `404` | `404` | `401` |
| `GET /api/v1/albums/user/:userId` | `200` | `200` (`FRIENDS` only) | `403` | `403` | `401` |
| `GET /api/v1/moments/user/:userId` | `200` | `200` (`FRIENDS` only) | `403` | `403` | `401` |

## 2. Security & Isolation Guarantees Verified

1. **Owner-Only Base Media Preserved:** `GET /api/v1/media/:mediaId` was NOT weakened. Friend access to album or moment images works strictly through `/api/v1/media/albums/:albumId/media/:mediaId` and `/api/v1/media/moments/:momentId`.
2. **Route Ordering Safety:** Static routes `GET /api/v1/media/library` and `GET /api/v1/media/proofs/history` are mounted ahead of parameterized `/proofs/:mediaId` and `/:mediaId` in `mediaRoute.js`.
3. **Media Eligibility Enforcement:** `assertEligibleOwnedMediaTx` rejects:
   - Avatars (`storageKey` starting with `avatars/`) -> `400 MEDIA_INELIGIBLE`
   - Messenger attachments (`storageKey` starting with `messages/` or linked `MessageAttachment`) -> `400 MEDIA_INELIGIBLE`
   - Foreign media (`ownerUserId !== userId`, including media from other users' `SavedPost` entries) -> `403 FORBIDDEN`
4. **Immediate Revocation:** Unfriending or blocking immediately revokes access to both `FRIENDS` Album metadata/media and `FRIENDS` Moment metadata/media; removing a photo from an album immediately returns `404` on `/media/albums/:albumId/media/:mediaId` for friends while keeping `/media/:mediaId` intact for the owner.
5. **No Byte Duplication & Non-Cascading Delete:** `AlbumItem` and `Moment` use `onDelete: Restrict` on `Media`. Deleting an album, removing an item, or deleting a moment never deletes `Media`, `QuestProof`, or `ProofConsumption` rows or underlying disk bytes.
6. **Frontend URL Allowlist:** `privatePhotoUrl` in `front-end/src/services/api/mediaApi.ts` strictly allowlists only `/api/v1/media/:uuid`, `/api/v1/media/proofs/:uuid?messageId=:uuid`, `/api/v1/media/albums/:uuid/media/:uuid`, `/api/v1/media/moments/:uuid`, and `/api/v1/posts/:uuid/media/:uuid/content`, loaded via authenticated `Authorization: Bearer` blob fetch (`usePrivatePhoto`).
