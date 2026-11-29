# FE-18K — Legacy Challenge Cleanup Report

**Checkpoint:** FE-18K — Streak Logic Finalization & Legacy Challenge Cleanup  
**Scope:** LOCAL-ONLY staged legacy audit and safe cleanup (`fix/FE`, HEAD `ed0ce02`)  
**Git Write Operations:** None (no `git reset`, `git clean`, commit, or destructive broad deletion)

---

## 1. Staged Cleanup Methodology

Every legacy Challenge file, route, import, and test was inventoried before modifying or removing anything:
1. Audited all files under `front-end/src/features/challenges/` and all references to `features/challenges`, `challengesStore`, and `/challenges` across `src/` and `e2e/`.
2. Confirmed that primary user journeys (Task Collaboration, Shared Quest Project, Habit Duel 1v1, and Duo/Group Social Streak) are fully covered in `src/features/collaboration/`, `src/features/work/`, and `src/features/messages/`.
3. Removed only verified dead UI/navigation entries while preserving shared helpers, state-machine compatibility, and deep-link redirects.

---

## 2. Removed Obsolete Legacy Challenge Artifacts

| Artifact / Entry | Status | Reason |
| --- | --- | --- |
| `front-end/src/features/challenges/ChallengesHubPage.tsx` | **Removed** | Replaced by contextual entry points in Tasks, Quests, Habits (`HabitDuelStreakSheet`), and Messenger; `/challenges` redirects to `/work/habits`. |
| `front-end/src/features/challenges/CreateChallengeWizard.tsx` | **Removed** | Generic 5-step Challenge Creation Wizard (Group/Task/Quest Challenges) replaced by compact `HabitDuelStreakSheet` (1v1 Habit Duel, `7/14/30` days). |
| `front-end/e2e/challenges.spec.ts` | **Removed** | Tested obsolete standalone Challenge Hub and 5-step Wizard; replaced by `e2e/collaboration.spec.ts`. |
| `AppShell.tsx` `ROUTE_TITLES['/challenges']` & `ROUTE_TITLES['/challenges/duos']` | **Removed in FE-18K** | Dead route title mappings since `/challenges` and `/challenges/duos` redirect immediately to `/work/habits`. |
| `HabitsPage.tsx` legacy dual-purpose tooltip (`"Thách đấu Habit 1v1 / Chia sẻ giữ Chuỗi"`) | **Updated in FE-18K** | Simplified to `"Thách đấu Habit 1v1"` to reflect TASK-only Social Streak and single MVP Challenge mode. |

---

## 3. Retained Files & Compatibility Bridges (Verified Active Dependencies)

| File / Route | Status | Active Dependency & Rationale |
| --- | --- | --- |
| `front-end/src/features/challenges/challengeFoxBridge.ts` | **Retained (Active)** | Imported by `FoxEventOverlay.tsx` (`CHALLENGE_FOX_CUES` maps approved Fox V2 clips and reduced-motion fallbacks). |
| `front-end/src/features/challenges/challengeTypes.ts` | **Retained (Active)** | Exports `DEMO_BUSINESS_TIMEZONE` used by `personalStreakStore.ts` and shared challenge domain types. |
| `front-end/src/features/challenges/challengePrivacy.ts` | **Retained (Active)** | Shared privacy/block/visibility guards referenced by `challengesStore.ts` and compatibility detail views. |
| `front-end/src/stores/challengesStore.ts` | **Retained (Shared Constants & Compatibility)** | Exports `DEMO_TODAY_KEY` used across `personalStreakStore.ts`, `socialCollaborationStore.ts`, `MessengerStreakCard.tsx`, `PersonalStreakCard.tsx`, `HabitDuelStreakSheet.tsx`, and compatibility notification/message deep links. |
| `front-end/src/features/challenges/ChallengeDetailPage.tsx` + `ChallengesPage.module.css` | **Removed (User Request)** | Legacy `/challenges/:challengeId` detail page removed; `/challenges` and `/challenges/*` now redirect cleanly to `/work/habits`. |
| `front-end/src/features/challenges/Challenges.test.tsx` | **Removed (User Request)** | Obsolete test suite for deleted `ChallengeDetailPage.tsx`; Habit Duel & Streak coverage lives in `HabitDuel.test.tsx`, `SocialCollaboration.test.tsx`, and `StreakRedesign.test.tsx`. |
| `/challenges` & `/challenges/*` in `router.tsx` | **Preserved as Redirects** | `<Navigate to="/work/habits" replace />` ensures any old `/challenges/:challengeId` link redirects cleanly to Habits without 404. |

---

## 4. Verification After Cleanup

- **TypeScript (`npm run typecheck`):** PASS (0 errors — zero broken imports)
- **ESLint (`npm run lint --max-warnings 0`):** PASS (0 errors, 0 warnings — zero unused imports)
- **Production Build (`npm run build`):** PASS
- **Vitest (`npx vitest run`):** **32/32 files passed · 151/151 tests passed**
- **Playwright E2E (`npx playwright test e2e/collaboration.spec.ts e2e/notifications.spec.ts e2e/friends.spec.ts`):** **6/6 tests passed** (verifying `/challenges` redirect to `/work/habits` and zero horizontal overflow across all 6 responsive viewports)
