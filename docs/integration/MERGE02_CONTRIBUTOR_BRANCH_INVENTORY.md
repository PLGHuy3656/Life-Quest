# MERGE-02 — Contributor Branch Inventory (Post-Fetch 2026-12-01)

**Remote:** `origin` (`https://github.com/PLGHuy3656/Life-Quest.git`)  
**Reference Baseline:** `origin/develop @ 36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`  
**Fetch Changes Observed:** `origin/feat/duo-social-audio` advanced `35f0210 -> 57a72e3` (2026-12-01 16:45:54 +0700 by `VKhamNguyen`); new tag `ui-mobile-demo-apk` created. `origin/develop` and `origin/main` did **not** advance since MERGE-01.

---

## 1. Remote Branch Inventory vs `origin/develop`

| Branch | Exact Tip SHA | Merge Base w/ `develop` | Behind / Ahead vs `develop` | Original Authors (Ahead of `develop`) | Migrations on Branch | Integration Status | Deferred Target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `origin/main` | `eebb91325ea724f458979db9f6618cbe275d1d2f` | `4975c85e7d` | 31 / 1 | Phạm Lê Gia Huy | 10 | Protected release branch (do not merge) | Final Release Gate |
| `origin/develop` | `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b` | `36117e8a57` | 0 / 0 | — | 13 | MERGE-01 baseline | Target of MERGE-02 |
| `origin/integration/merge01-auth-profile-friends-notifications` | `90f8cc9432687d91b8fac1e1be60e7f704aacd02` | `90f8cc9432` | 1 / 0 | — | 13 | `ORIGINAL_COMMIT_REACHABLE` (PR #31) | Completed |
| `origin/api_fe_be` | `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` | `e1df29bd10` | 4 / 2 | Huynh Van Kha | 15 (`SocialPostMedia`, `Goal.priority`, `Milestone` dates) | `PARTIALLY_INTEGRATED` (Friends/Upload patterns ported; original commits not yet merged) | `INT-01F` (Anti Track) |
| `origin/be_api_social` | `632a0343ae570e856f6fe8c60bb050a5c829e630` | `4975c85e7d` | 31 / 13 | VKhamNguyen, Phạm Lê Gia Huy | 15 (`messaging_realtime`, `duo_challenge_proof_storage`, `duo_meta_and_streak_lock`) | `SOURCE_PORTED_ONLY` (Media & Proof patterns ported; Social/Messenger/AI unmerged) | `INT-01F` / `INT-01E` |
| `origin/feat/duo-social-audio` | `57a72e3525c08ae8b62f8e8e1088d83e6785291b` | `4975c85e7d` | 31 / 15 | VKhamNguyen, Phạm Lê Gia Huy | 19 (adds `social_post_image_shape`, `duo_coin_wager`, `duo_pending_wager`, `social_post_media`) | `INCOMPATIBLE_PENDING_RECONCILIATION` (Duo Coin Wager conflicts with non-wagering rule) | Future Duo Checkpoint |
| `origin/feature/mobile-ui` | `6f06cd680a6e2be84151b2d225b131bdd6c11d20` | `4975c85e7d` | 31 / 43 | LGH206, Phạm Lê Gia Huy | 10 | `DEFERRED` (Mobile app track) | Mobile Integration |
| `origin/feature/ui-mobile-demo-apk` | `1d4f697d67af8ddd3fcb93b179e77188dd10fce0` | `4975c85e7d` | 31 / 50 | LGH206, Phạm Lê Gia Huy | 10 | `DEFERRED` (Mobile demo APK, open PR #32 -> `main`) | Mobile Integration |
| `origin/feature/demo-mobile-ui` | `3e732317da820ce67a4c9845a2f66ed19ce358f1` | `b53da11706` | 82 / 1 | LGH206 | 2 | `DEFERRED` (Historical mobile prototype) | Mobile Integration |
| `origin/feature/tv4-frontend` | `2522672f4d394475c4d04e383e64e2d6b7060804` | `2522672f4d` | 41 / 0 | — | 9 | `ORIGINAL_COMMIT_REACHABLE` | Completed |
| `origin/fix/FE` | `ed0ce0233c156608252303951d377cb70666075d` | `ed0ce0233c` | 20 / 0 | — | 10 | `ORIGINAL_COMMIT_REACHABLE` | Completed |
| `origin/feature/tv4-mascot-fox-v2` | `ce394a689f459b12017f45d94e1c57e13cc6753f` | `30b681d0ed` | 60 / 6 | Foxber3656 | 5 | `PARTIALLY_INTEGRATED` (Gate I 32/32 assets on develop; 6 historical mascot commits on branch) | `INT-01K` (Fox Runtime) |
| `origin/feature/ai-and-smart-engagement` | `6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764` | `4975c85e7d` | 31 / 8 | VKhamNguyen, Phạm Lê Gia Huy | 10 | `DEFERRED` (AI Studio / Proof Review, open PR #29 -> `main`) | AI Checkpoint (Codex) |
| `origin/feature/friends-and-social` | `20a9b595186e5ec0d2f45ac34fe2be66152fbf60` | `f7a34387ad` | 55 / 13 | VKhamNguyen, Foxber3656 | 13 | `DEFERRED` (Superseded/extended by `be_api_social`) | `INT-01F` (Anti Track) |
| `origin/feature/notifications-and-jobs` | `1083a09602762aafc2764ae51eb1660c23a0937f` | `c85d8a4b41` | 41 / 6 | VKhamNguyen | 10 | `PARTIALLY_INTEGRATED` (Core jobs/notifications on develop; open PR #30 -> `develop`) | `INT-01E` (Codex Track) |
| `origin/feature/streaks-duos-challenges` | `2f783858e5f59b12017f45d94e1c57e13cc6753f` | `bf9b53ff06` | 46 / 23 | VKhamNguyen, Foxber3656 | 15 | `PARTIALLY_INTEGRATED` (Streak models integrated; Duos/Challenges deferred) | Future Duo Checkpoint |
| `origin/fix/backend-pr-blockers` | `bf87e5e10b6aa69c182b7531afef7685a41d06f9` | `bf87e5e10b` | 32 / 0 | — | 10 | `ORIGINAL_COMMIT_REACHABLE` | Completed |

---

## 2. Deduplicated Unique Non-Merge Commits Ahead of `origin/develop`
Counted across all remote refs (`git log --all --not origin/develop --no-merges`, deduplicated by commit SHA):
- **`LGH206 <boysky12821@gmail.com>`**: `50` unique non-merge commits ahead of `origin/develop` (Mobile UI / APK tracks)
- **`Foxber3656 <phamlehuy3656@gmail.com>`**: `35` unique non-merge commits ahead of `origin/develop` (Integration / Mascot branches)
- **`VKhamNguyen <vankham2006@gmail.com>`**: `32` unique non-merge commits ahead of `origin/develop` (Social / Media / AI / Notifications / Duo / Audio tracks)
- **`Huynh Van Kha <huynhvankha100306@gmail.com>`**: `27` unique non-merge commits ahead of `origin/develop` (`api_fe_be` and historical branch ancestry)
- **`Phạm Lê Gia Huy <phamlehuy3656@gmail.com>`**: `1` unique non-merge commit ahead of `origin/develop` (`origin/main` merge/docs)

All remote contributor branches are preserved untouched. Zero contributor branches were deleted or rewritten.
