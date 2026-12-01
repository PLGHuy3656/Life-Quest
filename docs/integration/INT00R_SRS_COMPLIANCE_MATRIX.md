# INT-00R requirements compliance matrix

Formal SRS verification is **incomplete**. No identified approved SRS was found in the checked workspace filename/doc searches and the linked ChatGPT project could not be retrieved. No Confluence source or approval record was verified. The references below are the approved product context supplied in the brief and the repository's FE-18F/FE-19E baseline. Earlier FE-18A–E Challenge material is historical. INT-02F media architecture is a proposal.

| Requirement / reference | Source behavior and evidence | Assessment |
| --- | --- | --- |
| Task CRUD/completion, FE18F Task | Typed quest/execution clients, `useWorkData.ts`, `TaskDetailPage.tsx`. `executionsService.js:271` enforces required proof. | Partial. Proof upload exists on contributor branch only. |
| Task share/forward vs invite, cooperative collaboration | `TaskShareCollabSheet.tsx` and collaboration store, with no corresponding mounted server module. | Preview only. |
| Daily Habit and valid check-in, FE18I | `executionsService.js:47,100,279–331` validates schedule occurrence, guards duplicate completion and records streak at completion. Current-day reward eligibility still requires verification. | Wired, rule verification incomplete. |
| Habit Duel 1v1, longest eligible streak in shared window, FE18J | `HabitDuelStreakSheet.tsx`; mounted generic `challengesRoute.js` uses member and leaderboard resources. | Preview parity only. Server contract mismatch. |
| Quest/milestone and Shared Quest Project | `questsRoute.js` and `milestonesRoute.js` exist. `SharedQuestProjectPanel.tsx` and collaboration state represent shared roles, assignment and review in UI. | Solo wired. Shared server operations absent. |
| Personal Streak, once per qualifying local day | `streaksService.js` and `streaksApi.ts`, backed by execution completion with schedule timezone checks and local-day qualification code. | Wired, mixed preview/live boundaries. Scheduled Task eligibility, late completion and retry need runtime verification. |
| Social Streak, original completed Task, correct conversation, distinct eligible senders, duo 2/2, group ceil(N/2) | `MessengerStreakCard.tsx`, collaboration store, `MessagesPage.tsx:57–67`. No conversation/member/message mount. | Frontend preview. Server validation absent. |
| Private Friends, feed, Messenger, Moments and Album | Existing Friends and text Feed paths in integration. Missing live blocked-list/cancel/unblock locally. Contributor routes add them. Messenger and Album use preview state. | Partial. Multi-account privacy unverified. |
| Private evidence | `proofsValidation.js` defaults PRIVATE; `proofsService.js` checks execution and media owner. Contributor branch adds binary transport. | Partial, production storage/access unverified. |
| Fox V2, event playback and presentation-only replay | FE19E runtime, `FoxEventOverlay.tsx`, `foxEventOverlayStore.ts`, and `features/mascot` tests. Server ledger in execution completion. | UI preserved by source. End-to-end replay invariants unverified. |
| Frozen scope | Legacy Challenge UI redirects, but generic challenge API remains. AI branch has minigame generation edits and mobile has a separate interactive Fox room. | Keep outside reconciliation unless product scope is confirmed. |
