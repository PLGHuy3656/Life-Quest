# INT-01C.1 — Full Regression Results

## 1. Final Clean Suite Comparison vs INT-01C / INT-01C.V.1 Baseline

| Suite | Previous Baseline | INT-01C.1 Final Result | Notes |
| --- | --- | --- | --- |
| **Backend Integration** | `24/24` | **`29/29 PASS`** (`27.9s`) | +5 new `proofIntegrity.test.mjs` scenarios (exact duplicate cross-entity, retry/abandon/replace, perceptual similarity + ack, concurrent race, per-user privacy). |
| **Backend ESLint & Build** | PASS (`0` warnings) | **`PASS`** (`0` warnings, `143` files compiled) | `npm run lint && npm run build`. |
| **Frontend Typecheck** | PASS | **`PASS`** (`tsc -b --noEmit`) | Zero errors. |
| **Frontend ESLint** | PASS (`0` warnings) | **`PASS`** (`0` warnings) | `npm run lint -- --max-warnings 0`. |
| **Frontend Production Build** | PASS (`1982` modules) | **`PASS`** (`1982` modules, `assets/index-BA_mYHUt.js`) | `npm run build`. |
| **Fox Gate I Assets** | `32/32` SHA-256 | **`32/32` SHA-256 PASS** | Verified against `GATE_I_FINAL_SHA256SUMS.txt`. |
| **Vitest (Unit/Component)** | `36` files / `166` tests | **`37/37` files · `168/168` tests PASS** (`69.10s`) | +2 new tests in `ProofPhotoForm.test.tsx`. |
| **Playwright Mocked** | `47/47` | **`47/47 PASS`** (`33.2s`) | All viewports (`1440..375`) and modules intact. |
| **Playwright Live (Full Clean Run)** | `22/22` (`7.2m`) | **`23/23 PASS`** (`8.1m`, `workers=1`, `retries=0`) | Single clean run on isolated DB `int01b_c1f00101` (+1 comprehensive `proof-integrity.live.spec.ts` covering Task exact duplicate, distinct recovery, similar warning + ack, and Habit exact duplicate). |
| **Prisma Validation & Drift** | `13` migrations, drift `0` | **`14` migrations, drift `0`** | Verified on both fresh install (`lifequest_fresh_qa`) and populated 13->14 upgrade (`lifequest_upgrade_qa`) + restore (`lifequest_restore_qa`). |

## 2. Earlier Attempt Transparency (Preserved per Section 26)
- **Live Run #1 (`int01b_c1e2e101`):** `18/23` (`5` failed due to stale test expectations from V-01/V-06 — `alt` text on `ProfileEditDrawer`, removed `INT-02F` banner text, `32px` fixture width, username length in new spec, and transient session hydration timing on `xp-coin-sync`).
- **Live Run #2 (`int01b_c1e2e202`):** `21/23` (`2` failed: `auth-profile-settings` needed clicking the new V-01 inline remove-confirm button; `proof-integrity` used `.test` TLD rejected by Joi email validator).
- **Targeted Rerun (`int01b_c1e2e303` / `int01b_c1e2e404`):** Confirmed `#login-email` and `exact: true` on Habit button in `proof-integrity.live.spec.ts`.
- **Final Accepted Full Clean Run (`int01b_c1f00101`):** **`23/23 PASS` (`0` failed, `0` skipped, `0` retries, `8.1m`)**.

## 3. Browser Visual Evidence
- `docs/integration/screenshots/int01c1/01-exact-duplicate-task-error.png`
- `docs/integration/screenshots/int01c1/02-similar-photo-warning.png`
- `docs/integration/screenshots/int01c1/03-habit-exact-duplicate-error.png`
