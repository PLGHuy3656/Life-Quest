# MERGE-04A Normal Merge & Contributor Ancestry Report

**Combined Candidate Branch:** `integration/merge04a-media-shop-heart`  
**Base (`origin/develop` — Published `MERGE-03B` PR #35):** `f42ba99db280cdc03bdd7d63eb8f95c4c606c917`

## 1. Genuine Normal Merge Graph (No Squash, No Rebase, No Force Push)

| Commit SHA | Type | Parents | Description |
| :--- | :--- | :--- | :--- |
| `001a8c89f36deba5dad2d537703342bc94f22c43` | Local feature commit | `f42ba99d` | `INT-01G`: Albums, Moments, Memories & Private Media Library (`integration/albums-moments-memories`) |
| `15877c8fa7275c5d829b05d83d811401fe969969` | Local feature commit | `f42ba99d` | `INT-01H`: Atomic Coin Shop, Wardrobe slots, Achievements & Profile integration |
| `0c35a0af19ee25a0fb1cf4bafb4956ee6556d01a` | Local fix commit | `15877c8f` | `INT-01H`: Pass `kind` and `palette` props to `CosmeticPreviewThumb` |
| `4836a3f4a64aee3ddb3580cfad96d0787c05d410` | Local feature commit | `0c35a0af` | `INT-01H.1`: Heart Recovery (Discipline 3d, Natural 72h, Coin 100c/day) & UI (`integration/shop-wardrobe-achievements`) |
| `935897e9705d1e7d1a689f70fae105ce8932c8ad` | **Normal merge (`--no-ff`)** | `f42ba99d` + `001a8c89` | Merge `INT-01G` into `integration/merge04a-media-shop-heart` |
| `4390d3f8b51a7732aa9a8b0cee0abf9e231936e4` | **Normal merge (`--no-ff`)** | `935897e9` + `4836a3f4` | Merge `INT-01H` + `INT-01H.1` into `integration/merge04a-media-shop-heart` |
| `1563cca87d176bc7def3b9c8e843c0a1cf5da8ec` | Cross-domain fix | `4390d3f8` | Filter unlocked achievements (`unlockedAt: { not: null }`) in `GET /memories` + add `int01h-shop-wardrobe-heart.live.spec.ts` & 4 screenshots |

## 2. Conflict Resolutions
`backend/prisma/schema.prisma` auto-merged cleanly with zero conflicts. Only 4 strictly additive files required trivial union resolution (preserving both `INT-01G` and `INT-01H`/`INT-01H.1` entries):
- `backend/src/common/events/eventTypes.js`
- `backend/src/common/events/registerNotificationListeners.js`
- `front-end/src/features/notifications/notificationPresentation.ts`
- `front-end/src/features/profile/ProfileBoundaryPage.tsx`

## 3. Contributor Ancestry Preserved
- **TV1 (Huynh Van Kha — Backend):** Core media, gamification, rewards, achievements, notifications, and execution architecture preserved from `origin/develop`.
- **TV3 (VKhamNguyen — Social & AI):** Social posts, saved posts, and collaboration ancestry preserved from `origin/develop`.
- **TV4 (Foxber3656 / Phạm Lê Gia Huy — Owner, Frontend, Mascot & Integration):** Warm Companion UI, Gate I 32-asset mascot contract, Shop/Wardrobe/Profile shells, and integration history preserved.
- **TV2 (LGH206 — Mobile):** Mobile branches remain untouched and tracked for later integration.
