# MERGE-02 — Full Regression Results (Clean Publication Candidate)

**Tested Workspace:** `D:\Development\LifeQuest_Merge01` (`integration/merge02-proof-habit-heart @ d0d5334`)  
**Isolation:** Dedicated ephemeral PostgreSQL 18 (`55439`) + disposable server (`45838`/`45839`). Primary runtime (`45531`/`45532`/`lifequest_uat01`) untouched.

| Gate / Test Suite | Result | Exact Count / Evidence | Notes |
| --- | --- | --- | --- |
| **Backend `npm ci` + `prisma generate`** | **PASS** | `549` packages, Prisma `7.10.1` | Clean lockfile install |
| **Backend `npm run build` + `npm run lint`** | **PASS** | `145` files compiled, `0` warnings | Babel + ESLint `--max-warnings 0` |
| **Backend Integration Regression** | **PASS** | **`32 / 32`** (`0` fail, `14.2s`) | First run failed 1 CORS test due to custom `CORS_ORIGINS`; re-ran full 32/32 with default dev origins -> **32/32 PASS** |
| **Fresh Install Migration QA** | **PASS** | **`15 / 15`** applied, `0` drift | `merge02_fresh` |
| **Populated 13 -> 15 Upgrade + Backfill QA** | **PASS** | **`15 / 15`**, `0` drift, Run #1 (`2` active / `1` hist dup / `0` err), Run #2 (`3` alreadyIndexed) | `merge02_upgrade`; rewards preserved |
| **Primary Compatibility (Read-Only)** | **PASS** | **`15 / 15`** up to date | `lifequest_uat01` |
| **Docker Compose Reproducibility** | **PASS** | Direct `200`, Nginx proxy `200`, `uid=1000(node)` media write | `lifequest-merge02-qa`, zero manual DNS aliases |
| **Frontend `npm ci`** | **PASS** | `337` packages | Clean lockfile install |
| **Frontend `typecheck`** | **PASS** | `0` errors | `tsc -b --noEmit` |
| **Frontend `lint --max-warnings 0`** | **PASS** | `0` warnings | ESLint |
| **Frontend `build` + Fox Gate I** | **PASS** | `1982` modules, **`32 / 32`** Gate I SHA-256 verified | `GATE_I_FINAL_SHA256SUMS.txt` |
| **Frontend Vitest** | **PASS** | **`168 / 168`** tests (`37/37` files) | Unit & component suites |
| **Playwright Mocked** | **PASS** | **`47 / 47`** (`33.4s`) | Full responsive & UI suite |
| **Playwright Live (Single Clean Run, `0` retries)** | **PASS** | **`24 / 24`** (`8.4m`) | Initial run hit 1 failure (`23/24`) on `calendar-selected-day-list` testid wrapper; fixed in `d0d5334` and re-ran full clean suite -> **24/24 PASS** |
