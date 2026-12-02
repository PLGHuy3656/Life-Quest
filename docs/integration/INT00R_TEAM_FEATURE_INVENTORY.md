# INT-00R team feature inventory

| Source | Observed change | Placement and proposed review owner |
| --- | --- | --- |
| `develop` | FE-19E UI freeze and manifest, Auth and productivity APIs, execution/focus, proof metadata, rewards, Friends/Social, streaks/duos/challenges | Merged. FE and BE review product applicability separately. Backend generic challenge routes still exist. |
| `integration/full-stack-sync` committed | Sync merge `73f947e`; Git tree matches `develop`. | Integration-only ancestry. |
| Integration working state | Session refresh, Task/Habit execution and scheduling, profile/settings, notification inbox, event bus/jobs, reward policy, live Friends/text Feed, Docker and tests. See index and untracked inventories in reconciliation report. | Local and overlapping with contributor APIs. Review source, assets and generated files separately. |
| `origin/api_fe_be` | `d21f7b1`, `5e21e2a`: live focus/execution and proof client, raw media upload/content/delete and social post media, Friends cancel/blocked/unblock, Goal priority and Milestone dates, Auth/client changes, frontend yarn lock. | Contributor-only. BE/FE and database review. Overlaps Auth, execution, Friends, Social, task UI and transport. |
| `origin/feature/ai-and-smart-engagement` | Four fetch updates: smart engagement, matching, memories, proof review, standalone AI client/fallback, Compose and Dockerfile. | Contributor-only. AI and Platform review. Minigame work needs scope approval. |
| `origin/feature/mobile-ui` | Six fetch updates in `mobile-demo`: Fox room, 3D GLB touch and wardrobe, nav/trigger and assets. | Contributor-only. Mobile/Fox UI. Separate package and lock. No matching v1 HTTP client found in the inspected `mobile/src` or `mobile-demo/src` search. |
| `origin/feature/demo-mobile-ui` | Earlier `mobile/` demo with separate packages and locks. | Contributor-only. Mobile team to select a maintained client and verify data sources. |
| `origin/feature/friends-and-social` | Independent Friends/Feed and mascot entitlement/actions/placement, migrations and generated outputs. | Diverged. Compare against merged and API-branch behavior. |
| `origin/feature/notifications-and-jobs` | EventBus, cron, notification and settings work based on an older develop tip. | Diverged. Integration working state already carries similar modules. |
| `origin/feature/streaks-duos-challenges` | Alternative streak, duo and general challenge work. | Diverged. Review against FE18F scope and already-merged modules. |
| `origin/feature/tv4-mascot-fox-v2` | Fox Gate I and earlier asset/runtime checkpoints. | Diverged by ancestry. FE-19E already includes frozen runtime. |
| `origin/feature/tv4-frontend`, `origin/fix/FE`, `origin/fix/backend-pr-blockers` | Frontend, freeze history, backend setup/blocker repairs. | Ancestors of develop. Local same-name rewritten histories are separate. |

Feature and branch ownership in these reports is a proposed team assignment. Individual contributor ownership remains unverified. Pushed code and test presence establish review candidates. Runtime or approval assertions require separate evidence.

## UI compatibility

The current `front-end/src/app/router.tsx` has no diff against fetched develop. It retains Tasks, Habits, Quests, Calendar, Profile/Friends, Notifications, Messenger, Shop/Wardrobe and Album. Legacy `/challenges` redirects to Habits at lines 159–160. FE19E route manifest and FE18L acceptance are historical visual evidence. Current slotting and responsiveness of Fox, Shop/Wardrobe, Album and collaboration views remain unverified visually. Preview stores coexist with API hooks. Review authenticated isolation at `app/providers.tsx`, `features/friends/FriendsHubPage.tsx`, `features/messages/MessagesPage.tsx` and work/detail hooks.
