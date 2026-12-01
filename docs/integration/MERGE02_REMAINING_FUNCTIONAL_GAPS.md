# MERGE-02 — Remaining Functional Gaps & Cumulative Feature Matrix

**Date:** 2026-12-01  
**Baseline:** MERGE-02 Candidate (Post INT-01C.1 + INT-01D + Combined Cutover + Calendar UAT Polish)

---

## 1. Cumulative LifeQuest Feature Classification

| Module | Runtime Status | Functional Integration | Git Publication (After MERGE-02) | Contributor Ancestry | Notes |
| --- | --- | --- | --- | --- | --- |
| **Auth** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` | Login, register, JWT refresh, session revocation, multi-account isolation |
| **Profile** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` | Persisted edits, Private Avatar upload/replace/remove (V-01) |
| **Friends** | `PARTIALLY_LIVE` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `SOURCE_PORTED_ONLY` (`d21f7b1` / `5e21e2a`) | Search/request/accept live; cancel outgoing, blocked list, friend profile deferred to `INT-01F` |
| **Task** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` | Full CRUD, schedule, mandatory photo proof, completion & rewards |
| **Quest (Goal)** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` | Hierarchy, progress aggregation from child leaf tasks |
| **Chặng (Milestone)** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` | CRUD + accurate child progress aggregation |
| **Habit** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` | 4-week calendar, per-habit current & longest streak (V-07), scheduled Mon–Sun stats, historical date proof detail |
| **Photo Proof** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `SOURCE_PORTED_ONLY` (`7cdcc435`) | Mandatory private upload, single persisted card, lightbox |
| **Proof Integrity** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` (integration) | SHA-256 + normalized SHA-256 + `PHASH_DCT_64_V1` advisory + `ProofConsumption` DB guard + backfill |
| **Calendar** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` | Live Tasks/Quests/Habits, historical Day View proof cards, lightbox, synced right panel, `Quá hạn`/`Sắp hết hạn` badges |
| **XP / Coin / Level** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` | Server-authoritative Reward Policy V1 + atomic ledgers |
| **Heart (Loss & Eval)** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` (integration) | Lazy `3/3`, 2-consecutive-failed-days deduction, bounded reconciliation (`MAX_RECONCILE_DAYS=14`), `PlayerStatsRail` tooltip |
| **Heart Recovery** | `DESIGN_ONLY` | `DEFERRED` | `DESIGN_ONLY` (docs in `develop`) | N/A | Approved for `INT-01H.1` (Discipline 3d, Natural 72h, Coin 100c/day) — **NOT implemented in MERGE-02** |
| **Notification V1** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `SOURCE_PORTED_ONLY` (`1083a096`) | EventBus + `HEART_LOST` + cron jobs + Notification Center |
| **Media (`LOCAL_PRIVATE_V1`)** | `LIVE_VERIFIED` | `IMPLEMENTED_IN_INTEGRATION` | `MERGED_TO_DEVELOP` | `SOURCE_PORTED_ONLY` (`7cdcc435`) | Docker Named Volume `/app/storage/media`, owner-authorized streaming |
| **Social (Feed/Posts/Images)** | `PARTIALLY_LIVE` (text) / `DEFERRED` (images) | `DEFERRED` | `DEFERRED` | `SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH` | Assigned to `INT-01F` (Antigravity Track) |
| **Albums / Moments / Memories** | `MOCK_ONLY` | `DEFERRED` | `DEFERRED` | `SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH` | Assigned to `INT-01G` (Antigravity Track) |
| **Messenger / Socket.IO / Group Chat** | `MOCK_ONLY` | `DEFERRED` | `DEFERRED` | `SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH` | Assigned to Codex Track |
| **Duo Challenge** | `MOCK_ONLY` | `DEFERRED` | `DEFERRED` | `SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH` | Assigned to Antigravity Track (Coin Wager out of approved scope) |
| **Shop / Wardrobe / Achievements** | `MOCK_ONLY` | `DEFERRED` | `DEFERRED` | `DESIGN_ONLY` / FE shell | Assigned to Antigravity Track (post `INT-01G`) |
| **Fox Companion** | `LIVE_VERIFIED` (Gate I 32/32) | `PARTIALLY_LIVE` (runtime reactions pending) | `MERGED_TO_DEVELOP` | `ORIGINAL_COMMIT_REACHABLE` (Gate I) | Full interactive runtime & Heart reactions assigned to `INT-01K` |
| **AI Studio & AI Proof Verification** | `DEFERRED` | `DEFERRED` | `DEFERRED` | `SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH` (`ebf137bb`) | Assigned to Codex Track |
| **Mobile APK Integration** | `DEFERRED` | `DEFERRED` | `DEFERRED` | `SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH` (`LGH206`) | Assigned to Antigravity Track |
| **NiFi & Notification V2** | `DESIGN_ONLY` | `DEFERRED` | `DEFERRED` | `DESIGN_ONLY` | Assigned to Codex Track (`INT-00R.3`, `INT-01E`) |

---

## 2. Mandatory SRS Remaining vs Optional / Out-of-Scope
- **Remaining Mandatory SRS Scope:** `INT-01E` (Notification V2 + Outbox), `INT-01F` (Full Friends & Private Social + Image Posts), `INT-01G` (Albums/Moments/Memories on shared Media), `INT-01H.1` (Heart Recovery & Coin Economy), `INT-01K` (Fox Runtime), Messenger/Socket.IO, Shop/Wardrobe/Achievements, AI Studio/Proof Review, Mobile Integration, and final 4-contributor Git ancestry gate.
- **Explicitly Out of Approved Scope:** Duo Coin Wager (`duo_coin_wager` / `duo_pending_wager`), Cloud/S3/MinIO/Cloudinary migration, account lockout at 0 Hearts.
