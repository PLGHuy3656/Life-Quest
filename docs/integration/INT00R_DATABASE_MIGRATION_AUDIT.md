# INT-00R database and migration audit

## Migration history

The committed develop and integration trees match. The current integration index edits `backend/prisma/migrations/20261126093728_init_all_remaining_modules/migration.sql` in place, removing declarations already present in `20261125054500_add_auth_user_schedule_today`. The committed chain includes both scripts and repeats enums, tables/columns, indexes and foreign keys. The staged delta targets clean-start duplication and changes the file checksum for pre-existing databases.

`origin/api_fe_be` takes another path by moving the earlier auth/schedule migration into `migrations_archive`. It adds `20261129100000_add_goal_priority`, `20261129110000_add_milestone_dates_and_focus_target` and `20261130120000_add_social_post_media`. Combining that archive move with the local staged delta as-is would remove definitions expected by the delta. Preserve historical lineage for deployed systems and design the reconciliation only after learning which checksums and structures exist in each environment. The Friends/Social contributor branch contains an older four-migration sequence for Friends/Social and Fox placement/tier/cosmetics. Compare definitions and keys rather than stacking those migrations.

## Schema and runtime

- `backend/prisma/schema.prisma:254–381` contains Quest, Schedule, Execution, Focus, Media and QuestProof. Media has a unique storage key. Proof references Media. `schema.prisma:382–662` carries ledgers, streaks, friendships, social, duo/challenge and notifications. Shared projects, Messenger and Album are absent as dedicated models in the integration schema.
- `backend/prisma7.config.ts:12` reads `DATABASE_URL`. `backend/src/config/database.js:6` uses PostgreSQL through the Prisma adapter. Local untracked Compose declares Postgres 18 and a named volume. AI branch adds competing Docker files and an AI service. The local ignored environment file was inventoried by name.
- Prisma seed execution and runtime schema are unverified. No current seed entry was found in the inspected Prisma config or migration listing. Existing integration and browser live tests create state. No migration, seed, database or Docker command was run.

## Release gate

Database team should collect read-only migration names, completion status and checksums from each authorized environment, then compare the schema to the selected lineage. Validate an empty database and a representative upgrade using disposable copies in a later checkpoint. Confirm required-proof cleanup, reward ledger uniqueness and media ownership relationships. Applied migration state is **UNVERIFIED**.

## Committed migration paths

```text
backend/prisma/migrations/20261030210412_create_user/migration.sql
backend/prisma/migrations/20261102090731_create_goal/migration.sql
backend/prisma/migrations/20261110120806_create_milestone/migration.sql
backend/prisma/migrations/20261112132846_add_milestone_deleted_at/migration.sql
backend/prisma/migrations/20261113042238_create_quest/migration.sql
backend/prisma/migrations/20261113062230_add_quest_deleted_at/migration.sql
backend/prisma/migrations/20261113064132_add_delete_at_quest/migration.sql
backend/prisma/migrations/20261113111525_add_quest_is_pinned/migration.sql
backend/prisma/migrations/20261115085330_add_quest_fields/migration.sql
backend/prisma/migrations/20261125054500_add_auth_user_schedule_today/migration.sql
backend/prisma/migrations/20261126093728_init_all_remaining_modules/migration.sql
backend/prisma/migrations/20261128115514_add_auth_profile_settings_fields/migration.sql
backend/prisma/migrations/20261128120741_add_session_metadata/migration.sql
backend/prisma/migrations/migration_lock.toml
```
