# INT-01H Shop, Inventory & Wardrobe Report

**Checkpoint:** `INT-01H`  
**Branch / Commit:** `integration/shop-wardrobe-achievements` (`0c35a0af19ee25a0fb1cf4bafb4956ee6556d01a`)  
**Migration:** `20261202160000_int01h_shop_wardrobe_slots` (`RewardItem.equipSlot`, `RewardItem.assetRef`)

## 1. Authoritative Gate I Cosmetic Catalog (18 Verified Non-Fixture Items)

All 18 items in `backend/src/modules/rewards/shopCatalogSeed.js` map 1:1 to verified Gate I H1/H2 Fox V2 assets in `front-end/src/mascot/cosmetics/cosmeticContract.ts`. Technical slot-test fixtures (`slot_test_sneakers`, `slot_test_tail_ribbon`) are excluded, and none of the 32 protected Gate I assets were modified.

| Slot | Category | Items (Proposed Coin Prices — Scaled to Reward Policy V1) |
| :--- | :--- | :--- |
| `HEAD` | `HAT` | `sports_headband` (60), `student_cap` (80), `ninja_headband` (110), `explorer_hat` (120), `mage_hat` (150), `tet_khan_dong` (160) |
| `FACE` | `ACCESSORY` | `student_glasses` (70) |
| `BODY` | `OUTFIT` | `simple_jacket` (140), `sports_jersey` (140), `ninja_gi` (180), `tet_ao_dai` (200) |
| `BACK` | `BACKPACK` | `explorer_backpack` (130), `ninja_scroll` (150), `mage_capelet` (160) |
| `HAND_RIGHT` | `ACCESSORY` | `explorer_magnifier` (90), `tet_lixi` (90), `mage_wand` (120) |
| `FEET` | `ACCESSORY` | `sports_sneakers` (100) |

*Policy on retired/unavailable catalog items:* Setting `RewardItem.isActive = false` hides the item from future purchases in `GET /api/v1/rewards`, while preserving existing `UserInventory` ownership (`onDelete: Restrict`) so owners never lose purchased items.

## 2. Backend & Frontend Implementation

- **Backend (`backend/src/modules/rewards/*`):**
  - `GET /api/v1/rewards` — active catalog annotated with `owned`, `equipped`, and `inventoryItemId`.
  - `POST /api/v1/rewards/:rewardId/purchase` — atomic, idempotent, lock-serialized purchase (`COSMETIC_PURCHASE`).
  - `GET /api/v1/rewards/history` — paginated Coin transaction ledger (`COSMETIC_PURCHASE`, `HEART_RECOVERY_COIN`, `QUEST_COMPLETION`).
  - `GET /api/v1/inventory`, `POST /api/v1/inventory/:itemId/equip`, `POST /api/v1/inventory/:itemId/unequip`, `PUT /api/v1/inventory/loadout` — slot-exclusive (`equipSlot`) server-authoritative equipment persistence.
  - Friend Profile allowlist (`backend/src/modules/friends/friendsService.js`): exposes ONLY `equippedCosmetics` (`items`, `bySlot`) — never Coin balance, full inventory, purchase history, or Heart ledger.
- **Frontend:** `shopApi.ts`, `LiveShopView.tsx`, `LiveWardrobeView.tsx`, hydrated into `ShopHubPage.tsx`, `WardrobePage.tsx`, and `ProfileBoundaryPage.tsx` (preserving unauthenticated mock preview paths for unit/mocked E2E suites). Full dynamic Rive runtime composition remains scoped to `INT-01K`.
