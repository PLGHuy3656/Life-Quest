# MERGE-04A Combined Academic Evidence (Chapters 5–7)

**Scope:** Combined delivery of `INT-01G` (Albums, Moments, Memories & Private Media Library), `INT-01H` (Atomic Coin Shop, Wardrobe & Achievements), and `INT-01H.1` (Heart Recovery) integrated via genuine normal merges on `integration/merge04a-media-shop-heart` and deployed to Primary (`lifequest_uat01`, 23 canonical migrations).

## 1. Combined Architecture & Data Integrity Highlights
- **Private Media Zero-Duplication (`LOCAL_PRIVATE_V1`):** `AlbumItem` and `Moment` reference canonical `Media.id` with `ON DELETE RESTRICT`, accessed by friends exclusively through scoped ACL endpoints (`/api/v1/media/albums/:albumId/media/:mediaId`, `/api/v1/media/moments/:momentId`) returning `Cache-Control: private, no-store`.
- **Canonical Lock Ordering (`accountLocks.js`):** All Economy and Heart transactions share deterministic per-user PostgreSQL advisory lock ordering (`user_economy` -> `user_heart`), guaranteeing zero deadlocks, zero negative Coin balances, zero double-charging, and deterministic tie-breaking when Natural Recovery (72h) and Coin Recovery (100 Coin) overlap.
- **Authoritative Server-Side Progression:** Achievements (`10` definitions) and Memories (`GET /api/v1/memories`) derive exclusively from committed PostgreSQL activity rows (`QuestExecution`, `QuestProof`, `Goal`, `Streak`, `ConversationStreak`, `UserInventory`, `Moment`, `SocialPost`).

## 2. Combined Evidence & Figures Index
- **INT-01G Evidence:** [INT01G_ACADEMIC_EVIDENCE.md](INT01G_ACADEMIC_EVIDENCE.md) + 5 screenshots (`docs/integration/screenshots/int01g/01..05*.png`).
- **INT-01H / INT-01H.1 Evidence:** [INT01H_ACADEMIC_EVIDENCE.md](INT01H_ACADEMIC_EVIDENCE.md) + 4 screenshots (`docs/integration/screenshots/merge04a/01..04*.png`).
- **Automated Verification Summary (`0 retries`):** Backend `51/51` (`4/4` Policy/Socket, `4/4` INT-01I, `7/7` INT-01J, `36/36` Integration), Frontend Vitest `172/172`, Fox Gate I `32/32`, Playwright Mocked `47/47`, Playwright Live `31/31` (`11.9m`, single clean uninterrupted run).
- **Primary Migration & Data Integrity:** `20 -> 23` (`0` drift), `34/34` Users, `43/43` Media (`SHA-256` 100% identical), `125/125` Coins, `3/3` HeartAccounts preserved.

## 3. Known Limitations (Honest Scope Boundaries)
- Full dynamic Rive/3D runtime equipment composition is scheduled for `INT-01K`.
- Real-money payments, Coin wagering, loot boxes, and marketplace trading are out of scope.
- Production Apache NiFi and Transactional Outbox are deferred to `INT-01E` (NiFi kept stopped).
