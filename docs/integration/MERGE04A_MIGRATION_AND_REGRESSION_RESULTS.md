# MERGE-04A Combined Migration & Regression Results

**Combined Candidate Branch:** `integration/merge04a-media-shop-heart`  
**Migration Chain (`20 -> 23`, strictly additive; all 20 published canonical migrations preserved byte-identically):**
- `#21`: `20261202150000_int01g_albums_moments_media_library` (`Album`, `AlbumItem`, `Moment`)
- `#22`: `20261202160000_int01h_shop_wardrobe_slots` (`RewardItem.equipSlot`, `RewardItem.assetRef`)
- `#23`: `20261202170000_int01h1_heart_recovery_fields` (`HeartAccount.consecutiveSuccessDays`, `naturalRecoveryAnchorAt`, `lastCoinRecoveryDate`; `HeartLedger.idempotencyKey`)

## 1. Migration Verification (`0` Schema Drift)

| Environment | Path | Diff Exit Code | Data Preservation |
| :--- | :---: | :---: | :--- |
| Fresh disposable QA DB | `0 -> 23` | `0` (`No difference detected`) | Clean fresh schema |
| Populated Primary Clone (`lifequest_uat01_pre_uatr2.dump`) | `20 -> 23` | `0` (`No difference detected`) | `USERS=34->34`, `MEDIA=43->43`, `HEART_ACCOUNTS=3->3` |
| Live Primary (`lifequest_uat01`) | `20 -> 23` | `0` (`No difference detected`) | `USERS=34->34`, `MEDIA=43->43`, `QUESTS=29->29`, `COINS=125->125`, `HEARTS=3->3`, `MEDIA_SHA256=43/43` |

## 2. Combined Final Regression Matrix (`0 retries`)

| Suite | Scope | Executed / Passed | Status |
| :--- | :--- | :---: | :---: |
| Backend Lint & Build | ESLint (`--max-warnings 0`), Prisma `7.10.1`, Babel (`167` files) | `0` warnings / `167` files | **PASS** |
| Backend Policy & Socket | `messagePolicy`, `messagesValidation`, `socketSecurity` | **4 / 4** | **PASS** |
| Backend INT-01I Acceptance | 22 Social Streak + Collab/Challenge + Test-Clock | **4 / 4** | **PASS** |
| Backend INT-01J Acceptance | Messenger, Group Chat, 10 Concurrency Races, Media ACL, Session | **7 / 7** | **PASS** |
| Backend Full Integration | All 15 suites incl. `INT-01G` (20), `INT-01H` (18), `INT-01H.1` (20) | **36 / 36** | **PASS** |
| Frontend Typecheck, Lint & Build | `tsc -b --noEmit`, ESLint (`0` warnings), Vite (`2040` modules) | `0` errors / `0` warnings | **PASS** |
| Fox Gate I Integrity | `scripts/sync-mascot-assets.mjs` vs `GATE_I_FINAL_SHA256SUMS.txt` | **32 / 32** | **PASS** |
| Frontend Vitest Unit Tests | All 39 unit test files | **172 / 172** | **PASS** |
| Frontend Playwright Mocked | All mocked specs (`--retries=0`) | **47 / 47** | **PASS** |
| Frontend Playwright Live | Single clean uninterrupted run (`--retries=0`, `VITE_MESSENGER_LIVE=true`, incl. `INT-01G` + `INT-01H`/`H.1`) | **31 / 31** (`11.9m`) | **PASS** |

*Cross-domain bug caught and fixed during combined regression:* `albumsService.getMemories` now filters `userAchievement` by `unlockedAt: { not: null }` so in-progress `INT-01H` achievement rows never crash `toISOString()`.
