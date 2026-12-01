# LIFEQUEST — INT-02B.2: SERVER-AUTHORITATIVE REWARD POLICY V1

**Date:** 2026-11-27  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync`, `HEAD = c350227`, `MERGE_HEAD = c85d8a4`)  
**Policy Module:** `backend/src/modules/gamification/rewardPolicy.js`

---

## 1. Actual Prisma Priority Contract & Approved Reward Policy V1

Inspection of `backend/prisma/schema.prisma` confirmed `Quest.priority` is `Int @default(0) @db.SmallInt` (no Prisma Priority enum exists, and no schema migration was introduced).

Cross-checking Frontend (`taskUtils.ts`, `FoxCompanionRail.tsx`, `TaskDetailPage.tsx`, `QuestDetailPage.tsx`) and Backend (`questsValidation.js`, `questsRepository.js`) confirmed the live integer priority mapping:

| Stored `Quest.priority` | Semantic Tier (UI Label) | Server-Assigned `xpReward` | Server-Assigned `coinReward` |
| :---: | :--- | ---: | ---: |
| `0` (Prisma default / omitted) | `LOW` (Nhẹ nhàng / mặc định) | **10 XP** | **5 Coin** |
| `3` | `LOW` (Nhẹ nhàng) | **10 XP** | **5 Coin** |
| `2` | `MEDIUM` (Trung bình — default in Fox Quick Create & Quest Task sheets) | **20 XP** | **10 Coin** |
| `1` | `HIGH` (Ưu tiên cao) | **30 XP** | **15 Coin** |
| `> 3` (valid SmallInt) | Clamped safely to `LOW` (anti-inflation fallback) | **10 XP** | **5 Coin** |

- `URGENT` is **not** mapped because no `URGENT` enum or UI priority exists in the current schema (no unauthorized schema migration).
- Invalid priorities (negative integers, non-integers, strings such as `"URGENT"`) are rejected with HTTP `400 VALIDATION_ERROR`.
- Creating a `Goal` or `Milestone` grants **0** bonus reward. Both standalone Tasks and Goal/Milestone-linked Tasks receive the policy reward on creation.

---

## 2. Server Authority, Reward Snapshot & Anti-Abuse Protections

1. **No Client Reward Override:** `questsValidation.js` enforces `.unknown(false)` on `POST /api/v1/quests` and `PATCH /api/v1/quests/:id`. Any attempt to pass `xpReward` or `coinReward` from a client is rejected with HTTP `400 VALIDATION_ERROR`.
2. **Reward Snapshot & Priority Lock (`questsService.js`):**
   - On Task creation, `resolveDefaultTaskRewards(priority)` computes and snapshots `xpReward` and `coinReward` into `Quest`.
   - Before any execution starts (`!hasStartedOrCompletedExecution`), changing `priority` recalculates `xpReward` and `coinReward` server-side from `rewardPolicy.js`.
   - Once any execution is `IN_PROGRESS` or `COMPLETED`, attempting to change `priority` is rejected with HTTP `409 QUEST_PRIORITY_LOCKED`, preventing mid-execution or post-completion reward inflation.
3. **Recurring & Duplicate Execution Safety (`executionsService.js`):**
   - If an `IN_PROGRESS` execution already exists for a quest -> `409 EXECUTION_ALREADY_IN_PROGRESS`.
   - If a non-recurring quest already has a `COMPLETED` execution -> `409 QUEST_ALREADY_COMPLETED` (blocks farming one-off tasks).
   - If a quest has an active `RECURRING` schedule: occurrences are keyed by `YYYY-MM-DD` in `schedule.timezone` (`Asia/Ho_Chi_Minh`, fallback `UTC`). Completing yesterday allows today's occurrence; attempting a second execution for the same occurrence date returns `409 EXECUTION_OCCURRENCE_ALREADY_COMPLETED`.
4. **Atomic Completion & Ledger Guarantees (`executionsRepository.js`):**
   - Preserved `completeExecutionAtomically` (`updateMany` where `status = 'IN_PROGRESS'`), `prisma.$transaction`, `UserGamification` atomic `increment`, `XpTransaction` (`idempotencyKey = quest_execution_xp:<executionId>`), and `CoinTransaction` (`idempotencyKey = quest_execution_coin:<executionId>`).
5. **Authoritative Level Policy (`calculateLevelFromXp`):**
   - Preserved exact `Math.floor(totalXp / 100) + 1` curve (Level 1: `0..99 XP`, Level 2: `100..199 XP`, etc.).

---

## 3. Existing Zero-Reward Tasks Impact Assessment (Read-Only)

Read-only SQL before & after INT-02B.2 confirmed:
- **28** historical active Tasks existed with `xpReward = 0` and `coinReward = 0` (20 with `priority = 0`, 8 with `priority = 2`).
- **Zero historical Tasks were modified or backfilled**, and **zero historical user balances were altered**.
- Only newly created Tasks receive Reward Policy V1. If the project owner later wants a one-time backfill for incomplete legacy demo Tasks, it should be executed as a separate approved maintenance script.

---

## 4. AI Plan Acceptance Bug Investigation (Read-Only, Deferred)

Inspected `backend/src/modules/ai-plans/aiPlansService.js:121-165` (`POST /api/v1/ai-plans/:planId/accept`):
1. `tx.goal.create()` omits required Prisma fields **`startDate`** and **`dueDate`**, and passes a non-existent `priority` column on `Goal`, causing HTTP `500`.
2. Status strings mismatch (`Goal.status = 'IN_PROGRESS'`, `Milestone.status = 'PENDING'` vs `'ACTIVE'` in core modules).
3. `synthesizePlan()` hardcodes custom rewards (`30–150 XP`, `10–80 Coin`), and `PATCH /api/v1/ai-plans/:id` allows overwriting `generatedPlan` JSON — meaning `acceptAiPlan` must NOT trust user-editable `xpReward`/`coinReward` fields when eventually repaired.
4. **Disposition:** Deferred cleanly to a dedicated **AI Plan Integrity** checkpoint (no unauthorized refactoring or invented `startDate`).

---

## 5. Modified & Created Files

- **Created:** `backend/src/modules/gamification/rewardPolicy.js`
- **Modified:** `backend/src/modules/quests/questsRepository.js`, `backend/src/modules/quests/questsService.js`
- **Modified:** `backend/src/modules/executions/executionsRepository.js`, `backend/src/modules/executions/executionsService.js`
- **Modified:** `front-end/src/hooks/useDashboardData.ts` (added `['work', 'quests']` invalidation on Quick Create & Pin so tasks created via Fox Quick Create appear immediately on Work Hub without F5)
- **Created:** `backend/tests/integration/rewardPolicyV1.test.mjs`
- **Modified:** `backend/tests/integration/rewardsAndExecutions.test.mjs`, `front-end/e2e-live/xp-coin-sync.live.spec.ts`
