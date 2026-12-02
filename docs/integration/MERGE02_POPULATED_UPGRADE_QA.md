# MERGE-02 — Fresh Install & Populated Upgrade Migration QA

**Environment:** Isolated ephemeral PostgreSQL 18 (`merge02-qa-pg`, port `55439`, removed after QA; Primary `lifequest_uat01` untouched).

---

## 1. Fresh Installation (`merge02_fresh`)
- Command: `npx prisma migrate deploy --config prisma7.config.ts`
- Result: **15/15 migrations applied cleanly (`0` errors)**.
- Schema Drift Check: `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --config prisma7.config.ts --exit-code` -> **`No difference detected.` (exit code `0`)**.

## 2. Populated 13 -> 15 Upgrade & Idempotent Backfill (`merge02_upgrade`)
1. Applied first `13` canonical migrations (`origin/develop` baseline).
2. Seeded representative historical data: `2` Users, `2` UserProfiles, `1` accepted Friendship, `1` Goal, `1` Milestone, `3` completed Quests, `3` completed QuestExecutions, `3` `LOCAL_PRIVATE_V1` Media JPEG files (`2` identical bytes + `1` unique), `3` QuestProofs, `UserGamification` (`60` totalXp / `30` coinBalance), `XpTransaction`, and `CoinTransaction`.
3. Upgraded `13 -> 15` via `npx prisma migrate deploy --config prisma7.config.ts`: applied `20261201150000_add_proof_integrity_and_consumption` and `20261201163000_add_heart_system_and_daily_evaluation` cleanly (`0` errors).
4. Schema Drift Check: **`No difference detected.` (exit code `0`)**.
5. **Backfill Run #1 (`node ./build/src/scripts/backfillProofIntegrity.js`):**
   - `totalCompletedExecutionsWithProofs: 3`
   - `indexedActive: 2`
   - `indexedHistoricalDuplicates: 1`
   - `missingFiles: []`
   - `errors: []`
6. **Backfill Run #2 (Idempotency Verification):**
   - `totalCompletedExecutionsWithProofs: 3`
   - `alreadyIndexed: 3`
   - `indexedActive: 0`
   - `indexedHistoricalDuplicates: 0`
   - `missingFiles: []`
   - `errors: []`
7. **Historical Data & Reward Preservation:** `UserGamification` remained `{ totalXp: '60', coinBalance: '30' }`; original Media files and historical executions untouched.

## 3. Primary Compatibility Check (Read-Only)
- Command: `docker exec lifequest-primary-backend-1 npx prisma migrate status --config prisma7.config.ts`
- Result: **`15 migrations found in prisma/migrations — Database schema is up to date!`** (`0` new unapproved migrations required).
