# LIFEQUEST — FE-18E: CHALLENGE LOGIC HARDENING & FRONTEND REGRESSION REPAIR REPORT

**Date:** 2026-11-29  
**Phase:** `FE-18E` (LOCAL-ONLY Frontend Hardening — No Git operations, No Backend/Prisma/Docker/Fox Gate I edits)  
**Audit Baseline:** `docs/frontend/FE18D_CHALLENGE_LOGIC_AUDIT.md`, `FE18D_TASK_HABIT_QUEST_MAPPING.md`, `FE18D_CHALLENGE_STATE_MACHINE.md`, `FE18D_STREAK_RULE_DECISIONS.md`, `FE18D_LOGIC_TEST_GAPS.md`

---

## 1. Git Baseline & Safety Verification

- **Repository:** `D:\Development\LifeQuest_Repo`
- **Branch:** `fix/FE`
- **HEAD Commit:** `ed0ce02 feat(frontend): implement FE-16C Friends Hub, FE-17C Notifications Center, Fox sync & Social/Profile UX upgrades`
- **Backend (`D:\Development\LifeQuest_Integration`):** Unmodified (READ-ONLY).
- **Safety Compliance:** Zero Git write operations (`commit`, `push`, `merge`, `rebase`, `reset`, `clean`), zero Backend/Prisma/Docker/PostgreSQL changes, zero Fox Gate I edits (32/32 Gate I assets SHA-256 verified during build).

---

## 2. Files Changed

- `front-end/src/features/challenges/challengeTypes.ts` — Added typed `ChallengeActionErrorCode` & `ChallengeActionResult<T>`, explicit `ChallengeActivitySource` (`TASK | HABIT | QUEST`) + `ACTIVITY_SOURCE_META` (`PREVIEW_ONLY`), `qualifiedDayKeys` on `ChallengeParticipant`, `evaluatedDayKeys` on `ChallengeStreakInfo`, `DEMO_BUSINESS_TIMEZONE` (`Asia/Ho_Chi_Minh`), and `formatDemoBusinessDayKey`.
- `front-end/src/stores/challengesStore.ts` — Hardened all state transitions with typed error returns, enforced store-level `COOP_DUO` friendship & block/duplicate guards, added `inviteParticipant` and `startChallengeDemo` guards, made `recordDemoCheckIn` strictly idempotent per `(userId, dayKey)` and `(challengeId, dayKey)`, initialized future-start challenges as `UPCOMING`, and wired deduplicated Messenger card & Notification emission.
- `front-end/src/stores/messengerStore.ts` — Added `appendChallengeCardMessage(convId, card)` with stable `challengeId` deduplication so Wizard-created challenges linked to a conversation appear immediately in `ChatTimeline`.
- `front-end/src/features/challenges/CreateChallengeWizard.tsx` — Added explicit `TASK | HABIT | QUEST` source selector in Step 3 with `PREVIEW ONLY` disclaimer, and surfaced typed store validation errors directly in the Wizard.
- `front-end/src/features/challenges/ChallengeDetailPage.tsx` — Displayed `ACTIVITY_SOURCE_META[challenge.activitySource].badge` (`Task · Preview`, `Habit · Preview`, `Quest · Preview`).
- `front-end/src/features/notifications/NotificationCardRow.tsx` — Prevented Accept/Decline buttons from rendering when a linked challenge is `CANCELLED`, `COMPLETED`, or `EXPIRED`.
- `front-end/src/components/shell/PlayerStatsRail.test.tsx` — Repaired 2 stale assertions (`player-stat-level` → `player-stat-hearts`) matching the approved FE-13C `PlayerStatsRail` contract without reintroducing removed UI.
- `front-end/src/features/dashboard/DashboardPage.test.tsx` — Repaired 2 pre-existing failures: replaced 28-character `userEvent.type` loop on full `AppShell` tree with `fireEvent.change` (eliminating >25s jsdom layout timeout), and queried the mobile/tablet reduced-motion control with `{ hidden: true }` matching `AppShell.tsx:179`.
- `front-end/src/features/challenges/Challenges.test.tsx` — Added 4 comprehensive FE-18E test suites (11 total tests in `Challenges.test.tsx`).

---

## 3. Rules Implemented & Illegal Transitions Blocked

### A. State Machine Hardening (`challengesStore.ts`)
| Illegal Transition / Case | Enforced Error Code |
| :--- | :--- |
| Accepting an invite after `CANCELLED`, `COMPLETED`, `EXPIRED`, or `FAILED` | `INVALID_STATE_TRANSITION` |
| Accepting the same invitation twice | `ALREADY_ACCEPTED` |
| Cancelling a `COMPLETED` challenge | `CANNOT_CANCEL_COMPLETED` |
| Reinviting an already `ACCEPTED` or `PENDING` participant | `ALREADY_ACCEPTED` / `ALREADY_INVITED` |
| Starting an `UPCOMING` challenge before `startAt` or with `< 2` accepted members | `START_CONDITIONS_NOT_MET` |
| Updating finalized `COMPLETED` results via `completeChallengeDemo` | `CANNOT_UPDATE_FINALIZED` |
| Future-start challenges (`startAt > DEMO_TODAY_KEY`) | Initialized as `UPCOMING` (aligned with Backend) |

