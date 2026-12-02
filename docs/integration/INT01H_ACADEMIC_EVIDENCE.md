# INT-01H & INT-01H.1 Academic Evidence (Chapters 5–7)

**Implemented Modules & Source Paths:**
- Lock ordering: `backend/src/common/locks/accountLocks.js`
- Shop, Inventory & Wardrobe: `backend/src/modules/rewards/shopCatalogSeed.js`, `rewardsRepository.js`, `rewardsService.js`, `rewardsController.js`, `rewardsRoute.js`
- Achievements: `backend/src/modules/achievements/achievementsCatalogSeed.js`, `achievementsService.js`
- Heart Recovery: `backend/src/modules/gamification/heartService.js`, `gamificationController.js`, `gamificationRoute.js`
- Frontend: `front-end/src/services/api/shopApi.ts`, `front-end/src/features/shop/LiveShopView.tsx`, `front-end/src/features/wardrobe/LiveWardrobeView.tsx`, `front-end/src/features/profile/LiveAchievementsPanel.tsx`, `front-end/src/features/gamification/HeartRecoveryPanel.tsx`

## 1. Key API Endpoints Table

| Method & Endpoint | Responsibility | Key Integrity Mechanism |
| :--- | :--- | :--- |
| `GET /api/v1/rewards` | List 18 Gate I Fox V2 cosmetics with ownership/equipped state | Idempotent catalog seed; fixtures excluded |
| `POST /api/v1/rewards/:rewardId/purchase` | Atomic Coin purchase | `user_economy` advisory lock + conditional `coinBalance >= price` + `x-idempotency-key` + `@@unique([userId, rewardItemId])` |
| `GET /api/v1/rewards/history` | Auditable Coin ledger history | Immutable `CoinTransaction` rows |
| `GET /api/v1/inventory` / `POST .../equip` / `unequip` / `PUT /loadout` | Slot-exclusive Wardrobe persistence | Ownership + `VALID_COSMETIC_SLOTS` validation; unequip scoped to `equipSlot` |
| `GET /api/v1/achievements/me` | Authoritative achievement progress & unlocks | Real PostgreSQL metrics; `0 XP / 0 Coin` conservative backfill |
| `GET /api/v1/gamification/me/heart-recovery` | Server-authoritative Heart recovery status | Chronological reconciliation + persisted `naturalRecoveryAnchorAt` |
| `POST /api/v1/gamification/me/heart-recovery/coin` | Atomic 100-Coin Heart recovery (max 1/day) | Canonical lock order `user_economy -> user_heart`; Natural recovery runs before Coin check |

## 2. Suggested Vietnamese Academic Figure Captions
- **Hình 5.x:** *Giao diện Cửa hàng Fox LifeQuest (18 vật phẩm Gate I) và Bảng Hồi phục Trái tim (Kỷ luật 3 ngày, Tự nhiên 72 giờ, Mua 100 Xu) trên Desktop 1440×900* (`docs/integration/screenshots/merge04a/01-shop-catalog-and-heart-desktop.png`).
- **Hình 5.y:** *Giao diện Tủ đồ Fox đồng hành lưu trạng thái trang bị theo khớp trên PostgreSQL* (`docs/integration/screenshots/merge04a/02-wardrobe-equipped-desktop.png`).
- **Hình 5.z:** *Tab Huy hiệu & Thành tựu thực tế trên Hồ sơ cá nhân đồng bộ trạng thái trang bị Fox* (`docs/integration/screenshots/merge04a/03-profile-achievements-desktop.png`).
- **Hình 6.x:** *Kiểm thử hiển thị Responsive viewport hẹp (900×760) sau giao dịch mua Trái tim 100 Xu* (`docs/integration/screenshots/merge04a/04-shop-heart-recovery-narrow.png`).

## 3. Documented Scope Boundaries & Known Limitations
- Full dynamic Rive/3D runtime equipment composition belongs to `INT-01K` (current release persists authoritative server equipment state and displays honest supported previews).
- No real-money payments, Coin wagering, loot boxes, or marketplace trading.
- Production Apache NiFi and Transactional Outbox remain deferred to `INT-01E`.
