# LIFEQUEST — MERGE-04A-UAT-R1 REPORT
## Original Design Restoration, Missing Shop Features & Primary Redeployment

**Verdict:** `MERGE-04A-UAT-R1 PASS — ORIGINAL DESIGN RESTORED — PRIMARY READY FOR OWNER RETEST`  
**Date:** 2026-12-02  
**Branch:** `integration/merge04a-media-shop-heart`  
**Published `origin/develop` Baseline:** `f42ba99db280cdc03bdd7d63eb8f95c4c606c917`  
**Previous `MERGE-04A` Candidate:** `d4f9b46b689094aafa5841634be2b0b2ab67411a`  
**Primary URL:** `http://127.0.0.1:45531` (Backend `http://127.0.0.1:45532`, pgAdmin `http://127.0.0.1:45535`)  
**Publication State:** Local-only on `integration/merge04a-media-shop-heart` — **STOPPED FOR OWNER RETEST** (no remote push, no `develop`/`main` merge).

---

## 1. Root Cause of Owner UAT Regressions

In initial `MERGE-04A`, authenticated routes short-circuited the original approved frontend components with simplified standalone panels:
- `AlbumPage.tsx` & `ProfileBoundaryPage.tsx` rendered `LiveOwnerAlbumsPanel` instead of the approved `ClothCover` bookshelf, `OpenBookView`, Gallery sidebar, and Polaroid Pinboard Timeline.
- `ShopHubPage.tsx` rendered `LiveShopView`, hiding the approved 4-category Shop Hub (`Fox`, `Hồ sơ`, `Tin nhắn`, `Album`), Fox Atelier Try-On Dock, Chat Frames, Chat Backgrounds, Coin Wallet (`/shop/wallet`), and Checkout/Top-Up page (`/shop/topup`).
- `WardrobePage.tsx` rendered `LiveWardrobeView`, replacing the approved Wooden Closet (`Ngăn kéo`, `Hộc tủ`) + 3D Fox Dressing Room (`WardrobeDressingRoom`).
- **Owner Exception Preserved:** The Owner explicitly liked the new `MERGE-04A` Achievements UI (`LiveAchievementsPanel.tsx`). It was kept **100% unchanged**.

---

## 2. Backend Extensions (Zero New Migrations — Canonical 23 Migrations Preserved)

Reusing Migration #22 (`RewardItem.equipSlot`, `assetRef`, `metadata`, `UserInventory`), the authoritative Backend catalog was expanded from 18 to **34 verified items** (`backend/src/modules/rewards/shopCatalogSeed.js`):
- **18 Gate I Fox V2 Cosmetics** (`HEAD`, `FACE`, `NECK`, `BODY`, `BACK`, `HAND_LEFT`, `HAND_RIGHT`, `FEET`, `TAIL`) — unchanged, zero changes to the 32 Gate I assets.
- **5 Profile Avatar Frames** (`PROFILE_FRAME`: `frame-forest-compass`, `frame-sunrise-trail`, `frame-navy-journal`, `frame-starlight-plum`, `frame-golden-lantern`).
- **5 Profile Decorative Titles** (`PROFILE_TITLE`: `title-maple-explorer`, `title-dawn-runner`, `title-quiet-scholar`, `title-story-collector`, `title-golden-fox-ally`).
- **2 Messenger Chat Backgrounds** (`CHAT_BACKGROUND`: `p2-chat-bg-meadow` 120 Xu, `p2-chat-bg-starlight` 140 Xu).
- **2 Messenger Chat Frames / Bubble Styles** (`CHAT_FRAME`: `p2-chat-bubble-paper` 100 Xu, `p2-chat-bubble-teal` 110 Xu).
- **2 Album Frames** (`ALBUM_FRAME`: `p2-album-frame-polaroid` 120 Xu, `p2-album-frame-botanical` 130 Xu).

Added **Atomic Multi-Item Coin Checkout** (`POST /api/v1/rewards/checkout`):
- Runs under `acquireUserEconomyLock(tx, userId)` with idempotency (`x-idempotency-key` / `idempotencyKey`).
- Ignores client prices/totals (reads authoritative `RewardItem.priceCoin` from PostgreSQL).
- Strictly all-or-nothing: rejects with `409`/`400` and zero partial debit if any item is unavailable, already owned, or total exceeds Coin balance.
- Zero real-money payment processing and zero fake VND top-up endpoints.

---

## 3. Restored Frontend Experience & Live Wiring

1. **Album, Media & Proof Library, Moments & Memories:**
   - Restored `AlbumPage.tsx` via `LiveAlbumWorkspace.tsx` using the exact original `AlbumPage.module.css` (`ClothCover` bookshelf, auto-collected Proof notebook, `OpenBookView`, Gallery with left sidebar + month groups, Polaroid Pinboard & Editorial List Timeline) wired to PostgreSQL `albumsApi`.
   - Upgraded `MountedPhoto` in `JournalPrimitives.tsx` to transparently load authenticated `/api/v1/media/*` private bytes via `usePrivatePhoto`.
   - Restored Owner Profile **Album** tab (`ProfileBoundaryPage.tsx`) to the original `ClothCover` shelf backed by `albumsApi.listAlbums()`, while preserving `LiveOwnerMomentsPanel` and **keeping `LiveAchievementsPanel` unchanged**.
