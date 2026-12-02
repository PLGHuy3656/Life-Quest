# Final Contributor Ancestry & Attribution Report

**Verified on `origin/develop` @ `635f7a9ebccee30c6c7cb8cd4505fb051424ea11`**

## 1. Preserved Commit Authors (`git shortlog -sn origin/develop`)
| Team Member | Git Author Identity | Preserved Commits | Primary Domain |
|---|---|---:|---|
| **TV4** | `Foxber3656` (`113`) + `Phạm Lê Gia Huy` (`11`) | **124** | Frontend Web Architecture, Mascot Fox V2, Integration |
| **TV1** | `Huynh Van Kha` (`36`) + `huynhvankha06` (`23`) | **59** | Backend API, Prisma Schema, Auth, Core Work Domain |
| **TV2** | `LGH206` | **49** | Frozen Mobile UI Prototype & Capacitor APK (`INT-01M`) |
| **TV3** | `VKhamNguyen` | **12** | Social, Notifications, AI Studio Foundation (`PR #29`, `be_api_social`) |

- Original author metadata was **never rewritten** (no squash, no rebase, no force push). GitHub contributor graph association depends on each contributor's GitHub email mapping and default-branch (`main`) reachability, which completes upon the final `develop -> main` normal merge.

## 2. Historical Branch Reconciliation (14 Remote Branches)
| Remote Branch | Head SHA | Ancestor of `develop` | Classification |
|---|---|---:|---|
| `feature/ai-and-smart-engagement` | `6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764` | `True` | Integrated & hardened in `INT-01L` |
| `feature/mobile-ui` | `6f06cd680a6e2be84151b2d225b131bdd6c11d20` | `True` | Integrated (Frozen Mobile) |
| `feature/ui-mobile-demo-apk` | `1d4f697d67af8ddd3fcb93b179e77188dd10fce0` | `True` | Integrated via `INT-01M` (PR #38, 49 `LGH206` commits) |
| `fix/backend-pr-blockers` | `bf87e5e10b6aa69c182b7531afef7685a41d06f9` | `True` | Integrated |
| `fix/FE` | `ed0ce0233c156608252303951d377cb70666075d` | `True` | Integrated |
| `feature/tv4-frontend` | `2522672f4d394475c4d04e383e64e2d6b7060804` | `True` | Integrated |
| `api_fe_be` | `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` | `True` | Integrated |
| `be_api_social` | `632a0343ae570e856f6fe8c60bb050a5c829e630` | `True` | Integrated |
| `feature/notifications-and-jobs` | `1083a09602762aafc2764ae51eb1660c23a0937f` | `False` | Superseded by `be_api_social` + `INT-01E` |
| `feature/streaks-duos-challenges` | `2f783858e5f59b12017f45d94e1c57e13cc6753f` | `False` | Superseded by `be_api_social` + `INT-01I` + Collab Completeness |
| `feature/friends-and-social` | `20a9b595186e5ec0d2f45ac34fe2be66152fbf60` | `False` | Superseded by `be_api_social` + `INT-01F` |
| `feature/demo-mobile-ui` | `3e732317da820ce67a4c9845a2f66ed19ce358f1` | `False` | Superseded earlier prototype (replaced by `feature/ui-mobile-demo-apk`) |
| `feature/tv4-mascot-fox-v2` | `ce394a689f94fbe78f180372dfe836b8c510eba1` | `False` | Approved Gate I assets & runtime ported into `feature/tv4-frontend` + `INT-01K` |
| `feat/duo-social-audio` | `57a72e3525c08ae8b62f8e8e1088d83e6785291b` | `False` | Unapproved audio/wager scope — intentionally NOT activated |
