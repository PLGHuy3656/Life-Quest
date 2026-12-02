# LIFEQUEST — FE-15A: EXPERIENCE SHOP READINESS AUDIT

**Date:** 2026-11-28  
**Workspace:** `D:\Development\LifeQuest_Repo` (`fix/FE @ 1403ac3`)  
**Backend Reference (READ-ONLY):** `D:\Development\LifeQuest_Integration\backend`  
**Mode:** LOCAL-ONLY (No Git commit/push/PR; no Backend/Docker/Prisma/Fox Gate I changes)

---

## 1. Git & Workspace Baseline

- **Branch:** `fix/FE`
- **HEAD:** `1403ac3` (`feat(frontend): implement FE-13C Profile & FE-14C Album Adventure Journal UI, Pinboard Timeline, and modal refinements`)
- **Pre-existing local changes preserved:**
  - `M front-end/src/components/shell/DesktopHeader.tsx` (hides `Lv.` pill when unauthenticated)
  - Untracked: `GEMINI.md`, `docs/experience/`, `docs/frontend/FE13*`, `docs/frontend/FE14*`, `docs/frontend/screenshots/`, `mascot/fox-v2/07_WEB_PREVIEW/`
- **Design Reference Note:** `FE15_EXPERIENCE_SHOP_DESIGN_HANDOFF.md` was not present in the local repository or workspace filesystem. Visual styling and layout structures follow the Warm Companion / Adventure Journal design system (`#F5F3EE`, `#FBF7EF`, `#16324A`, `#F26B3A`, `#168C78`, `#D99B1E`) established in FE-12B, FE-13C, FE-14C, and `WardrobePage.tsx`, strictly implementing every functional and visual requirement in the FE-15A/B prompt.

---

## 2. Existing Frontend Component Audit

| Area | Existing Files | Reuse / Extend Decision | Notes |
| :--- | :--- | :--- | :--- |
| **Wardrobe & 3D Fox** | `src/features/wardrobe/WardrobePage.tsx`, `WardrobeDressingRoom.tsx`, `wardrobeCatalog.ts`, `CosmeticPreviewThumb.tsx`, `ClosetGarmentVisuals.tsx` | **EXTEND (do not rewrite)** | 2-tab closet (`Ngăn kéo` / `Hộc tủ`), 3D Fox V2 single-WebGL preview with orbit/zoom/reset, 18 Gate I items, 6 outfit presets. Add honest price/level/owned/equipped/locked badges + Purchase State Sheet while keeping real purchase disabled. |
| **Header & Coin Entry** | `src/components/shell/DesktopHeader.tsx`, `AppShell.tsx`, `PlayerStatsRail.tsx` | **EXTEND** | Add clickable Coin Balance pill in `DesktopHeader` and mobile `AppShell` header linking to `/shop` (NO new top-level navigation item in `HEADER_NAV`). Make `PlayerStatsRail` coin stat link smoothly to `/shop/wallet`. |
| **Profile & Decorative Titles** | `src/features/profile/ProfileBoundaryPage.tsx`, `src/stores/mockProfileStore.ts`, `src/features/journal/JournalPrimitives.tsx` | **REUSE** | `DecorativeLabel` (`TRANG TRÍ`), `FoxStage`, `PROFILE_AVATAR_PRESETS`, `PROFILE_TITLE_PRESETS` are directly reusable for Profile Cosmetics preview without modifying unverified ownership. |
| **API Clients** | `src/services/api/httpClient.ts`, `todayApi.ts`, `usersApi.ts` | **EXTEND (read-only)** | Add read-only `gamificationApi.ts` (`GET /api/v1/gamification/me/coin-transactions`) for live Coin Wallet history when authenticated; gracefully fall back to explicitly labelled Preview mode when unavailable. |
| **Router** | `src/app/router.tsx` | **EXTEND** | Add `/shop`, `/shop/wallet`, `/shop/profile` (and `/shop/fox` → `/wardrobe/shop`). Zero conflicts with `/wardrobe`, `/wardrobe/shop`, `/profile`, `/album`. |

---

## 3. Backend Capability & Risk Audit (READ-ONLY `LifeQuest_Integration`)

Inspected `backend/src/modules/rewards/rewardsService.js`, `rewardsRepository.js`, `rewardsRoute.js`, and `backend/src/modules/gamification/gamificationRoute.js`:

### Available Endpoints on Integration Branch
- `GET /api/v1/gamification/me` — Authoritative XP, level, `coinBalance`.
- `GET /api/v1/gamification/me/coin-transactions` — Real Coin ledger (`EARNED`, `SPENT`, `REFUNDED`).
- `GET /api/v1/rewards`, `GET /api/v1/rewards/:rewardId` — Active reward catalog.
- `GET /api/v1/inventory`, `POST /api/v1/inventory/:itemId/equip`, `POST /api/v1/inventory/:itemId/unequip`.
- `POST /api/v1/rewards/:rewardId/purchase` — **BLOCKED FOR LIVE EXECUTION BY RISKS R1–R3.**

