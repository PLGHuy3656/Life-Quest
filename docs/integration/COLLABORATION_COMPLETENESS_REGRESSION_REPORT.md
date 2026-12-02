# Collaboration Functional Completeness — Regression & Visual Acceptance Report

## 1. Migration Governance
- **Canonical Migrations:** **25** (24 prior migrations preserved byte-identically + additive Migration #25 `20261202210000_collab_completeness_challenge_daily_group_quest_rbac`).
- **Fresh Install Verified:** All 25 migrations applied cleanly on fresh disposable PostgreSQL `int01b_*` databases (`0` drift).
- **Populated Primary Upgrade Verified:** Applied cleanly on live Primary `lifequest_uat01` preserving all existing Users, Quests, Media (`43/43` SHA-256), Coins, Hearts, Challenges, Group Quests, and historical Notifications.

## 2. Automated Verification Summary (0 Retries)
| Suite | Result | Retries |
| :--- | :---: | :---: |
| Backend ESLint (`--max-warnings 0`) & Babel Build (`174` files) | **PASS** | 0 |
| `collabCompletenessChallengeAndGroupQuest.test.mjs` (PART A 18 checks + PART B 28 checks) | **PASS (46/46 checks)** | 0 |
| `int01eOutboxNotificationV2.test.mjs` (Transactional Outbox + Notification V2) | **PASS** | 0 |
| `int01gAlbumsMomentsMemories.test.mjs` (20 scenarios) | **PASS** | 0 |
| `int01h1HeartRecovery.test.mjs` (20 scenarios) | **PASS** | 0 |
| `int01hShopWardrobeAchievements.test.mjs` (18 scenarios) | **PASS** | 0 |
| Real Multi-Browser Playwright Journeys A & B (3 authenticated contexts, real PNG uploads, reloads) | **`BROWSER_JOURNEYS_A_AND_B_PASS`** | 0 |
| Frontend Vitest Unit & Component Suite | **39/39 files, 172/172 tests PASS** | 0 |
| Frontend Typecheck (`tsc -b --noEmit`), ESLint (`0` warnings), Gate I (`32/32`), Vite Prod Build | **PASS** | 0 |

## 3. Real Runtime Visual Evidence (`docs/integration/screenshots/collab-completeness/`)
- `01-challenge-daily-detail.png` — Daily Challenge Detail modal with date strip, today proof upload box & leaderboard.
- `02-challenge-completed-history-proof.png` — Completed daily Challenge with rendered private proof photo, completion timestamp, history list & updated leaderboard (`1/3`, `Đã xong hôm nay`).
- `03-challenge-calendar-occurrence.png` — Calendar view for Duo Challenge participant.
- `04-group-quest-owner-detail-assignment.png` — Owner Quest Detail with live task assignment labels (`Giao: br_bob...`, `Giao: br_charlie...`).
- `05-group-quest-member-complete-structure.png` — Ordinary Member Quest Detail showing complete shared structure (all Milestones, all Tasks, assignees, NO edit controls, `Thực hiện ngay` ONLY on own task).
- `06-member-assigned-task-in-task-page.png` — Member personal Task page showing assigned shared Task with parent Group Quest badge.
- `07-member-role-management-and-progress.png` — Updated shared progress (`1/2 · 50%`) synced across Team Panel & Journey Map, per-member progress (`1/1 · 100%`), and Owner role controls (`Cấp Quản lý`, `Chuyển chủ`, `Xóa`).
