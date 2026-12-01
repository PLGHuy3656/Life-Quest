# INT-00R next integration plan

## Recommended checkpoint

**INT-00R1 — reconcile migration lineage and assemble the Friends/Proof candidate.** Start after explicit authorization. Anchor review at fetched develop `e1df29b`, integration `73f947e`, and contributor branch `5e21e2a`.

1. Confirm with the team which environment databases and approved requirement records apply. Request read-only migration metadata before selecting a history. Preserve and review the integration index, unstaged files, untracked source and stash by provenance.
2. Choose one migration lineage and documented clean/upgrade path. Validate on disposable databases in the authorized checkpoint. Compare target schema and migration names/checksums against the runtime inventory.
3. Review the two API commits alongside local Auth, execution, Friends and Social edits. Resolve overlap file by file. Keep the local execution idempotency and current FE-19E routes under regression. Adopt the Friends lifecycle and private media only after data ownership, persistence and request contracts pass review.
4. Run focused Task proof and Habit eligibility tests in the disposable environment first. Follow with profile/friends, blocked access, social media and notification reliability across two accounts. Repeat web QA and verify frozen UI routes and visual states.
5. Sequence Shared Quest, Task Collaboration, Habit Duel and Messenger/Social Streak contract work after the core baseline. Compare mobile and AI changes separately with approved scope and their own test environments.

## QA evidence from this checkpoint

Windows PowerShell in `D:/Development/LifeQuest_Integration/front-end`, Node v24.21.0 and npm 11.19.0. PowerShell blocked the npm script shim, so the successful runs used `npm.cmd`.

| Check | Current command and result |
| --- | --- |
| Frontend typecheck | `npm.cmd run typecheck` passed, exit 0. |
| Frontend lint | `npm.cmd run lint` passed, exit 0. |
| Production bundle | `node node_modules/vite/bin/vite.js build --outDir <unique temp directory>` passed, exit 0, 1,975 modules. Vite reported large chunk warnings. Existing synced assets were used. Asset prebuild/sync and a clean-dependency install were outside this bundle check. |
| Full frontend Vitest | `npm.cmd test` passed, 36 files and 166 tests, zero failures. React Router, React act and jsdom WebGL warnings appeared. |
| Mocked browser E2E | Existing Playwright suite under `front-end/e2e`; no current run. |
| Sandbox live E2E | No verified isolated target or fresh run. |
| Docker/PostgreSQL live E2E | `front-end/e2e-live` contains seven suites for auth/profile, productivity, habit/streak, rewards, notifications and Friends/Social. No current run. |
| Backend integration | Eight node test files in `backend/tests/integration`; existing suites target HTTP and create records. No run against an existing database. |
| Mobile | Branch prototypes reviewed by source. No current build or suite run. |

Current tests apply to the integration working state. Earlier INT01/INT02 result files and FE19E visual snapshots are historical. Formal SRS, per-operation DTO/authority verification, contributor identity, deployed migration state, cross-account behavior and visual baseline parity remain open.

## Exit criteria for the next checkpoint

A reviewed migration plan with clean and upgrade evidence, one candidate for each overlapping API, and fresh clean-build and multi-account checks covering required proof, Friend transitions, reward/streak eligibility and private media. Report retest results before requesting the next rollout decision.

## Staged candidate blocker

`git diff --cached --check` failed on existing conflict markers in staged DesktopHeader and TaskDetailPage. Review the index against the passing checked-out versions before promoting any candidate. The unstaged diff check passed.
