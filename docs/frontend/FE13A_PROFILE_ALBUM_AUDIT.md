# LIFEQUEST — FE-13A + FE-14A: PROFILE & ALBUM AUDIT

**Date:** 2026-11-26  
**Audit Mode:** LOCAL-ONLY, READ-ONLY source inspection  
**Frontend Workspace:** `D:\Development\LifeQuest_Repo` (branch `fix/FE`)  
**Backend Reference (Read-Only):** `D:\Development\LifeQuest_Integration\backend`

---

## 1. Executive Verdict

| Functional Area | Status | Evidence Summary |
| :--- | :---: | :--- |
| **Own Profile (View & Local/Live Edit)** | **PARTIAL** | `/profile` (`ProfileBoundaryPage.tsx`) + `SettingsPage.tsx` exist. Backend `GET/PATCH /api/v1/users/me` supports `displayName`, `bio`, `title` only; avatar, cover, location, focus goal, pinned badges, and Fox equipment persistence are missing from `UserProfile`. |
| **Friend Profile (`/profile/:userId`)** | **MISSING** | No `/profile/:userId` route or Frontend client for `GET /api/v1/users/:userId`. Backend `GET /api/v1/users/:userId` is unauthenticated public-only and does not evaluate friendship status or friend-scoped fields. |
| **Non-Friend Profile & Privacy Gating** | **MISSING** | No relationship-aware profile projection (`SELF` vs `FRIEND` vs `NON_FRIEND` vs `BLOCKED`) or friend-request CTA flow on profile pages. |
| **Album & Adventure Memory Journal (FE-14A)** | **MISSING** | Zero Album routes, components, API endpoints, or Prisma `Album`/`AlbumItem` tables. `Media` and `QuestProof` exist in Prisma, but no media upload/presigned URL endpoint exists yet. |
| **Media Security & Cross-Context Reuse** | **BLOCKED** | No server-side media upload or signed access authorization exists; `SocialPost` has no `Media` join table; friendship revocation does not cascade to signed media URLs. |

---

## 2. FE-13A — Current Profile Implementation Audit

### 2.1 Audited Files
- **Frontend Routes & Components:**
  - `front-end/src/app/router.tsx` (`/profile` → `ProfileBoundaryPage`, `/settings` → `SettingsPage`; no `/profile/:userId` route)
  - `front-end/src/features/profile/ProfileBoundaryPage.tsx` & `ProfileEditModal.tsx`
  - `front-end/src/features/settings/SettingsPage.tsx` (server-backed `displayName`, `title`, `bio` + `UserSettings` `timezone`, `language`, `privacyMode`, `notificationEnabled`)
  - `front-end/src/components/shell/DesktopHeader.tsx` (header avatar & dropdown linking to `/profile`, `/settings`, `/wardrobe`)
  - `front-end/src/stores/authStore.ts`, `front-end/src/stores/mockProfileStore.ts`
  - `front-end/src/services/api/usersApi.ts` (`getMe`, `updateMe`, `getMySettings`, `updateMySettings`)
  - `front-end/src/services/api/socialContracts.ts` (`FUTURE_PROFILE_BOUNDARIES`)
- **Backend Contracts (Read-Only):**
  - `backend/prisma/schema.prisma`: `User`, `UserProfile`, `UserSettings`, `UserGamification`, `UserAchievement`, `UserInventory`, `Streak`, `Friendship`, `Challenge`, `Duo`
  - `backend/src/modules/users/usersRoute.js`: `GET/PATCH /users/me`, `GET/PATCH /users/me/settings`, `GET /users/:userId`
  - `backend/src/modules/friends/friendsRoute.js`: `/friends`, `/friend-requests`, `/pokes`
  - `backend/src/modules/achievements/achievementsRoute.js`: `GET /achievements`, `GET /achievements/me`
  - `backend/src/modules/rewards/rewardsRoute.js`: `GET /rewards`, `POST /rewards/:id/purchase`, `GET /inventory`, `POST /inventory/:id/equip`, `POST /inventory/:id/unequip`

### 2.2 Capability Coverage Matrix (8 Required Checks)

