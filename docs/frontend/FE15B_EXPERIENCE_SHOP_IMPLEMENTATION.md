# LIFEQUEST — FE-15B: EXPERIENCE SHOP IMPLEMENTATION REPORT

**Date:** 2026-11-28  
**Workspace:** `D:\Development\LifeQuest_Repo` (`fix/FE @ 1403ac3`)  
**Mode:** LOCAL-ONLY (No Git commit/push/PR; no Backend, Docker, PostgreSQL, Prisma, or Fox Gate I modifications)

---

## 1. Git Baseline & Safety Verification

- **Repository:** `D:\Development\LifeQuest_Repo`
- **Branch:** `fix/FE`
- **HEAD:** `1403ac3`
- **Backend Integration (`D:\Development\LifeQuest_Integration`):** READ-ONLY, zero modifications.
- **Fox V2 Gate I Assets:** 32/32 SHA-256 verified during `npm run build` (`GATE_I_FINAL_SHA256SUMS.txt`).
- **Real-Money Payments:** None. Coins are earned strictly through tasks/quests.
- **Real Purchase Execution:** Strictly **DISABLED** (`shop-real-purchase-disabled-btn` & `shop-buy-disabled-*`) while Backend risks R1–R3 remain unresolved.

---

## 2. Files Added & Modified

### Added Files
- `front-end/src/services/api/gamificationApi.ts` — Read-only client for `GET /api/v1/gamification/me/coin-transactions`.
- `front-end/src/features/shop/shopCatalog.ts` — Typed preview metadata for 18 Gate I Fox cosmetics, 5 static Avatar Frames, 5 Decorative Profile Titles (`isDecorative: true`), 8 Phase 2 `Sắp ra mắt` showcase items (zero food/toys), and labelled preview Coin Wallet fixtures.
- `front-end/src/features/shop/PurchaseStateModal.tsx` — All 9 approved purchase UI states (`preview`, `confirm`, `insufficient_coins`, `level_locked`, `owned`, `equipped`, `success_simulated`, `failed`, `api_unavailable`) with real purchase strictly disabled and an isolated UI state inspector.
- `front-end/src/features/shop/ShopWalletView.tsx` — Coin Wallet with live vs. preview source distinction, `ALL / EARNED / SPENT / REFUNDED` filters, and loading/empty/error states.
- `front-end/src/features/shop/ProfileCosmeticsView.tsx` — Static Avatar Frames + Decorative Profile Titles (`TRANG TRÍ`), live Profile Appearance Preview card, and explicit Achievement Badge separation notice.
- `front-end/src/features/shop/ShopHubPage.tsx` — Shared **Tiệm LifeQuest** Hub with 4 categories (`Fox`, `Hồ sơ`, `Tin nhắn`, `Album`), Wallet tab, Profile Cosmetics tab, and direct 3D Dressing Room link.
- `front-end/src/features/shop/ShopPage.module.css` — Responsive Warm Companion / Adventure Journal stylesheet (Desktop, Tablet, Mobile, ≥44px touch targets, focus-visible rings, reduced-motion support).
- `front-end/src/features/shop/ShopHubPage.test.tsx` — Vitest integration tests (4 tests).
- `front-end/e2e/experience-shop.spec.ts` — Playwright E2E + responsive matrix verification + screenshot capture (8 screenshots).
- `docs/frontend/FE15A_SHOP_READINESS_AUDIT.md` — Phase A readiness audit report.

### Modified Files
- `front-end/src/app/router.tsx` — Added `/shop`, `/shop/wallet`, `/shop/profile`, `/shop/fox` → `/wardrobe/shop`.
- `front-end/src/components/shell/DesktopHeader.tsx` & `DesktopHeader.module.css` — Added clickable Coin Balance entry pill (`desktop-header-coin-entry`) linking to `/shop` without adding a new top-level nav tab.
- `front-end/src/components/shell/AppShell.tsx` — Added `/shop*` route titles, mobile Header Coin pill (`mobile-header-coin-entry`), and Fox rail suppression on `/shop*` to avoid extra WebGL contexts.
- `front-end/src/features/wardrobe/WardrobePage.tsx` — Added price, required level, owned/equipped/locked/insufficient-coin visual badges, `/shop` shortcut, and `PurchaseStateModal` inspection while keeping existing 3D Fox Dressing Room, 2 closet tabs, and `Mua (Chờ API)` disabled button 100% intact.

---

## 3. Routes Added & Components Reused

| Route | Purpose |
| :--- | :--- |
| `/shop` | Shared **Tiệm LifeQuest** Hub (`Fox`, `Hồ sơ`, `Tin nhắn [Sắp ra mắt]`, `Album [Sắp ra mắt]`) |
| `/shop/profile` | Profile Cosmetics (Static Avatar Frames + Decorative Titles with `TRANG TRÍ`) |
| `/shop/wallet` | Coin Wallet balance + `EARNED / SPENT / REFUNDED` transaction history |
| `/shop/fox` | Redirects to `/wardrobe/shop` (preserves single 3D WebGL context) |