### Verified Backend Blockers (R1–R3)
1. **R1 — Concurrent Coin Balance Race Condition:** `rewardsService.purchaseReward` checks `gamification.coinBalance < reward.priceCoin` **outside** the Prisma transaction, and `rewardsRepository.purchaseRewardAtomic` executes an unconditional `coinBalance: { decrement: rewardItem.priceCoin }` without row-level locking (`SELECT ... FOR UPDATE`) or conditional `gte` guard. Concurrent requests can overdraw `coinBalance` below zero.
2. **R2 — Non-Deterministic Purchase Idempotency:** `purchaseRewardAtomic` generates `idempotencyKey: randomUUID()` on every invocation instead of accepting a client `Idempotency-Key` header or deterministic `purchase:${userId}:${rewardItem.id}` key, preventing safe network-retry deduplication.
3. **R3 — Equip Category Collision & Missing Catalog Seeds:** `equipItemAtomic` unequips all items sharing `rewardItem.category` rather than Fox V2 cosmetic slot (`HEAD`, `BODY`, `BACK`, `FACE`, `HAND_RIGHT`, `FEET`), causing cross-slot unequip bugs. Additionally, no seeded `RewardItem` records map 1:1 to Gate I Fox V2 item codes, static Avatar Frames, or Decorative Profile Titles.

**Frontend Enforcement Rule:** Real purchase execution (`POST /rewards/:id/purchase`) **MUST remain disabled** throughout FE-15B. No fake Coin deductions or fake persisted ownership are permitted.

---

## 4. Missing Assets & Scope Boundaries

- **Available Assets:** 18 Gate I Fox V2 cosmetics + 6 outfits (`CosmeticPreviewThumb.tsx`, 3D GLBs), official Fox V2 WebP portraits (`FoxStage`), `DecorativeLabel` (`TRANG TRÍ`).
- **New UI-Only Assets to Build (CSS/SVG):** 6 static Avatar Frame ring designs (warm gold, forest emerald, sunrise coral, starry twilight, sakura blush, royal plum) rendered cleanly via CSS/SVG without WebGL overhead.
- **Phase 2 (Coming Soon — No Purchase Controls):**
  - `Tin nhắn`: Chat backgrounds, Chat bubble styles (`Sắp ra mắt`)
  - `Album`: Album/Moment frames (`Sắp ra mắt`)
  - `Hồ sơ`: Profile showcase poses (`Sắp ra mắt`)
  - `Fox`: Fox effects (`Sắp ra mắt`)
- **Explicitly Excluded:** Food and toys (per FE-15B scope).

---

## 5. Initial FE-15B Implementation Plan

1. Create read-only `src/services/api/gamificationApi.ts` for `GET /api/v1/gamification/me/coin-transactions`.
2. Create `src/features/shop/shopCatalog.ts` with typed MVP Fox preview pricing/level metadata, static Avatar Frames, Decorative Profile Titles (`TRANG TRÍ`), Phase 2 "Sắp ra mắt" showcase items, and clearly-labelled preview wallet fixtures.
3. Create `src/features/shop/PurchaseStateModal.tsx` implementing all 9 approved UI states (`Item preview`, `Confirm purchase`, `Not enough Coins`, `Required level not reached`, `Already owned`, `Equipped`, `Purchase success [Simulated]`, `Purchase failed`, `Shop API unavailable`) with real purchase execution strictly disabled.
4. Create `src/features/shop/ShopHubPage.tsx`, `ShopWalletView.tsx`, and `ProfileCosmeticsView.tsx` with `ShopPage.module.css` (Desktop / Tablet / Mobile responsive, ≥44px touch targets, reduced-motion safe, zero extra WebGL contexts).
5. Add `/shop`, `/shop/wallet`, `/shop/profile`, `/shop/fox` routes in `src/app/router.tsx` and wire the Header Coin Balance pill (`DesktopHeader.tsx`, `AppShell.tsx`, `PlayerStatsRail.tsx`) without adding any top-level nav tab.
6. Enhance `WardrobePage.tsx` (`/wardrobe/shop`) with price, required level, owned/equipped/insufficient-coin visual badges, link to `/shop`, and `PurchaseStateModal` integration while preserving 100% of existing 3D Fox & Closet functionality.
7. Add Vitest + Playwright E2E tests covering Shop Hub, Wallet filters, Profile Cosmetics, Purchase States, Wardrobe regression, Profile/Album regression, and capture responsive screenshots.
8. Run all 5 Frontend quality gates (`typecheck`, `lint`, `build`, `vitest`, `playwright`) and publish `FE15B_EXPERIENCE_SHOP_IMPLEMENTATION.md`.