| # | Capability | Status | Current Implementation & Gap |
| :-: | :--- | :---: | :--- |
| 1 | **Viewing own profile** | **PARTIAL** | `/profile` displays identity, stats, achievements, and mock friends. Live data only reads `users/me` + `today`; achievements and inventory are not yet wired to Backend `/achievements/me` or `/inventory`. |
| 2 | **Viewing a friend's profile** | **MISSING** | No `/profile/:userId` route in `router.tsx`. No Frontend API wrapper for `GET /api/v1/users/:userId`. Backend `GET /users/:userId` lacks optional auth context to distinguish `FRIEND` from `NON_FRIEND`. |
| 3 | **Viewing a non-friend profile** | **MISSING** | No non-friend restricted view, no "Kết bạn / Đã gửi lời mời / Chặn" action state on profile, and no server-side field redaction based on `UserSettings.privacyMode` (`PRIVATE` / `FRIENDS` / `PUBLIC`). |
| 4 | **Editing own profile** | **PARTIAL** | `SettingsPage.tsx` calls live `PATCH /api/v1/users/me` for `displayName`, `bio`, `title`. `ProfileEditModal.tsx` edits extended fields (`avatar`, `coverTheme`, `location`, `focusGoal`, `pinnedAchievementIds`, privacy toggles) in local mock store only — those fields do not exist in `UserProfile` schema yet. |
| 5 | **Displaying the user's Fox** | **PARTIAL** | `/profile` renders a static Fox image (`fox_poster.png` or Fox V2 WebP preset). Live 3D Fox V2 exists in `FoxCompanionRail` (right rail) and `WardrobePage` (single-WebGL budget). |
| 6 | **Displaying cosmetic equipment** | **MISSING** | `WardrobePage` equips cosmetics in client-only preview state (`FoxCosmeticManager`). Backend `UserInventory.equippedAt` exists on integration branch, but neither own profile nor friend profile fetches equipped item IDs to render the user's equipped Fox. |
| 7 | **Viewing another user's shared content** | **MISSING** | No profile tab for shared Moments, shared Quests, or friend-visible Album preview. Backend `GET /api/v1/feed` exists on integration branch, but there is no `GET /api/v1/users/:userId/posts` or `GET /api/v1/users/:userId/albums`. |
| 8 | **Restricting private data** | **PARTIAL** | `ProtectedRoute` + strict `authStore` memory tokens protect routes client-side. Server-side `GET /users/:userId` currently returns public user info without evaluating `UserSettings.privacyMode` or `FriendshipStatus.BLOCKED`. |

### 2.3 Target Architecture: "LifeQuest — Adventurer Profile" (Shared Component Strategy)

One unified route family (`/profile` for `SELF`, `/profile/:userId` for `FRIEND` / `NON_FRIEND`) sharing modular components with an explicit `viewerRelation: 'SELF' | 'FRIEND' | 'NON_FRIEND' | 'PENDING_OUT' | 'PENDING_IN' | 'BLOCKED'` state machine:

| Section | `SELF` | `FRIEND` | `NON_FRIEND` |
| :--- | :--- | :--- | :--- |
| **Fox Showcase (equipped)** | Interactive/static Fox + link to `/wardrobe` | Friend's equipped Fox (read-only) | Default/public Fox (if `privacyMode !== PRIVATE`) |
| **Identity, Level, XP** | Full + Edit Profile CTA | Full (respecting `privacyMode`) | Avatar, displayName, `@handle`, title, level only |
| **Primary Actions** | Edit Profile, Share, Wardrobe | Message (`/messages`), Invite Challenge/Duo, Poke, Unfriend | Add Friend / Cancel Request / Accept Request / Block |
| **Streak & Stats** | Full stats + XP bar | Shown if friend allows streak visibility | Hidden (`PRIVATE`) or Level/Badges summary only |
| **Badge Collection** | All + pin up to 3 | Unlocked & pinned badges | Pinned badges only (if `PUBLIC`) |
| **Album Preview** | Private + Friends + Public | Friends + Public only | Public only (or locked state) |

> **WebGL Constraint:** Never spawn a second WebGL context on `/profile` while `FoxCompanionRail` is mounted. Either hide `FoxCompanionRail` on `/profile` (like `/wardrobe`) to give Adventurer Profile the sole 3D Fox showcase, or render pre-rendered Fox V2 WebP / snapshot portraits on `/profile`.

---

## 3. FE-14A — Album & Media Audit ("Adventure Memory Journal")

### 3.1 Existing Media & Evidence Artifacts

