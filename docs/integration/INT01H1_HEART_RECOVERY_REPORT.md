# INT-01H.1 Heart Recovery Report

**Checkpoint:** `INT-01H.1`  
**Commit:** `4836a3f4a64aee3ddb3580cfad96d0787c05d410`  
**Migration:** `20261202170000_int01h1_heart_recovery_fields` (`HeartAccount.consecutiveSuccessDays`, `naturalRecoveryAnchorAt`, `lastCoinRecoveryDate`; `HeartLedger.idempotencyKey @unique`)

## 1. Preserved Heart Baseline & Reconciled Policies

Preserves existing `HEART_V1` rules (`maxBalance = 3`, `min = 0`, 2 consecutive failed eligible days -> `-1` Heart, `Asia/Ho_Chi_Minh`, no retrospective penalty before `firstEligibleDate`, no lockout at `0`).

### A. Discipline Recovery (`DISCIPLINE_RECOVERY`)
- Recovers `+1` Heart after **3 consecutive successful eligible business days** while `balance < maxBalance`.
- **Empty-Day Policy (Documented):** An empty day (`requiredCount === 0`) **pauses** (preserves) `consecutiveSuccessDays` while resetting `consecutiveFailedDays = 0`. A failed eligible day resets `consecutiveSuccessDays = 0`.
- Consumed once (`consecutiveSuccessDays` resets to `0` after recovery); never accumulates unlimited credits while Heart is full (`balance >= maxBalance`).

### B. Natural Recovery (`NATURAL_RECOVERY`)
- Recovers `+1` Heart per elapsed **72-hour** interval (`NATURAL_RECOVERY_INTERVAL_MS = 72 * 3600 * 1000`) from persisted `naturalRecoveryAnchorAt` while `balance < maxBalance`.
- Clears `naturalRecoveryAnchorAt = null` once `balance === maxBalance`.
- Runs chronologically day-by-day during `reconcileUserHearts` (bounded `MAX_RECONCILE_DAYS = 14`) and on startup/status checks.

### C. Coin Recovery (`COIN_RECOVERY`)
- **100 Coin -> +1 Heart**, maximum **1 successful purchase per `Asia/Ho_Chi_Minh` business day**.
- Acquires canonical lock order `acquireUserEconomyLock(tx, userId)` -> `acquireUserHeartLock(tx, userId)`.
- Runs `applyNaturalRecoveryTx` chronologically **first** inside the lock so a user is **never charged** if automatic recovery already filled Heart to `3/3`.
- Atomically debits `UserGamification.coinBalance` (conditional `gte: 100`), writes `CoinTransaction` (`HEART_RECOVERY_COIN`), increments `HeartAccount.balance`, updates `lastCoinRecoveryDate` & `naturalRecoveryAnchorAt`, and appends `HeartLedger` (`COIN_RECOVERY`).

## 2. Domain Events & Frontend UI
- Events emitted post-commit: `gamification.heart_recovered_discipline`, `gamification.heart_recovered_natural`, `gamification.heart_recovered_coin`.
- UI: `front-end/src/features/gamification/HeartRecoveryPanel.tsx` integrated into `ShopHubPage.tsx` (`LiveShopView`), displaying real balance, discipline progress (`X/3`), informational ticking countdown from server `nextRecoveryAt`, 100-Coin purchase button with full-heart/daily-limit/insufficient-coin guards, and recent `HeartLedger` history.
