# INT-01D — Contributor Habit, Streak, Calendar & Heart Audit

## 1. Audited Remote Branches, SHAs, Merge Bases & Deltas
| Remote Ref | Verified HEAD SHA | Merge Base with `HEAD` | Ahead / Behind (`HEAD...ref`) | Relevant Habit / Streak / Heart Findings |
| --- | --- | --- | --- | --- |
| `origin/develop` | `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b` | `36117e8a` | `2 / 0` | Baseline MERGE-01 develop; no Heart tables or per-habit streaks. |
| `origin/api_fe_be` | `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` | `e1df29bd` | `6 / 2` | Proof routes & SocialPostMedia; no Heart or per-habit streak. |
| `origin/be_api_social` | `632a0343ae570e856f6fe8c60bb050a5c829e630` | `4975c85e` | `33 / 13` | Media/Social/Admin report XP/Coin penalty (`adminRepository.js`); no Heart model. |
| `origin/feat/duo-social-audio` | `35f0210aabdbdbec1d8a2a1deb5de128ee1fa8b6` | `4975c85e` | `33 / 14` | Duo Coin Wager & Audio (explicitly deferred / not merged). |
| `origin/feature/streaks-duos-challenges` | `2f783858e5f59b12017f45d94e1c57e13cc6753f` | `bf9b53ff` | `48 / 23` | Global `StreakRule` / `Streak` / `streakJobs.js` (already integrated in INT-01B); no per-habit streak or Heart tables. |
| `origin/feature/notifications-and-jobs` | `1083a09602762aafc2764ae51eb1660c23a0937f` | `c85d8a4b` | `43 / 6` | `node-cron` + `runWithGuard` + `notificationsService.notifyUser` (already integrated and reused for Heart jobs & notifications). |
| `origin/feature/ai-and-smart-engagement` | `6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764` | `4975c85e` | `33 / 8` | AI proof verification / smart engagement (deferred). |

## 2. Reuse & Attribution Decision
- **Reused existing integration infrastructure:** `Quest`, `QuestSchedule`, `QuestExecution`, `occurrencePolicy.js` (`HABIT_TIMEZONE = 'Asia/Ho_Chi_Minh'`, `isScheduledOn`), `habitHistory.js`, `jobs/index.js` (`runWithGuard`), `notificationsService.notifyUser`, `LOCAL_PRIVATE_V1` media retrieval, and `ProofConsumption` (INT-01C.1).
- **Newly implemented in INT-01D:** `computeHabitStreaks` & expanded `getHabitHistory`, `HeartAccount` / `HeartDailyEvaluation` / `HeartLedger` (migration #15), `heartService.js`, `heartJobs.js`, and Frontend integration in `HabitDetailModal.tsx`, `CalendarDayProofs.tsx`, and `PlayerStatsRail.tsx`.
- **Contributor Git history:** Preserved intact without squash, rebase, force push, or branch deletion.
