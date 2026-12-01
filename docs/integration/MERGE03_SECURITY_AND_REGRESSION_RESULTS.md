# MERGE-03 — Security & Full Combined Regression Results

- **Candidate Branch:** `integration/merge03-social-messenger`
- **Verdict:** **100% PASS (0 Failures, 0 Skips, 0 Warnings, 0 Retries)**

| Suite / Gate | Discovered / Executed | Passed | Failed / Skipped | Details |
|---|---|---|---|---|
| **Backend ESLint** | `src/**/*.js` | **PASS** | `0 / 0` | `0` warnings (`--max-warnings 0`) |
| **Backend Build + Prisma** | `153` files | **PASS** | `0 / 0` | Prisma `7.10.1` + Babel `5.4s` |
| **Mocked Realtime/Policy/Validation** | `4` | **`4 / 4`** | `0 / 0` | `messagePolicy`, `messagesValidation`, `socketSecurity` |
| **INT-01J & INT-00R.2d PostgreSQL Acceptance** | `6` | **`6 / 6`** | `0 / 0` | Schema isolation, Direct, Group, 10x Concurrency, Media ACL, Real Session Security (`3970 ms` passive revocation) |
| **Full Backend Integration Suite** | `33` | **`33 / 33`** | `0 / 0` | `20.1s` — includes INT-01F 3-account Social/Profile/Media/Proof/Save/Share + Heart/Habit/Quest/Auth |
| **Frontend Typecheck & ESLint** | `src/**/*.{ts,tsx}` | **PASS** | `0 / 0` | `0` TS errors, `0` warnings |
| **Frontend Build + Fox Gate I** | `2015` modules / `32` assets | **PASS (`32/32`)** | `0 / 0` | `GATE_I_FINAL_SHA256SUMS.txt` intact |
| **Full Frontend Vitest** | `172` (`39` files) | **`172 / 172`** | `0 / 0` | `0` fail |
| **Full Playwright Mocked E2E** | `47` | **`47 / 47`** | `0 / 0` | `23.5s` |
| **Full Playwright Live E2E (`0` retries)** | `26` | **`26 / 26`** | `0 / 0` | `10.2m` — 24 baseline + `int01f-social-profile.live.spec.ts` + `int01j-messenger.live.spec.ts` (real mouse click on `messenger-send-btn` verified after ChibiFox fix!) |
