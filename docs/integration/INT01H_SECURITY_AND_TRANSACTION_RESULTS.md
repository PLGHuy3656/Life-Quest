# INT-01H & INT-01H.1 Security and Transaction Results

**Canonical Per-User Lock Order (`backend/src/common/locks/accountLocks.js`):**
1. `acquireUserEconomyLock(tx, userId)` (`pg_advisory_xact_lock(hashtext('user_economy:' || userId))`)
2. `acquireUserHeartLock(tx, userId)` (`pg_advisory_xact_lock(hashtext('user_heart:' || userId))`)

All Coin mutations (Activity Reward credit in `executionsRepository.js`, Shop purchase in `rewardsRepository.js`, Coin Heart recovery in `heartService.js`) acquire `user_economy` first; transactions touching both Economy and Heart (`recoverHeartWithCoin`) acquire `user_economy` then `user_heart` — eliminating deadlocks, negative Coin balances, and lost updates.

## 1. INT-01H Mandatory 18-Scenario Acceptance (`int01hShopWardrobeAchievements.test.mjs`)
- **Result:** **PASS (`18/18` scenarios verified inside combined `36/36` Backend Integration suite)**
- Verified: valid purchase, insufficient Coin `400`, already-owned `409` without charging, `x-idempotency-key` replay `200`, 3x concurrent same-item purchase (1 succeeds / 2 `409`), 2x concurrent different-item purchase with tight balance (1 succeeds / 1 `400`, balance `>= 0`), concurrent Task reward + Shop debit (0 lost updates), server-side price enforcement (ignores client `priceCoin: 1`), slot-exclusive equip (`HEAD` replaces `HEAD` without unequipping `FACE`), reject unowned `403`, reject invalid/mismatched slot `400`, cross-account inventory isolation, Friend Profile allowlist (exposes ONLY `equippedCosmetics`, never `coinBalance` or `inventory`), Coin history integrity, and at-most-once Achievement unlocks with `0` invented rewards.

## 2. INT-01H.1 Mandatory 20-Scenario Acceptance (`int01h1HeartRecovery.test.mjs`)
- **Result:** **PASS (`20/20` scenarios verified inside combined `36/36` Backend Integration suite)**
- Verified: 3-day Discipline recovery, 1–2 day non-recovery, failed-day reset, empty-day PAUSE preservation, duplicate evaluation idempotency, Natural recovery pending before 72h & succeeding at 72h, prolonged downtime chronological reconciliation capped at `maxBalance = 3`, valid 100-Coin recovery, full-Heart rejection without charging, insufficient-Coin rejection, 1/day `Asia/Ho_Chi_Minh` limit, 3x concurrent Coin recovery (1 succeeds / 2 `409`), concurrent Shop + Heart recovery with 120 Coin (never negative), simultaneous Natural (72h) + Coin recovery at `2/3` (Natural fills to `3/3` first, Coin NOT charged), historical `HeartLedger` preservation, reload persistence, and production test-clock protection (untrusted `x-test-now` ignored).
