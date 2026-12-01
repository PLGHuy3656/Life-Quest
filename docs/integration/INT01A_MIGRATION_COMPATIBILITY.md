# INT-01A — Prisma Migration Compatibility & Reconciliation Report

**Date:** 2026-11-26  
**Prisma Version:** `7.10.1` (`prisma7.config.ts`)  
**Verified Engine:** Isolated disposable PostgreSQL `18.6` cluster (`127.0.0.1:55432`, temporary data directory — zero shared/host databases touched).

---

## 1. Root Cause of Migration Divergence

Both `origin/main` (`origin/fix/FE`) and `origin/develop` share the exact same first **9 migrations** through `20261115085330_add_quest_fields`. After that point, migration histories diverged:

| Branch | Migration #10 | Contents |
| --- | --- | --- |
| `origin/main` & `origin/fix/FE` | `20261125054500_add_auth_user_schedule_today` (126 lines) | Enums `ScheduleType`, `ExecutionStatus`; `User.emailVerifiedAt`, `User.lastLoginAt`; Tables `UserProfile`, `UserSettings`, `UserGamification`, `Session`, `QuestSchedule`, `QuestExecution`; 2 unique indexes; 8 foreign keys. |
| `origin/develop` | `20261126093728_init_all_remaining_modules` (720 lines) | **100% of `20261125054500` DDL (identical definitions)** PLUS `User.role`, 12 new enums, 28 new tables, 12 new unique indexes, and 34 new foreign keys. |

**Failure mode of naive merge:** Keeping both original SQL files causes `prisma migrate deploy` to fail immediately on `20261126093728_init_all_remaining_modules` with `ERROR: type "ScheduleType" already exists`.

---

## 2. Reconciliation Strategy Implemented

1. **Preserve `20261125054500_add_auth_user_schedule_today/migration.sql` completely untouched** (preserving checksum compatibility with all `main`-migrated databases).
2. **Convert `20261126093728_init_all_remaining_modules/migration.sql` into a pure non-overlapping delta** containing ONLY:
   - 12 new enums (`FocusStatus`, `Visibility`, `MediaStatus`, `CoinTransactionType`, `FriendshipStatus`, `DuoStatus`, `DuoMemberStatus`, `ChallengeStatus`, `ChallengeMemberStatus`, `RecommendationStatus`, `AiPlanStatus`, `ReportStatus`)
   - `ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'USER';`
   - 28 new tables (`FocusSession` through `AuditLog`)
   - 12 new unique indexes
   - 34 new foreign keys

---

## 3. Real Verification Results (3 Isolated Disposable PostgreSQL 18 Databases)

All three target database states were tested end-to-end on isolated disposable databases:

### Scenario 1 — Fresh Disposable Database (`lifequest_fresh`)

- **Procedure:** `npx prisma migrate deploy --config prisma7.config.ts`
- **Result:** **PASS**
  - Applied all **11 migrations** cleanly (`20261030210412_create_user` through `20261126093728_init_all_remaining_modules`).
  - `npx prisma migrate status --config prisma7.config.ts`: **`Database schema is up to date!`**
  - Table count in `public` schema: **39 tables** (38 domain tables + `_prisma_migrations`).
  - `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --config prisma7.config.ts --exit-code`: **`No difference detected.` (exit code `0`)**.

### Scenario 2 — Existing `main`-Migrated Database (`lifequest_main_upgrade`)

- **Initial state:** All 10 `origin/main` migrations applied + sentinel row inserted (`sentinel-main-1`, `main@test.local`, no `role` column yet).
- **Procedure:** `npx prisma migrate deploy --config prisma7.config.ts`
- **Result:** **PASS (Zero Data Loss)**
  - Applied only the single new delta migration `20261126093728_init_all_remaining_modules`.
  - `npx prisma migrate status --config prisma7.config.ts`: **`Database schema is up to date!`**
  - Sentinel row verified intact with default role: `sentinel-main-1 | main@test.local | USER`.

### Scenario 3 — Existing `develop`-Migrated Database (`lifequest_develop_compat`)

- **Initial state:** 9 common migrations + original `origin/develop` `20261126093728_init_all_remaining_modules` applied + sentinel row inserted (`sentinel-dev-1`, `dev@test.local`, `role = 'ADMIN'`).
- **Why manual resolve is required:** The database already contains all 38 domain tables and `User.role`, and `_prisma_migrations` already records `20261126093728_init_all_remaining_modules`, but does NOT record `20261125054500_add_auth_user_schedule_today`.
- **Non-destructive reconciliation procedure (MUST be run once on any existing `develop` DB before `migrate deploy`):**
  ```bash
  npx prisma migrate resolve --applied 20261125054500_add_auth_user_schedule_today --config prisma7.config.ts
  npx prisma migrate deploy --config prisma7.config.ts
  npx prisma migrate status --config prisma7.config.ts
  ```
- **Result:** **PASS (Zero Data Loss, Zero Destructive SQL)**
  - `20261125054500_add_auth_user_schedule_today` marked as applied.
  - `prisma migrate deploy`: `No pending migrations to apply.`
  - `prisma migrate status`: **`Database schema is up to date!`**
  - Sentinel row verified intact: `sentinel-dev-1 | dev@test.local | ADMIN`.
- **Important Caveat for `develop` DBs:** Because `20261126093728_init_all_remaining_modules/migration.sql` was trimmed to a delta, its file checksum differs from the checksum originally recorded in an existing `develop` database's `_prisma_migrations` table. `prisma migrate deploy` and `prisma migrate status` work cleanly (they do not reject modified checksums of already-applied migrations), **however `prisma migrate dev` will warn about checksum drift** on an existing `develop` DB. Developers using `prisma migrate dev` locally against an old `develop` DB should either recreate their local dev DB or update the checksum row in `_prisma_migrations` — never run `prisma migrate reset` on shared/staging/production databases.

---

## 4. Host / Shared Database Inspection Note

- Local Windows service `postgresql-x64-18` was **Stopped** and no `backend/.env` existed in `D:\Development\LifeQuest_Repo`.
- No shared or host database was started, altered, or queried during INT-01A. All verification ran strictly against a temporary disposable cluster that was stopped and removed afterward.
