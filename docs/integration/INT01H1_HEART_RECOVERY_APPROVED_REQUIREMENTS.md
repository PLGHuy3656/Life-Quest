# INT-01H.1 — Heart Recovery Approved Business Requirements (Documentation Only)

**Status:** `DESIGN_APPROVED_NOT_IMPLEMENTED` (Approved by project owner during MERGE-02; **explicitly NOT implemented in MERGE-02**).
**Target Implementation Checkpoint:** `INT-01H.1 — Heart Recovery & Coin Economy`
**Primary Owner:** Antigravity (`HeartService`, `HeartAccount`, `HeartLedger`, atomic Coin economy integration)
**Notification Integration:** Codex (Notification V2 contract in `INT-01E` / subsequent contract sync)
**Fox Mascot Reaction:** `INT-01K` (Fox Runtime)

---

## 1. Existing Authoritative Heart Baseline (Live in INT-01D / MERGE-02)
- Initial balance (`HEART_DEFAULT_BALANCE`): `3`
- Maximum balance (`HEART_MAX_BALANCE`): `3`
- Minimum balance: `0`
- Business timezone: `Asia/Ho_Chi_Minh`
- Loss policy:
  - Deduct `1` Heart after `2` consecutive failed eligible business days.
  - Reset the consecutive failure counter after deduction.
  - A successful eligible day resets the failure counter.
  - A day with no required scheduled work does not incur a penalty and resets the failure counter.
  - No retrospective penalties prior to `firstEligibleDate`.
  - No account lockout at `0` Hearts.

---

## 2. Approved Future Heart Recovery Mechanisms

### 2.1 Discipline Recovery
- Recover `+1` Heart after **3 consecutive successful eligible business days**.
- Days without required scheduled work do **not** count toward the recovery streak (they neither increment nor unfairly punish; exact reset vs pause semantics must be finalized in `INT-01H.1` design reconciliation below).
- Only authoritative required leaf Task/Habit executions count (no double-counting Goal/Milestone parents, no unscheduled Tasks).

### 2.2 Natural Recovery
- Recover `+1` Heart after **72 hours** elapsed from the most recent Heart loss or Heart recovery timestamp while `currentHearts < maxHearts`.
- Timer/timestamp state MUST be persisted in PostgreSQL (`HeartAccount`) so recovery remains accurate across Backend process restarts and Docker restarts.
- If `currentHearts === maxHearts`, natural recovery timer is inactive/cleared.

### 2.3 Coin Recovery
- Users may purchase `+1` Heart for **100 Coin**.
- Maximum **1 purchase per business day** (`Asia/Ho_Chi_Minh`).
- Must reject with a deterministic business error if `currentHearts >= maxHearts` — **never charge Coin** when Hearts are already at maximum.
- Must reject if user Coin balance `< 100`.

---

## 3. Shared Integrity Requirements
- **Max Cap Invariant:** `currentHearts` must NEVER exceed `maxHearts` (`3`).
- **Authoritative Ledger:** Every recovery (Discipline, Natural, Coin Purchase) MUST append an immutable entry in `HeartLedger` with explicit reason/source code and idempotency key.
- **Atomicity:** Coin deduction (`CoinTransaction` + `UserGamification.coins`) and purchased Heart credit (`HeartAccount` + `HeartLedger`) MUST execute inside a single PostgreSQL serializable/row-locked transaction.
- **No Duplication:** Concurrent requests, duplicate cron ticks, or restart reconciliation must never double-credit Hearts or double-deduct Coins.
- **Server-Authoritative:** No client-submitted balance or recovery timestamp is ever trusted.

---

## 4. Unresolved Edge Cases (To Reconcile Before INT-01H.1 Coding)
1. **Simultaneous Recovery Triggers:** What happens if Natural Recovery (72h) and Discipline Recovery (3rd consecutive successful day) become eligible in the same reconciliation window while `currentHearts === 2`? (Recommended: cap at `maxHearts`, record only the winning ledger event or apply in deterministic priority order: Natural -> Discipline, and clamp at `3`).
2. **Prolonged Downtime / Bounded Reconciliation:** If a user is offline for 10+ days and has `currentHearts === 0`, how do multiple 72h Natural Recovery intervals interact with missed-day failure evaluations during bounded chronological reconciliation (`MAX_RECONCILE_DAYS = 14`)? Must evaluate chronologically day-by-day rather than applying all recoveries after all penalties.
3. **Empty-Day Behavior for Discipline Recovery Counter:** Confirm whether an unscheduled day (0 required items) **pauses** (preserves) the 3-day Discipline Recovery streak or **resets** it.
4. **Natural Recovery Timer Reset on Coin Purchase:** When a user at `1/3` Hearts buys `+1` Heart with 100 Coin (now `2/3`), confirm whether the 72h Natural Recovery anchor resets to `now` ("most recent Heart loss or recovery") as stated in the business rule.
5. **Notification V2 Payload Contract:** Define event types (`HEART_RECOVERED_DISCIPLINE`, `HEART_RECOVERED_NATURAL`, `HEART_PURCHASED_COIN`) with Codex before emitting notifications.
