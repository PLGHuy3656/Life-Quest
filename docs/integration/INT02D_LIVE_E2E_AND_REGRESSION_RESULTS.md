# INT-02D — Live E2E, Backend, Unit & Regression Test Results

**Checkpoint:** `INT-02D` (LOCAL-ONLY Integration)  
**Execution Policy:** Heavy suites executed strictly sequentially against real Docker Backend (`127.0.0.1:3000`) & PostgreSQL 18 (`lifequest-int01a2`).

---

## 1. Automated Verification Matrix (Baseline vs New)

| Gate / Suite | Existing Baseline | New (INT-02D) | Total | Exit Code | Status |
|---|---:|---:|---:|---:|---|
| Backend ESLint (`npm run lint`) | `0` err / `0` warn | — | `0` err / `0` warn | `0` | **PASS** |
| Prisma Validate / Migrate Status / Diff | `11/11` (`0` drift) | `0` new | `11/11` (`0` drift) | `0` | **PASS** |
| Backend `questMilestoneAndAuth.test.mjs` (disposable DB) | `4/4` | — | `4/4` | `0` | **PASS** |
| Backend `notificationsAndJobs.test.mjs` | `3/3` | — | `3/3` | `0` | **PASS** |
| Backend `rewardPolicyV1.test.mjs` | `3/3` | — | `3/3` | `0` | **PASS** |
| Backend `rewardsAndExecutions.test.mjs` | `1/1` | — | `1/1` | `0` | **PASS** |
| Backend `habitCalendarStreak.test.mjs` | `2/2` | — | `2/2` | `0` | **PASS** |
| Backend `notificationsLiveAndReliability.test.mjs` | — | `2/2` | `2/2` | `0` | **PASS** |
| **Total Backend Integration** | **`13/13`** | **`2/2`** | **`15/15`** | **`0`** | **PASS** |
| Frontend `npm run typecheck` | `0` errors | — | `0` errors | `0` | **PASS** |
| Frontend `npm run lint` (`--max-warnings 0`) | `0` err / `0` warn | — | `0` err / `0` warn | `0` | **PASS** |
| Frontend `npm run build` + Fox V2 Gate I | `32/32` assets | — | `32/32` assets | `0` | **PASS** |
| Frontend Vitest (`npx vitest run`) | `23` files / `111/111` | — | `23` files / `111/111` | `0` | **PASS** |
| Frontend Mocked Playwright (`npx playwright test`) | `33/33` | — | `33/33` | `0` | **PASS** |
| Frontend Live Playwright (`playwright.live.config.ts`) | `11/11` | `3/3` | **`14/14`** | **`0`** | **PASS** |

---

## 2. Live Browser E2E Breakdown (`front-end/e2e-live/notifications.live.spec.ts` — `3/3 PASS`)

*Test setup note:* Because Friends/Social UI pages are intentionally out of scope for INT-02D, test users trigger real domain events (`POST /friend-requests`, `/accept`, `/pokes`, `/posts`, `/reactions`, `/comments`) via real Backend APIs (never inserting fabricated notification rows directly), while all login, bell badge, inbox filtering, reading, navigation, mark-all-read, settings toggle, reload, logout, and error-recovery interactions are executed through the real Chromium browser UI.

1. **Test 1 — Scenarios A, B & C (`11.4s`):** Empty inbox -> 4 real EventBus notifications -> unread badge `4` -> click `social.comment` (marks read `4 -> 3`, shows honest pending notice without broken route) -> click `social.poke` (marks read `3 -> 2`, navigates safely to `/work`) -> `Đánh dấu tất cả đã đọc` -> badge clears & survives `page.reload()`.
2. **Test 2 — Scenarios D & E (`17.2s`):** Disable `notificationEnabled` via `/settings` (`Thông báo` tab) -> persists across reload -> incoming Poke suppressed -> User A reads notification -> Logout -> Login User B in same browser -> User B sees only own `friend.accepted` notification, zero leakage of User A, unauthorized API `markRead` returns `404` -> Logout -> Re-login User A -> history & read status persist.
3. **Test 3 — Scenario F (`4.8s`):** Temporary network failure on `GET /api/v1/notifications` displays `ErrorBanner` (distinct from empty inbox) -> Retry recovers cleanly to real empty inbox -> missing UUID `markRead` returns `404`.

---

## 3. Read-Only PostgreSQL Verification

Executed directly against `lifequest-int01a2` PostgreSQL 18 (no tokens/credentials exposed):
- **`Notification` summary:** `113` total persisted rows across `11` real event types (`friend.request`, `friend.accepted`, `social.poke`, `social.comment`, `social.reaction`, `streak.at_risk`, `challenge.invite`, `challenge.completed`, `duo.streak_lost`, `streak.frozen`, `streak.lost`), `48` read (`readAt IS NOT NULL`), `65` unread (`readAt IS NULL`), `0` orphaned `userId` records.
- **`UserSettings` preferences:** `210` users enabled, `4` users disabled.
- **Gamification ledger integrity preserved:** `XP_RECONCILIATION_MISMATCHES = 0`, `COIN_RECONCILIATION_MISMATCHES = 0`.

---

## 4. Visual Evidence (`docs/integration/screenshots/int02d/`)

1. [01-empty-inbox.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02d/01-empty-inbox.png)
2. [02-bell-unread-badge.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02d/02-bell-unread-badge.png)
3. [03-notification-list-unread.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02d/03-notification-list-unread.png)
4. [04-notification-read-and-notice.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02d/04-notification-read-and-notice.png)
5. [05-supported-destination-navigation.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02d/05-supported-destination-navigation.png)
6. [06-mark-all-read.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02d/06-mark-all-read.png)
7. [07-notification-preferences.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02d/07-notification-preferences.png)
8. [08-error-and-recovery.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02d/08-error-and-recovery.png)
