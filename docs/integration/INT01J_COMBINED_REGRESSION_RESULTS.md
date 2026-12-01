# INT-01J — Combined Regression Results (BRANCH-LOCAL PASS — FULLY VERIFIED)

- **Ownership Update:** Antigravity is now the sole implementation agent for LifeQuest (Codex suspended).
- **Branch:** `integration/messenger-realtime` (isolated branch-local acceptance; `integration/social-media` preserved at `4f9f4518`, `integration/notification-infra` preserved at `3369b41f`; NiFi remained stopped throughout).

| Gate / Suite | Result | Details |
|---|---|---|
| **Backend ESLint** | **PASS** | `0` errors, `0` warnings |
| **Backend Build + Prisma** | **PASS** | `153` Babel files, Prisma `7.10.1` |
| **Mocked Realtime/Policy/Validation** | **4 / 4 PASS** | `messagePolicy`, `messagesValidation`, `socketSecurity` |
| **INT-01J & INT-00R.2d PostgreSQL Acceptance** | **6 / 6 PASS** | Schema isolation, Direct, Group, 10x Concurrency, Media ACL, Real Session Security (`4039 ms` revocation) |
| **Full Backend Integration Suite** | **32 / 32 PASS** | `tests/integration/*.test.mjs` (`20.5s`, `0` fail) |
| **Frontend Typecheck / ESLint / Build** | **PASS** | `0` TS errors, `0` warnings, `2014` modules |
| **Fox Gate I Asset Integrity** | **32 / 32 PASS** | `GATE_I_FINAL_SHA256SUMS.txt` verified |
| **Full Frontend Vitest** | **172 / 172 PASS** | `39` test files, `0` fail |
| **Full Playwright Mocked E2E** | **47 / 47 PASS** | `39.9s`, `0` fail |
| **Isolated Live Browser Messenger QA (`45731`/`45732`)** | **PASS (`12.2s`)** | 2 isolated browser contexts: Friends -> Messenger, Direct, Realtime, Typing, Image Attachment, Reload, Floating Chat shared state, Offline/Reconnect, Group Create/Invite/Rename, Unfriend Read-only |
| **Full Playwright Live E2E Regression** | **25 / 25 PASS** | `10.3m`, `0` retries, `0` fail (all 24 baseline live specs + `int01j-messenger.live.spec.ts`) |
