# INT-01K — Wardrobe Compatibility Report

## 1. Live Inventory to Fox V2 Cosmetic Bridge
- **Source of Truth:** `GET /api/v1/inventory?isEquipped=true` (`shopApi.getInventory({ isEquipped: true })`).
- **Resolution Logic (`CompanionProvider.tsx`):**
  - Matches each equipped `LiveInventoryItem` against `COSMETIC_CATALOG` by:
    1. Exact `rewardItem.assetRef === def.path` (e.g., `models/cosmetics/h1/student_cap.glb`, `models/cosmetics/h2/mage_hat.glb`).
    2. Filename stem match (`student_cap`, `mage_hat`, `tet_ao_dai`, etc.).
    3. Normalized `rewardItem.code` fallback.
  - Non-3D profile/UI cosmetics (such as `ui/profile/frame-*`, `ui/profile/title-*`, chat frames, backgrounds) are cleanly skipped by the 3D Fox renderer without errors and continue rendering in Profile, Album, and Messenger UI.

## 2. Live Equip / Unequip Propagation
- `shopApi.equipItem()`, `shopApi.unequipItem()`, and `shopApi.saveLoadout()` dispatch `window.dispatchEvent(new CustomEvent('lq:wardrobe-changed'))` immediately upon HTTP 200 success.
- `CompanionProvider` listens for `lq:wardrobe-changed` and re-fetches `GET /api/v1/inventory?isEquipped=true`, updating `persistedCosmetics` in real time across Dashboard, Wardrobe, and Shop pages without requiring a page reload.
- Preview cosmetics remain isolated from persisted server cosmetics (`equipmentPersistenceStatus === 'LIVE'` in live auth mode, `'PENDING_API'` in unauthenticated/mock mode).

## 3. Slot & Rig Integrity
- All 18 seeded 3D Fox Wardrobe items (`HEAD`, `FACE`, `BODY`, `BACK`, `HAND_RIGHT`, `FEET`) bind cleanly to the Fox V2 canonical skeleton sockets (`ATT_HAT`, `ATT_GLASSES`, `SPINE`, `ATT_BACKPACK`, `ATT_HAND_R`, `FOOT_L+FOOT_R`) and respect uniform `FoxLevelScale`.
