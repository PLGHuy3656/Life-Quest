# Challenge Daily Execution Completeness Report

## 1. Root Causes Identified
1. **Missing Daily Schedules:** Creator `ChallengeMember` had `participantQuestId: null`, and accepted invitees only received a `QuestSchedule` if `sourceQuestId` was already recurring; standalone Duo/Group Challenges had no daily schedule and never appeared in Calendar.
2. **Metadata-Only Detail Modal:** `HabitCollaborationAndChallengesSection.tsx` only displayed challenge metadata and leaderboard without daily execution controls, proof upload, completion history, or authorized proof viewing.
3. **Missing Daily Cap & Target Validation:** `ChallengeProgressLog` enforced `(challengeId, userId, executionId)` uniqueness but lacked `(challengeId, userId, businessDay)` max-1-per-day enforcement and target-vs-eligible-days validation.
4. **Heart Penalty Risk:** Adding a `DAILY` `QuestSchedule` to a Challenge `participantQuestId` could have inflated `heartService.js` `requiredCount` unless explicitly excluded.

## 2. Implemented Architecture & Reuse
- **Additive Migration #25 (`20261202210000_collab_completeness_challenge_daily_group_quest_rbac`):** Added `UNIQUE ("challengeId", "userId", "businessDay")` on `ChallengeProgressLog`.
- **Service (`backend/src/modules/collaboration/challengeExecutionService.js`):**
  - `getEligibleBusinessDays(startAt, endAt)` in `Asia/Ho_Chi_Minh`.
  - `ensureChallengeParticipantActivityTx(tx, { challenge, member })`: idempotently provisions personal executable `Quest` (`xpReward=0, coinReward=0, proofRequirement='REQUIRED'`) + active `DAILY` `QuestSchedule` (`recurrenceRule: { frequency: 'DAILY', challengeId, challengeMode }`) for creator, accepted invitees, and pre-existing accepted challenges (reconciliation without fabricating historical executions).
  - `GET /api/v1/collaboration/challenges/:challengeId/detail`: returns daily date strip states (`COMPLETED`, `TODAY_PENDING`, `FUTURE`, `MISSED`, `ENDED`, `INCOMPLETE`), completion history with timestamps & viewer-only private proof URL (`/api/v1/media/:mediaId`), and live leaderboard (`completedToday` badge).
  - `POST /api/v1/collaboration/challenges/:challengeId/complete-day`: atomic transaction (`proof_user` -> `quest_exec` -> `challenge_day` lock order), reuses private `Media` storage, SHA-256 / normalized SHA-256 duplicate rejection, advisory perceptual similarity, `ProofConsumption`, and `QuestExecution`.
- **Heart Protection (`heartService.js`):** Excludes `ChallengeMember.participantQuestId` from daily Heart penalty evaluation.
- **Calendar & Habit UI (`ChallengeDailyDetailModal.tsx`, `calendarUtils.ts`, `todayService.js`):**
  - Keeps Duo & Group Challenges natively in Habit with full-width horizontal cards (0 Xu, non-wagering).
  - Calendar renders authorized Challenge occurrences with mode & completion state and navigates directly to `/work/habits?filter=challenges&challengeId=<id>&date=<YYYY-MM-DD>`.
  - Count-based policy: missing a day does NOT reset accumulated progress; future & expired completions are rejected.

## 3. Verified Acceptance Evidence
- **Backend (`collabCompletenessChallengeAndGroupQuest.test.mjs` PART A):** 18/18 checks PASS (real PostgreSQL + real PNG proof bytes).
- **Real Multi-Browser Journey A:** PASS (0 retries).
- **Screenshots:** `docs/integration/screenshots/collab-completeness/01-challenge-daily-detail.png`, `02-challenge-completed-history-proof.png`, `03-challenge-calendar-occurrence.png`.
