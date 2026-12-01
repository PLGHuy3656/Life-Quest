# INT-01C.V.1 — Contributor UI Comparison & Reconciliation Matrix

**Date:** 2026-12-01  
**Policy:** Read-only inspection via `git fetch --no-tags` / `git ls-tree`. Zero contributor branches merged; Warm Companion UI Baseline v1.0 preserved.

---

## 1. Inspected Contributor Refs (Exact Observed SHAs)

| Remote Branch | Exact SHA | Latest Commit Date & Subject | Top-Level Scope |
| --- | --- | --- | --- |
| `origin/be_api_social` | `632a0343ae570e856f6fe8c60bb050a5c829e630` | `2026-11-30` — `fix(backend): export questExecutionsRoute in executionsRoute.js` | `backend/`, `front-end/`, `ai-pipeline/`, `docs/`, `mascot/` |
| `origin/feat/duo-social-audio` | `35f0210aabdbdbec1d8a2a1deb5de128ee1fa8b6` | `2026-12-01` — `feat(duo,social,notifications,audio): add duo wager, 4 social image shapes, notification fixes, and chime audio` | `backend/`, `front-end/`, `ai-pipeline/`, `docs/`, `mascot/` |
| `origin/feature/mobile-ui` | `6f06cd680a6e2be84151b2d225b131bdd6c11d20` | `2026-11-30` — `style(nav): hide center Fox-eared (+) orb on Dashboard only` | `mobile/`, `mobile-demo/`, `LifeQuest-Mobile-UI/`, `backend/`, `front-end/` |
| `origin/feature/ui-mobile-demo-apk` | `1d4f697d67af8ddd3fcb93b179e77188dd10fce0` | `2026-12-01` — `fix(wardrobe): remove Fox assistant pill, align header on 1 row with synced coin icon, prevent label overlap` | `UI mobile demo/`, `mobile/`, `mobile-demo/`, `LifeQuest-Mobile-UI/`, `front-end/` |

---

## 2. UI Reconciliation & Reuse Assessment

| Domain | Contributor Implementation | Current Primary (`lifequest-primary`) | Reusable vs Conflict / Policy Decision |
| --- | --- | --- | --- |
| **Social Images** | `feat/duo-social-audio` adds 4 social image layout shapes. | `LiveSocialFeedPanel` supports live text posts (`FRIENDS`/`PRIVATE`), reactions, comments; image attach pending shared Media API. | **Reusable layout patterns** once Backend Social Post Media endpoint reuses `/app/storage/media`. |
| **Duo & Wager** | `feat/duo-social-audio` adds Duo coin wagering. | Frozen FE-19E product rule explicitly **prohibits Coin wagering** and limits competitive Challenge to Habit Duel 1v1 (`7/14/30d`). | **DO NOT MERGE wagering**; reconcile Duo pairing only with approved non-wagering TASK-only Social Streak rules. |
| **Audio / Chime** | `feat/duo-social-audio` adds chime audio feedback. | Silent visual feedback + Fox Event Overlay. | **Optional P2**; evaluate opt-in audio preference in Settings before adopting. |
| **Profile / Friends / Messenger** | `be_api_social` & `feat/duo-social-audio` iterate on social endpoints and notification fixes. | Profile + Avatar + Friends Hub live-verified; Messenger remains `MOCK_ONLY` (`B-06`). | Reconcile Backend Social/Notification fixes selectively via Codex (`INT-01D`/`INT-02`); keep Warm Companion UI Baseline v1.0. |
| **Mobile UI & APK** | `feature/mobile-ui` & `feature/ui-mobile-demo-apk` develop standalone Mobile/React Native UI (`mobile/`, `UI mobile demo/`). | Responsive Web (`375px`–`1440px`) in `front-end/`. | **Separate platform track** — keep decoupled from Web `front-end/`; align shared `/api/v1/*` contracts only. |
