# INT-01F — Security, Privacy & Regression QA Report

- **Checkpoint:** `INT-01F` (Parallel Track A — Friends, Friend Profile & Private Social Integration)
- **Workspace:** `D:\Development\LifeQuest_Worktrees\Anti_Social`
- **Branch:** `integration/social-media`
- **Common Baseline (`develop`):** `1d44c48bc82b5ac8850b2d7b6b3dfc8ee58e619e`
- **Contributor Normal Merge Commit:** `89372142db05e8314c1d9f0b4f87a4fb52e268a7` (`origin/api_fe_be` @ `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6`)
- **Date:** 2026-12-01
- **Overall QA Verdict:** **PASS (100% Green — 0 Failures, 0 Warnings, 0 Drift)**

---

## 1. Automated QA Summary Matrix

| Suite / Gate | Command / Scope | Result | Details |
|---|---|---|---|
| **Backend ESLint** | `npm run lint` (`backend`) | **PASS** | `0` errors, `0` warnings |
| **Backend Build + Prisma** | `npm run build` (`backend`) | **PASS** | 145 Babel files transpiled, Prisma `7.10.1` client generated |
| **Fresh Install Migration #16** | `prisma migrate deploy` + `migrate diff` on clean DB `int01f_fresh` | **PASS** | `16 / 16` migrations applied, `0` schema drift |
| **Populated Upgrade `15 -> 16`** | `docker-compose.anti-qa.yml` (`lifequest-anti-qa`, Web `45631`, API `45632`) | **PASS** | `16 / 16` migrations applied, `0` drift, pre-existing `anti_qa_marker_p00` preserved, Direct `200`, Nginx Proxy `200` |
| **Backend Integration Suite** | `node --test --test-concurrency=2` (`backend/tests/integration/*.test.mjs`) | **33 / 33 PASS** | `0` fail, `22.5s` — includes new 3-account `int01fFriendsProfileSocial.test.mjs` |
| **Frontend Typecheck** | `npm run typecheck` (`front-end`) | **PASS** | `0` TypeScript errors |
| **Frontend ESLint** | `npm run lint` (`--max-warnings 0`) | **PASS** | `0` errors, `0` warnings |
| **Frontend Production Build** | `npm run build` (`front-end`) | **PASS** | `1983` modules built cleanly |
| **Fox Gate I Asset Integrity** | `npm run verify:fox-gate` (`front-end`) | **32 / 32 PASS** | `32 / 32` SHA-256 checksums intact (`0` Fox asset mutations) |
| **Frontend Unit Tests (Vitest)** | `npm run test` (`front-end`) | **168 / 168 PASS** | `0` fail |
| **Playwright Mocked E2E** | `npm run test:e2e` (`front-end`) | **47 / 47 PASS** | `29.2s`, `0` fail |
| **Playwright Live E2E** | `npm run test:e2e:live` (`front-end`, dedicated Postgres `int01f-live-pg`) | **25 / 25 PASS** | `9.0m`, `0` fail, `0` retries — includes `friends-social.live.spec.ts` + new `int01f-social-profile.live.spec.ts` |

---

## 2. Security & Privacy Verification (`int01fFriendsProfileSocial.test.mjs`)

Executed against a real PostgreSQL 15 instance with 3 distinct authenticated accounts (**User A**, **User B (Friend)**, **User C (Stranger)**):

1. **Friend Request Lifecycle & Block Controls:**
   - Send request, list outgoing, cancel outgoing request (`DELETE /api/v1/friends/friend-requests/:requestId`), resend & accept.
   - Block user (`POST /api/v1/friends/:friendId/block`), verify `/api/v1/friends/blocked`, unblock via both `DELETE /api/v1/friends/:friendId/block` and `POST /api/v1/friends/:friendId/unblock`.
2. **Friend Profile Allowlist & Sensitive Field Non-Leakage (`GET /api/v1/friends/:friendId/profile`):**
   - Verified `200` for Friend B and Stranger C with strict SRS allowlist (`id`, `username`, `displayName`, `bio`, `avatarUrl`, `level`, `currentStreak`, `longestStreak`, `friendshipStatus`, `publicStats`).
   - Verified response NEVER exposes `email`, `passwordHash`, `tasks`, `habits`, `proofs`, `calendar`, `hearts`, or `coins`.
   - Verified `403` when either direction is blocked.