**Reused Components:** `WardrobePage`, `WardrobeDressingRoom`, `CosmeticPreviewThumb`, `WARDROBE_CATALOG_ITEMS`, `DecorativeLabel` (`TRANG TRÍ`), `PROFILE_AVATAR_PRESETS`, `useTodayQuery`, `apiRequest`.

---

## 4. API vs. Mock / Preview Coverage

| Feature | Data Source | Honesty Safeguard |
| :--- | :--- | :--- |
| Coin Balance & Level | Live `GET /api/v1/today` when authenticated; Mock stats in Mock session; `—` when signed out | Never fabricates real server stats |
| Coin Transaction History | Live `GET /api/v1/gamification/me/coin-transactions` when live Backend session active; Preview fixtures otherwise | Explicit `Dữ liệu máy chủ (LIVE)` vs `Chế độ xem trước` badge + banner |
| Fox Cosmetics Catalog (18 items) | Real Gate I `WARDROBE_CATALOG_ITEMS`; preview prices/levels in `shopCatalog.ts` | Labelled preview; real purchase disabled |
| Profile Frames & Decorative Titles | Isolated typed preview catalog (`shopCatalog.ts`) | Local preview only; never mutates server ownership; always shows `TRANG TRÍ` |
| Purchase Execution | **DISABLED** (`POST /rewards/:id/purchase` never called) | Disabled CTA + R1–R3 lock notice + simulated-only QA state inspector |
| Phase 2 Categories | Static showcase cards (`Tin nhắn`, `Album`, `Tư thế Hồ sơ`, `Hiệu ứng Fox`) | Labelled `Sắp ra mắt`; zero purchase controls; zero food/toys |

---

## 5. Visual Comparison & Captured Screenshots

Saved in `docs/frontend/screenshots/fe15b_shop/`:
1. `01-shop-hub-fox-1440.png` — Desktop 1440×900 Shop Hub (Fox category + Header Coin pill)
2. `02-shop-purchase-modal-1440.png` — Purchase State Modal (Level Locked + disabled real purchase)
3. `03-shop-profile-cosmetics-1440.png` — Profile Cosmetics live Avatar Frame & `TRANG TRÍ` Title preview
4. `04-shop-wallet-1440.png` — Coin Wallet with `EARNED` filter active
5. `05-shop-phase2-messages-1440.png` — Phase 2 `Tin nhắn` (`Sắp ra mắt`, no buy controls)
6. `06-wardrobe-shop-1440.png` — Wardrobe Shop regression with price/level/ownership badges & `/shop` link
7. `07-shop-hub-tablet-834.png` & `07-shop-hub-mobile-390.png` — Tablet & Mobile layouts (zero overflow)
8. `08-shop-wallet-mobile-390.png` — Mobile Coin Wallet at 390×844 (zero overflow)

*(Note: `FE15_EXPERIENCE_SHOP_DESIGN_HANDOFF.md` was not present on disk; layout and palette follow the approved Warm Companion / Adventure Journal design system used across FE-12B–FE-14C.)*

---

## 6. Five Frontend Quality Gates — Actual Results

| Gate | Command | Result |
| :--- | :--- | :--- |
| **1. Typecheck** | `npm run typecheck` (`tsc -b --noEmit`) | **PASS** (0 errors) |
| **2. Lint** | `npm run lint` (`eslint src --max-warnings 0`) | **PASS** (0 errors, 0 warnings) |
| **3. Build** | `npm run build` (`assets` 32/32 Gate I SHA256 + `tsc -b && vite build`) | **PASS** |
| **4. Vitest** | `npx vitest run src/features/shop/ShopHubPage.test.tsx src/features/wardrobe/WardrobePage.test.tsx src/features/profile/ProfilePage.test.tsx src/features/album/AlbumAndProfile.test.tsx` | **PASS (4 files, 17/17 tests)** |
| **5. Playwright E2E** | `npx playwright test e2e/experience-shop.spec.ts` (Desktop 1440, 1280, 1024; Tablet 834; Mobile 390, 375) | **PASS (2/2 specs, 0px horizontal overflow)** |

---

## 7. Backend Blockers (R1–R3) & Remaining Limitations

- **R1 (Race Condition):** `rewardsRepository.purchaseRewardAtomic` decrements `coinBalance` without row-level locking or `coinBalance >= priceCoin` inside the DB transaction.
- **R2 (Idempotency):** `purchaseRewardAtomic` uses `randomUUID()` instead of a deterministic or client-supplied `Idempotency-Key`.
- **R3 (Slot Equip & Seed Catalog):** `equipItemAtomic` unequips by broad `category` instead of Fox V2 slot, and `RewardItem` DB seeds for Gate I Fox cosmetics, static Avatar Frames, and Decorative Titles are not yet present.

## 8. Recommended Next Checkpoint

- **BE-SHOP-01 (Backend Purchase Hardening & Seed Catalog):** Fix R1 (transactional `SELECT ... FOR UPDATE` / conditional `gte` balance check), R2 (deterministic/client `Idempotency-Key`), and R3 (slot-scoped equip + seeded Gate I Fox/Frame/Title `RewardItem` records), then wire live purchase/equip in **INT-03**.