| Layer | Current State | Evidence |
| :--- | :--- | :--- |
| **Database (`schema.prisma`)** | `Media` (id, `ownerUserId`, `storageProvider`, `storageKey`, `originalName`, `mimeType`, `sizeBytes`, `width`, `height`, `status`, `createdAt`, `deletedAt`) and `QuestProof` (`executionId`, `mediaId`, `visibility`, `deletedAt`) **EXIST**. | `backend/prisma/schema.prisma:345-375` |
| **Backend Proof Routes** | `GET/POST /executions/:executionId/proofs`, `DELETE /proofs/:proofId`, `POST /proofs/:proofId/share` **EXIST** (metadata linking only; requires pre-existing `mediaId` UUID). | `backend/src/modules/proofs/proofsRoute.js` |
| **Backend Media Upload API** | **MISSING** — No `POST /api/v1/media/presign` or `POST /api/v1/media/upload` or `GET /api/v1/media/:id/url`. | `backend/src/routes/index.js` (no `/media` router) |
| **Backend Album Tables & API** | **MISSING** — No `Album`, `AlbumItem`, or `GET/POST/PATCH/DELETE /api/v1/albums`. | `backend/prisma/schema.prisma`, `routes/index.js` |
| **Social Post Media Link** | **MISSING** — `SocialPost` only has `sourceType`, `sourceId`, `caption`; no `SocialPostMedia` join table or `mediaIds[]`. | `backend/prisma/schema.prisma:526-541` |
| **Frontend Task Evidence** | **PARTIAL (UI Boundary)** — `TaskDetailPage.tsx` displays an explicit `task-evidence-boundary` noting upload is unavailable; `SocialFeedSection.tsx` has local-only `URL.createObjectURL` multi-image preview & lightbox. | `front-end/src/features/work/TaskDetailPage.tsx`, `front-end/src/services/api/socialContracts.ts` |

### 3.2 Media Entity Relationship Analysis

```
Media (single canonical owned file in object storage, ownerUserId, status)
 ├── QuestProof (executionId, mediaId, visibility: PRIVATE default)
 ├── [MISSING] AlbumItem (albumId, mediaId, caption, takenAt, order, questId?)
 └── [MISSING] SocialPostMedia (postId, mediaId, position)
```

**Safe Cross-Context Reuse Rules:**
1. A single `Media` record CAN be referenced across `QuestProof`, `AlbumItem`, and `SocialPostMedia` without duplicating binary blobs.
2. **No Implicit Promotion:** Uploading a `QuestProof` MUST default to `visibility = PRIVATE` and MUST NEVER auto-create a `SocialPost` or add to a friend-visible `Album`. Sharing requires an explicit user action (`POST /proofs/:id/share` or adding to a `FRIENDS` album).
3. **Server-Side Access Enforcement:** Every media read must issue short-lived signed URLs (or authenticated proxy stream) verified server-side against `ownerUserId`, `Album.visibility` / `QuestProof.visibility` / `SocialPost.visibility`, and live `Friendship.status === 'ACCEPTED'`.
4. **Friendship Revocation:** Unfriending or blocking MUST immediately revoke `FRIENDS`-scoped access on subsequent signed-URL requests (short TTL, e.g., 5–15 min, ensures previously issued URLs expire rapidly).
5. **Source Deletion Policy:** Soft-deleting `Media` (`deletedAt`, `status = DELETED`) must either (a) cascade soft-delete dependent `AlbumItem`/`QuestProof` rows or (b) return a clean tombstone payload (`{ status: 'DELETED', url: null }`) so Polaroid cards render an honest placeholder rather than broken `<img>` tags.

### 3.3 Missing API Contracts & Schema Fields (Proposed for Review — NOT Implemented)

- **Profile extensions:** `UserProfile.avatarMediaId`, `coverTheme`, `location`, `focusGoal`, `pinnedAchievementIds (Json)`; `GET /api/v1/users/:userId/profile` (viewer-aware, returns `relationship`, privacy-filtered stats, equipped cosmetics, pinned badges, album preview).
- **Media Upload & Access:** `POST /api/v1/media/presign`, `POST /api/v1/media/:id/confirm`, `GET /api/v1/media/:id/signed-url`, `DELETE /api/v1/media/:id`.
- **Albums:** Prisma `Album` (`id`, `ownerUserId`, `title`, `description`, `coverMediaId`, `visibility`, `questId?`, `deletedAt`) + `AlbumItem` (`id`, `albumId`, `mediaId`, `caption`, `capturedAt`, `position`); routes `GET/POST /api/v1/albums`, `GET/PATCH/DELETE /api/v1/albums/:id`, `POST/DELETE /api/v1/albums/:id/items`, `GET /api/v1/users/:userId/albums`, `GET /api/v1/media/timeline`.
- **Social Post Media:** `SocialPostMedia` (`postId`, `mediaId`, `position`).

---

## 4. Known Unknowns

1. **Object Storage Provider:** `Media.storageProvider` exists in Prisma (`VarChar(30)`), but the target production storage (S3, Cloudflare R2, MinIO, Cloudinary) and CDN signing mechanism are not finalized in `backend/.env.example`.
2. **SRS Approval for Extended Profile Fields & Album Tables:** Adding `Album`, `AlbumItem`, `SocialPostMedia`, and `UserProfile` columns requires explicit SRS/ERD sign-off before any Prisma migration.