### B. Duo Eligibility & Anti-Duplicate Guards (Enforced in Store, not only UI)
- `COOP_DUO` strictly requires `relation === 'FRIEND'` (`DUO_REQUIRES_FRIEND`); group membership (`sharedGroupNames`) never grants friendship.
- `BLOCKED` users rejected in `createChallenge` and `inviteParticipant` (`BLOCKED_USER_FORBIDDEN`).
- Duplicate active/pending Duo with the same partner & mode rejected (`DUPLICATE_DUO_INVITE`).
- Duplicate user IDs or self-invite rejected (`DUPLICATE_PARTICIPANT`).

### C. Streak Check-In Idempotency (`recordDemoCheckIn`)
- Business-day keys formatted explicitly in `Asia/Ho_Chi_Minh`.
- Each `(userId, dayKey)` can qualify at most once (`ALREADY_QUALIFIED_TODAY`); repeated clicks never increment `currentValue` or `streak.days`.
- `streak.days` increments at most once per `(challengeId, dayKey)` (`evaluatedDayKeys`) only when all `ACCEPTED` members qualify for that day.
- Rejects check-ins on `COMPLETED`, `CANCELLED`, `EXPIRED`, `FAILED`, or `UPCOMING` challenges.
- Real account streak (`useMockProfileStore.stats.streakDays` / `/api/v1/today`) is never mutated.

### D. Explicit Task / Habit / Quest Semantics & Cross-Module Sync
- Wizard Step 3 explicitly selects `TASK`, `HABIT`, or `QUEST` — all 3 clearly marked `PREVIEW ONLY` (no fake linked Task/Habit/Quest database created in Frontend).
- Creating a challenge linked to `conversationId` appends a single deduplicated `CHALLENGE` card in `useMessengerStore` while preserving multiple concurrent challenges per conversation.
- Notifications use stable IDs (`notif-ch-created-${id}`, `notif-ch-accepted-${id}`, `notif-ch-completed-${id}`, `notif-ch-cancelled-${id}`) with zero duplicate emissions and zero fabricated XP/Coin transactions.

---

## 4. Quality Gates & Exact Results

| Gate | Command | Result | Exact Counts |
| :--- | :--- | :--- | :--- |
| **1. Typecheck** | `npm run typecheck` | **PASS** | 0 TypeScript errors |
| **2. Lint** | `npm run lint` | **PASS** | 0 errors, 0 warnings (`--max-warnings 0`) |
| **3. Production Build** | `npm run build` | **PASS** | Built cleanly; 32/32 Fox Gate I assets verified |
| **4. Full Vitest Suite** | `npx vitest run` | **PASS** | **29/29 test files passed — 145/145 tests passed (0 failed, 0 skipped)** |
| **5. Playwright E2E** | `npx playwright test e2e/challenges.spec.ts e2e/notifications.spec.ts e2e/friends.spec.ts` | **PASS** | **6/6 tests passed** across all 6 viewports (`1440×900` → `375×812`) |

---

## 5. Remaining Backend P0 Issues & Recommended Integration Contracts

The following Backend P0 issues audited in FE-18D remain outside FE-18E's Frontend-only scope and MUST be fixed before live Backend integration:
1. **Progress Ingestion Pipeline:** Add `ChallengeProgressEvent(challengeId, userId, sourceExecutionId, delta)` with `@@unique([challengeId, sourceExecutionId])` triggered from `executionsService.completeExecution` for `ACTIVE` challenges within `[startAt, endAt]`.
2. **Server-Side Authorization & Block Enforcement:** Restrict `GET /challenges/:id`, `/members`, `/leaderboard`, `POST /join`, and `POST /invite` in `challengesService.js` to authorized, non-blocked participants.
3. **Backend State Machine Guards:** Block `acceptInvitation` on `CANCELLED`/`COMPLETED` challenges, block `inviteMember` from overwriting `ACCEPTED` → `INVITED`, block `updateChallenge` from reopening terminal states, and block `acceptDuoInvitation` on `DISBANDED` duos.
4. **Duo & Group Streak Contracts:** Add `lastEvaluatedDate` to `Duo` in Prisma (replacing `duo.updatedAt` idempotency heuristic) and finalize Backend Group Streak rules before replacing `PRODUCT RULE — PROVISIONAL` demo logic.