2. **Shop Hub, Chat Frames & Backgrounds, Coin Wallet, Checkout/Top-Up & Heart Recovery:**
   - Restored `ShopHubPage.tsx` with all 4 categories (`Fox`, `Hồ sơ`, `Tin nhắn`, `Album`), Fox Atelier Try-On Dock, `ProfileCosmeticsView.tsx`, and live `PurchaseStateModal.tsx` (`purchaseItem`, `equipItem`, `unequipItem`, add-to-cart).
   - Enabled **Chat Frames**, **Chat Backgrounds**, and **Album Frames** as live purchasable & equippable items in `/shop` (`Tin nhắn` & `Album` tabs).
   - Restored **Coin Wallet** (`/shop/wallet` — `ShopWalletView.tsx`) backed by live `GET /api/v1/rewards/history` with real earned/spent totals and frosted bottom dock.
   - Restored **Checkout / Top-Up** (`/shop/topup` — `ShopTopUpPage.tsx`) with live atomic **Coin Checkout** (`POST /api/v1/rewards/checkout`) alongside the visually restored 6 VND packages + VietQR/MoMo/VNPay/ZaloPay section truthfully disabled (`Thanh toán (Chờ Payment API)` — zero real-money processing).
   - Integrated `HeartRecoveryPanel.tsx` cleanly inside `/shop` without replacing the Shop layout.
3. **Wardrobe & Live Personalization Application:**
   - Restored `WardrobePage.tsx` with the original Wooden Closet (`Ngăn kéo`, `Hộc tủ`) + 3D Fox Dressing Room (`WardrobeDressingRoom`) hydrated from live `GET /api/v1/inventory`, plus a **`Cá nhân hóa`** tab for equipping/unequipping Profile Frames, Decorative Titles, Chat Backgrounds, Chat Frames, and Album Frames.
   - Applied equipped `CHAT_BACKGROUND` and `CHAT_FRAME` subtly to the current user's own Messenger view (`ChatTimeline.tsx`), and equipped `PROFILE_FRAME` + `PROFILE_TITLE` to Owner Profile (`ProfileBoundaryPage.tsx`).

---

## 4. Automated Verification Results (100% Pass, 0 Retries)

| Gate | Scope | Result |
|---|---|---|
| Backend Lint & Build | `eslint --max-warnings 0`, `prisma generate`, `babel` (167 files) | **PASS** |
| Backend Regression (Isolated QA PG) | Policy/Socket `4/4` + INT-01I `4/4` + INT-01J `7/7` + Integration `36/36` | **51 / 51 PASS** |
| Frontend Static & Assets | `typecheck`, `eslint --max-warnings 0`, `vite build`, Fox Gate I `32/32` | **PASS** |
| Frontend Unit (Vitest) | All 39 test files (including `MessagesPage`, `Album`, `Shop`, `Wardrobe`) | **172 / 172 PASS** |
| Frontend Playwright Mocked | Full mocked E2E & responsive matrix (`--retries=0`) | **47 / 47 PASS** |
| Frontend Playwright Live | Single clean uninterrupted run (`--retries=0`, `VITE_MESSENGER_LIVE=true`) | **31 / 31 PASS** |

QA PostgreSQL (`lifequest-codex-qa-postgres-1`) and NiFi are **STOPPED**.

---

## 5. Primary Backup & Redeployment Verification

- **Backup Directory:** `D:\Development\LifeQuest_Backups\MERGE04A_UAT_R1_PRE_CUTOVER`
  - `primary_pre_cutover.dump` (`212,550` bytes, `pg_restore -l`: `422` TOC lines)
  - `media_pre_cutover.tar.gz` (`2,232,511` bytes, `43/43` SHA-256 recorded)
  - `frontend_dist_pre_cutover.tar.gz` (`10,819,505` bytes)
  - `backend_image_ref.txt` (`lifequest-primary-backend:merge04a`)
- **Deployed Backend Image:** `lifequest-primary-backend:merge04a-uat-r1` (`healthy`, `NODE_ENV=production`, `ALLOW_TEST_CLOCK` unset)
- **Deployed Frontend:** Live production `dist` served by `lifequest-primary-frontend-1` (`healthy`, HTTP 200 on `http://127.0.0.1:45531`)
- **Post-Cutover Integrity:** `23` migrations (`0` drift), `34` Users, `29` Quests, `43` Media, `1` Album, `34` RewardItems, `21` CoinTransactions, `3` HeartAccounts, **`43/43` Media SHA-256 IDENTICAL**.
