# MERGE-02 — Contributor Ancestry Audit

**Audit Date:** 2026-12-01  
**Baseline `origin/develop`:** `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`  
**Baseline `origin/main`:** `eebb91325ea724f458979db9f6618cbe275d1d2f`  

---

## 1. Reachable Authors on `origin/develop` (Pre-MERGE-02)
Verified via `git log origin/develop --format="%an <%ae>" --no-merges`:
- `Foxber3656 <phamlehuy3656@gmail.com>`: `37` commits (REACHABLE)
- `Huynh Van Kha <khahv100306@gmail.com>` + `Huynh Van Kha <huynhvankha100306@gmail.com>`: `34` commits (`27 + 7`) (REACHABLE)
- `Phạm Lê Gia Huy <phamlehuy3656@gmail.com>`: `1` commit (REACHABLE)
- `VKhamNguyen <vankham2006@gmail.com>`: `0` original commits reachable from `origin/develop` yet (all `32` unique commits reside on contributor branches — pending future normal merges).
- `LGH206 <boysky12821@gmail.com>`: `0` original commits reachable from `origin/develop` yet (all `50` unique commits reside on mobile branches — pending future normal merge).

> **Honesty Rule:** Functional porting of Media, Proof Verification, or Friends patterns into `integration/full-stack-sync` does **NOT** make the original contributor commits reachable in Git ancestry. Only a normal Git merge preserves original commit SHAs and parent ancestry.

---

## 2. Key Audited Contributor Commits

| Short Ref | Exact Full SHA | Original Author & Email | Commit Date | Remote Branches Containing Commit | In `origin/develop` | In `MERGE-02` Candidate | In `origin/main` | Classification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `7cdcc435` | `7cdcc43512e417b2e5a262852233359d76f67534` | `VKhamNguyen <vankham2006@gmail.com>` | `2026-11-30 15:52:43 +0700` | `origin/be_api_social`, `origin/feat/duo-social-audio` | `False` | `False` | `False` | `SOURCE_PORTED_ONLY` (Media & Docker architecture adapted; original commit pending normal merge in `INT-01F`/`INT-01E`) |
| `ebf137bb` | `ebf137bb65fd8883a53e392f5a04ce0ac323f022` | `VKhamNguyen <vankham2006@gmail.com>` | `2026-11-30 11:04:41 +0700` | `origin/be_api_social`, `origin/feat/duo-social-audio`, `origin/feature/ai-and-smart-engagement` | `False` | `False` | `False` | `DEFERRED` (AI proof review / smart engagement pending AI checkpoint normal merge) |
| `d21f7b1` | `d21f7b11b6048e1c059c845c1d410f1871fd090b` | `Huynh Van Kha <huynhvankha100306@gmail.com>` | `2026-11-30 13:23:35 +0700` | `origin/api_fe_be` | `False` | `False` | `False` | `SOURCE_PORTED_ONLY` (Friends/Upload delta audited; branch also adds `Goal.priority`, `Milestone` dates & `SocialPostMedia` migrations -> pending `INT-01F` normal merge) |
| `5e21e2a` | `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` | `Huynh Van Kha <huynhvankha100306@gmail.com>` | `2026-11-30 13:24:27 +0700` | `origin/api_fe_be` | `False` | `False` | `False` | `SOURCE_PORTED_ONLY` (FE API sync delta audited; pending `INT-01F` normal merge) |

---

## 3. Why MERGE-02 Does Not Force-Merge Unfinished Contributor Branches
1. **`origin/api_fe_be`** (`5e21e2a`) introduces 3 unapproved migrations (`20261129100000_add_goal_priority`, `20261129110000_add_milestone_dates_and_focus_target`, `20261130120000_add_social_post_media`) and skips canonical migration `20261125054500_add_auth_user_schedule_today`. Merging it into MERGE-02 would violate Section 18/31 (must keep exact 15-migration Primary compatibility with 0 new unapproved migrations).
2. **`origin/be_api_social`** (`632a034`) introduces 3 unapproved migrations (`messaging_realtime`, `duo_challenge_proof_storage`, `duo_meta_and_streak_lock`) plus Messenger/Socket.IO/AI modules explicitly deferred by Section 40.
3. **`origin/feat/duo-social-audio`** (`57a72e3`) introduces 7 unapproved migrations including `duo_coin_wager` and `duo_pending_wager`, which conflict with the non-wagering scope.
4. **`origin/feature/mobile-ui`** (`6f06cd6`) and **`origin/feature/ui-mobile-demo-apk`** (`1d4f697`) belong to the deferred Mobile track.
5. **No Blanket Ours Merge:** Per Section 14, we refuse to run `git merge -s ours` merely to fake commit reachability while discarding contributor features. Each branch remains intact on `origin` for genuine history-preserving normal merges during its assigned parallel checkpoint (`INT-01E`, `INT-01F`, `INT-01G`, AI, Duo, Mobile).
