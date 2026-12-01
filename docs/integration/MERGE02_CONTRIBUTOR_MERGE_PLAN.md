# MERGE-02 — Contributor Merge Plan & Conflict Resolution Policy

## 1. MERGE-02 Publication Scope
- **Included in MERGE-02:** All reviewed, owner-accepted integration work from `INT-01B.2`, `INT-00R.2c`, `INT-01C`, `INT-01C.V`, `INT-01C.V.1`, `INT-01C.1`, `INT-01D`, Combined Primary Cutover, and post-cutover Calendar UAT polish, built cleanly on top of `origin/develop @ 36117e8a570e2b142d8fd5abbb4df89be3b4ac8b` using normal Git merge history.
- **Explicitly Deferred Branches (Preserved Intact on `origin` for Future Normal Merges):**
  1. `origin/api_fe_be` (`5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6`) -> Normal merge in **Antigravity Track `INT-01F` (Friends & Private Social)** after reconciling `Goal.priority`, `Milestone` dates, and `SocialPostMedia` migrations with canonical `15`-migration chain.
  2. `origin/be_api_social` (`632a0343ae570e856f6fe8c60bb050a5c829e630`) -> Normal merge across **Codex Track (`INT-01E` / Messenger)** and **Antigravity Track (`INT-01F` / `INT-01G`)** once Messenger/Socket.IO/Social Media migrations are approved.
  3. `origin/feature/notifications-and-jobs` (`1083a09602762aafc2764ae51eb1660c23a0937f`, PR #30) -> Normal merge in **Codex Track `INT-01E` (Notification V2)** preserving `VKhamNguyen` commit ancestry.
  4. `origin/feature/ai-and-smart-engagement` (`6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764`, PR #29) -> Normal merge in **Codex Track AI Studio & Proof Verification**.
  5. `origin/feature/streaks-duos-challenges` (`2f783858e5f59b12017f45d94e1c57e13cc6753f`) & `origin/feat/duo-social-audio` (`57a72e3525c08ae8b62f8e8e1088d83e6785291b`) -> Normal merge in **Antigravity Track Duo Checkpoint** (after owner policy decision on Duo Coin Wager).
  6. `origin/feature/mobile-ui` (`6f06cd680a6e2be84151b2d225b131bdd6c11d20`) & `origin/feature/ui-mobile-demo-apk` (`1d4f697d67af8ddd3fcb93b179e77188dd10fce0`, PR #32) -> Normal merge in **Antigravity Track Mobile Integration** preserving `LGH206` commit ancestry.
  7. `origin/feature/tv4-mascot-fox-v2` (`ce394a689f459b12017f45d94e1c57e13cc6753f`) -> Reconcile remaining 6 historical mascot commits in **`INT-01K` (Fox Runtime)**.

## 2. Final 4-Contributor Ancestry Gate (Pre-Main)
Before `develop` is ever merged to `main`, all four contributors (`Foxber3656`, `Huynh Van Kha`, `VKhamNguyen`, `LGH206`) MUST have their approved original commits reachable from `origin/develop` via genuine normal Git merges — never via squash, rebase, fake attribution, or blanket `-s ours`.
