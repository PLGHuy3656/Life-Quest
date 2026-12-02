# MERGE-03 — Contributor Ancestry Report

Verified via `git merge-base --is-ancestor <sha> HEAD` on `integration/merge03-social-messenger`:

| Member / Role | Branch / Ref | Commit SHA | Reachable (`is-ancestor`) | Classification | Notes |
|---|---|---|---|---|---|
| **TV1 (`Huynh Van Kha`)** | `origin/api_fe_be` | `d21f7b11b6048e1c059c845c1d410f1871fd090b` | **`True`** | `ANCESTRY_MERGED` | Merged via `89372142` -> Step A `d1ceec1b` |
| **TV1 (`Huynh Van Kha`)** | `origin/api_fe_be` | `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` | **`True`** | `ANCESTRY_MERGED` | Merged via `89372142` -> Step A `d1ceec1b` |
| **TV3 (`VKhamNguyen <vankham2006@gmail.com>`)** | `origin/be_api_social` | `632a0343ae570e856f6fe8c60bb050a5c829e630` | **`True`** | `ANCESTRY_MERGED` | Merged via Step C `646d1be4` (AI/Duo deferred) |
| **TV3 (`VKhamNguyen <vankham2006@gmail.com>`)** | Ancestor of `632a0343` (local media commit) | `7cdcc43512e417b2e5a262852233359d76f67534` | **`True`** | `ANCESTRY_MERGED` | Corrected attribution (TV3, NOT TV2): Git author verified as `VKhamNguyen <vankham2006@gmail.com>`; reachable through Step C `646d1be4` |
| **TV2 (Mobile Track)** | Mobile branches (pending) | N/A | `False` | `PENDING_FUTURE_TRACK` | TV2 Mobile branches remain pending for dedicated Mobile integration checkpoint |
| **TV3 / Other Unapproved Social Branches** | `origin/feat/duo-social-audio` (`57a72e35`) | `57a72e35...` | `False` | `DEFERRED` | Contains unapproved Duo Coin Wager / audio messaging; excluded from MERGE-03 |
| **TV4 (Core/Frontend/Integration)** | `origin/develop` (`1d44c48b`) & remaining feature branches | `1d44c48bc82b5ac8850b2d7b6b3dfc8ee58e619e` | **`True`** | `ANCESTRY_MERGED` | MERGE-01 & MERGE-02 baseline fully preserved; remaining unmerged TV4 feature branches accounted independently |
