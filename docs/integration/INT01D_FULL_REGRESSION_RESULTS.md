# INT-01D — Full Regression Results

## 1. Final Clean Suite Comparison vs INT-01C.1 Baseline

| Suite | INT-01C.1 Baseline | INT-01D Final Result | Notes |
| --- | --- | --- | --- |
| **Backend Integration** | `29/29` | **`32/32 PASS`** (`47.4s`, `0` failed) | +3 new `habitStreakAndHeart.test.mjs` suites covering per-habit streaks (daily/selected-weekday/weekly/missed/open-today), live habit history + duplicate guard, Heart 2-consecutive-failed-days rule, empty-day reset, concurrency, missed-job reconciliation, non-negative floor & Notification V1. |
| **Backend ESLint & Build** | PASS (`0` warnings) | **`PASS`** (`0` warnings, `145` files compiled) | `npm run lint && npm run build`. |
| **Frontend Typecheck** | PASS | **`PASS`** (`tsc -b --noEmit`) | Zero errors. |
| **Frontend ESLint** | PASS (`0` warnings) | **`PASS`** (`0` warnings) | `npm run lint -- --max-warnings 0`. |
| **Frontend Production Build** | PASS (`1982` modules) | **`PASS`** (`1982` modules) | `npm run build`. |
| **Fox Gate I Assets** | `32/32` SHA-256 | **`32/32` SHA-256 PASS** | Verified against `GATE_I_FINAL_SHA256SUMS.txt`. |
| **Vitest (Unit/Component)** | `37/37` · `168/168` | **`37/37` files · `168/168` tests PASS** | Includes updated `PlayerStatsRail.test.tsx` (unauthenticated `—` + authenticated live `2/3` Heart) & `ProofPhotoForm.test.tsx`. |
| **Playwright Mocked** | `47/47` | **`47/47 PASS`** | Updated `dashboard.spec.ts:61` for honest unauthenticated Heart `—`. |
| **Playwright Live (Full Clean Run)** | `23/23` (`8.1m`) | **`24/24 PASS`** (`10.2m`, `workers=1`, `retries=0`) | Single clean run on isolated DB `int01b_d1f00101` (+1 comprehensive `habit-streak-heart.live.spec.ts` + full INT-01C.1 `proof-integrity.live.spec.ts` regression!). |
| **Prisma Validation & Drift** | `14` migrations, drift `0` | **`15` migrations, drift `0`** | Verified on fresh install (`lifequest_d_fresh`), populated `13 → 14 → 15` upgrade (`lifequest_d_upgrade`), backfill, and restore (`lifequest_d_restore`). |

## 2. Earlier Attempt Transparency (Preserved per Section 36)
- **Backend Run #1 (`int01b_d1be0001`):** `31/32` (`1` failed: `habitStreakAndHeart.test.mjs:216` expected `notifs.data.notifications` instead of `notifs.data` array) -> fixed -> **Clean Run #2 (`int01b_d1be0002`): `32/32 PASS`**.
- **Playwright Mocked Run #1:** `46/47` (`1` failed: `dashboard.spec.ts:61` asserted legacy hardcoded `'3'` for unauthenticated Hearts) -> updated to honest `'—'` -> **Clean Run #2: `47/47 PASS`**.
- **Playwright Live Run #1 (`int01b_d1f00101`):** **`24/24 PASS` on the very first run (`0` failed, `0` retries, `10.2m`)**.

## 3. Browser Visual Evidence
- `docs/integration/screenshots/int01d/01-habit-streak-and-date-proof.png`
- `docs/integration/screenshots/int01d/02-calendar-day-proof-card.png`