3. **Private Social Visibility Enforcement:**
   - `PRIVATE` posts: visible only to Author A; `403` for Friend B and Stranger C.
   - `FRIENDS` posts: visible to Author A and Friend B; `403` for Stranger C.
   - `PUBLIC` posts: visible to A, B, and C, except `403` when blocked.
4. **Authorized Share Privacy Preservation (`POST /api/v1/posts/:postId/share`):**
   - Friend B shares Author A's `FRIENDS`-only post as `PUBLIC`.
   - Stranger C can view Friend B's wrapper post, **cannot** view Author A's original content (`sharedPost: null`, `sharedPostUnavailable: true`).
   - Verified sharing never bypasses original post privacy or exposes original media IDs.
5. **Private Social Media & Duplicate-Proof Isolation:**
   - `POST /api/v1/media/social` uploads authenticated image (`social/<userId>/<uuid>.jpg`) via `LOCAL_PRIVATE_V1` without touching `ProofConsumption` or awarding XP/Coin.
   - Direct `/api/v1/media/:mediaId/content` returns `200` for Author A (composer preview) and `403` for Friend B and Stranger C.
   - Post-scoped `/api/v1/posts/:postId/media/:mediaId/content` returns `200` for authorized viewers (Author A, Friend B on `FRIENDS` post) and `403` for unauthorized/blocked viewers (Stranger C).
   - Explicit user-authorized proof sharing (`sourceType: 'EXECUTION_PROOF', sourceId: executionId`) reuses the existing proof media record with zero byte duplication and zero extra XP/Coin; non-owner proof sharing is rejected with `403`.
6. **Save / Saved Feed (`POST/DELETE /api/v1/posts/:postId/save`, `GET /api/v1/feed/saved`):**
   - Friend B saves Author A's `FRIENDS` post -> appears in `/api/v1/feed/saved`.
   - When Author A blocks Friend B or changes visibility to `PRIVATE`, the post is automatically filtered out of Friend B's `/api/v1/feed/saved`.

---

## 3. Live Browser E2E Verification (`25 / 25 PASS`)

- `front-end/e2e-live/int01f-social-profile.live.spec.ts`:
  - Registers and logs in User A and User B via live `/api/v1/auth`.
  - User A uploads a real Social photo via `social-photo-input`, publishes a `FRIENDS` post, and verifies the authenticated image renders in the feed.
  - User B accepts friendship, views User A's Friend Profile (`/profile/:uuid` -> `live-friend-profile`) verifying safe allowlist stats & non-leakage.
  - User B views User A's post image, saves the post and verifies it in the `"Đã lưu"` tab, shares the post (`POST /api/v1/posts/:postId/share`) and verifies the embedded `sharedPost` card renders cleanly.
- `front-end/e2e-live/friends-social.live.spec.ts`:
  - Full live friendship, block/unblock, feed interactions, and friend profile verification updated for live INT-01F behavior.
- All 23 existing live regression specs (Auth, Goals/Tasks/Habits, Photo Proof Integrity, Duplicate Rejection, Heart System, Calendar, Settings, Fox Mascot) passed `23 / 23` with `0` regressions.

---

## 4. Environment Hygiene & Isolation Verification

- `lifequest-anti-qa` (`docker-compose.anti-qa.yml`) was used exclusively for isolated populated `15 -> 16` upgrade QA and stopped cleanly (`docker compose -f docker-compose.anti-qa.yml down`, retaining QA volume for owner inspection if needed).
- Temporary Playwright Live Postgres container (`int01f-live-pg`) was removed cleanly after the `25 / 25` run.
- Primary Integration (`D:\Development\LifeQuest_Integration`), Codex Track B (`D:\Development\LifeQuest_Worktrees\Codex_Infrastructure`), `LifeQuest_Repo`, and `LifeQuest_Merge01` were **never modified**.
- No remote push, no `develop` merge, no `main` merge, and no Primary DB migration were performed.
