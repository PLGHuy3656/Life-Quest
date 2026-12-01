# LifeQuest — Current Cumulative System Status (Track A `INT-01F` Ready for MERGE-03)

**Primary Workspace:** `D:\Development\LifeQuest_Integration` (`develop` @ `1d44c48b` · 15 canonical migrations, untouched by Track A)
**Track A Workspace:** `D:\Development\LifeQuest_Worktrees\Anti_Social` (`integration/social-media` · 16 migrations incl. INT-01F Migration #16, 0 drift)
**Owner UAT Status:** MERGE-02 provisionally accepted by owner; Track A `INT-01F` verified on isolated QA (`lifequest-anti-qa`, Backend `33/33`, Vitest `168/168`, Playwright Mocked `47/47`, Playwright Live `25/25`), awaiting coordinated `MERGE-03`.

## Feature Classification Matrix
| Module / Capability | Status | Notes |
| --- | --- | --- |
| Auth, Session Restore & Multi-Account Isolation | `LIVE_VERIFIED` | JWT + refresh + single-flight recovery. |
| Profile, Settings & Private Avatar (`LOCAL_PRIVATE_V1`) | `LIVE_VERIFIED` | V-01 modal live avatar + confirmed removal; exempt from proof duplicate blocking. |
| Standalone Task, Quest (Goal), Chặng (Milestone) CRUD | `LIVE_VERIFIED` | V-02..V-05 resolved; single persisted proof card. |
| Mandatory Photo Proof & Reward Policy V1 | `LIVE_VERIFIED` | Server-authoritative XP/Coin/Level + atomic execution locks. |
| Photo Proof Duplicate Protection (`SHA-256` + `ProofConsumption`) | `LIVE_VERIFIED` | Deployed on Primary (`15` migrations); exact duplicate rejection + historical backfill. |
| Perceptual Image Similarity (`PHASH_DCT_64_V1`, Advisory) | `LIVE_VERIFIED` | Threshold `<= 10`; advisory warning + explicit `acknowledgeSimilarProof`. |
| Habit 4-Week Calendar, Per-Habit Streak (`V-07`), Weekly Stats & Date Proof Detail | `LIVE_VERIFIED` | Live `currentStreak`/`longestStreak`, Mon–Sun `weekCompleted/weekScheduled`, clickable 28-cell date proof gallery. |
| Journey Calendar Historical Media, Synced Detail Panel & Due-Soon Deadlines | `LIVE_VERIFIED` | Real Tasks/Quests/Habits, `4:3` proof cards + large lightbox, synced right detail panel, `Quá hạn`/`Sắp hết hạn` (48h) badges. |
| Heart System (`HeartAccount`, `HeartDailyEvaluation`, `HeartLedger`, Scheduler, Notification V1, `PlayerStatsRail`) | `LIVE_VERIFIED` | Lazy `3/3`, `firstEligibleDate = activationDate + 1`, bounded reconciliation `MAX_RECONCILE_DAYS=14`, zero retroactive penalties. |
| Heart Recovery (Discipline 3d, Natural 72h, Coin 100c/day) | `DESIGN_ONLY` | Approved by owner in `INT01H1_HEART_RECOVERY_APPROVED_REQUIREMENTS.md`; deferred to `INT-01H.1`. |
| Friends, Friend Profile & Private Social Feed (Images, Save, Share) | `LIVE_VERIFIED` (Track A QA) | `INT-01F`: cancel/blocked/unblock, strict-allowlist Friend Profile, `LOCAL_PRIVATE_V1` social media (`POST /media/social`), explicit proof sharing, Save/Saved feed, privacy-preserving Share. Pending `MERGE-03` for Primary. |
| Notifications V1 & Background Jobs | `LIVE_VERIFIED` | EventBus + `HEART_LOST` + `00:15` cron + bounded startup reconciliation. |
| Fox Companion Gate I (`32/32` SHA-256) | `LIVE_VERIFIED` | Untouched Gate I assets; runtime reactions deferred to `INT-01K`. |
| Achievements/Badges, Album/Moments, Messenger/Socket.IO, Collaboration/Habit Duel, Shop/Wardrobe | `MOCK_ONLY` | Explicitly bounded; Duo Coin Wager outside approved scope. |
| AI Proof Content Verification, AI Studio, NiFi, Notification V2, Mobile APK | `SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH` / `DESIGN_ONLY` | Deferred to parallel checkpoints (`INT-00R.3`, `INT-01E`, AI, Mobile). |
